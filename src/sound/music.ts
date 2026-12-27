import { clamp, lerp } from '../sim/math.ts';
import { BLOWS, BREATH, CLOUD, type Blow, type Matter, type Samples } from './matter.ts';
import type { Mood } from './score.ts';

// The Music: one dark, steady piece made while the game runs, with the browser's Web Audio and no
// library (docs/adr/0004). It knows how the Music has to be now, which the Score says, and nothing
// of the rules. What moves is one heavy mass of saws that throbs in sixteenths and gives way to
// every kick, with the room, the air and a cloud of grains breathing along with it.
// The author chose it by ear, and rejected high plucks, blips and any melody in front.
// Every number below is tuning, to be judged by ear.

const LOUDNESS = 0.7; // of the Music as a whole, beside the other sounds
const FADE = 0.4; // seconds it takes to come and to go, as any continuous sound
const RISE = 1.5; // the same when it comes out of silence with no beat: an atmosphere is there before it is noticed
const GONE = 3; // seconds after which nothing is left of it, and it stops costing anything
const AHEAD = 0.25; // seconds written before they are heard, so that a slow frame leaves no hole

// ---------------------------------------------------------------- the piece

const STEP = 60 / 114 / 4; // seconds in a sixteenth, at 114 beats a minute
const SWING = [0, 0.09, 0, 0.14]; // how late each sixteenth of a beat comes, in sixteenths
const BAR = 16, PHRASE = 64; // in sixteenths: a chord lasts a phrase

/** Five notes, from the root up, as the numbers a keyboard gives them. The fuller the Music, the more of them are heard. */
type Chord = readonly [number, number, number, number, number];
const DAY: readonly Chord[] = [[50, 57, 53, 60, 64], [46, 53, 57, 62, 60], [41, 53, 57, 60, 55], [43, 50, 58, 57, 62]];
const NIGHT: readonly Chord[] = [[38, 57, 53, 60, 64], [46, 53, 50, 57, 62], [43, 50, 58, 53, 57], [45, 52, 60, 55, 58]];
const NOTE_FROM = [0, 0.18, 0.34, 0.5, 0.66]; // the warmth at which each note of a chord begins to be heard

/** What one blow plays, a sign for each sixteenth, over and over; and how strong the threat must be for it to be heard: 0 is the sparse beat of every Night. */
interface Lane { blow: Blow; steps: string; from: number; loud: number }
const SIGNS: Record<string, number> = { x: 1, o: 0.68, '-': 0.36 }; // how loud each sign is; a dot is nothing
const LANES: readonly Lane[] = [
  { blow: 'kick', steps: 'x...............', from: 0, loud: 1 },
  { blow: 'kick', steps: '........x.......', from: 0.1, loud: 0.95 },
  { blow: 'kick', steps: '....x.......x...', from: 0.24, loud: 0.95 },
  { blow: 'kick', steps: '..............-............-..o.', from: 0.6, loud: 0.8 },
  { blow: 'snare', steps: '....x.......x...', from: 0.36, loud: 0.8 },
  { blow: 'snare', steps: '...............-......-......-..', from: 0.55, loud: 0.7 },
  { blow: 'boom', steps: 'x...............................................................', from: 0, loud: 0.8 },
  { blow: 'crunch', steps: 'x..-.-.', from: 0, loud: 0.45 }, // of an odd length, so that it never falls twice in the same place
  { blow: 'crunch', steps: 'o-.-x', from: 0.3, loud: 0.55 },
  { blow: 'knock', steps: '.......o..-............o.....-..', from: 0.18, loud: 0.55 },
  { blow: 'knock', steps: '..o....-..-..', from: 0.42, loud: 0.5 },
  { blow: 'scrape', steps: '.............o..............-...', from: 0.4, loud: 0.5 },
  { blow: 'shaker', steps: '..o.-.o-..o.-.ox', from: 0.26, loud: 0.6 },
  { blow: 'hat', steps: '-o-.-o--.o-', from: 0.52, loud: 0.5 },
];
const THROB = '-oxo-oxo-oxx-oxo'; // how the mass of saws moves
const BASS = 'x.........o.....x.............o.';

// ---------------------------------------------------------------- the mix

const MIX = { drums: 0.5, throb: 0.3, sub: 0.09, chords: 0.07, cloud: 0.42, cold: 0.45, dread: 9, air: 0.5 };
/** How loud each blow is, on which side, and how much of it goes to the room and to the echo. */
const STRIP: Record<Blow, { loud: number; side: number; room: number; echo: number }> = {
  kick: { loud: 0.52, side: 0, room: 0.02, echo: 0 },
  snare: { loud: 0.8, side: 0.03, room: 0.22, echo: 0 },
  shaker: { loud: 0.42, side: 0.3, room: 0.08, echo: 0 },
  hat: { loud: 0.3, side: -0.28, room: 0.05, echo: 0 },
  crunch: { loud: 0.5, side: -0.5, room: 0.16, echo: 0.2 },
  knock: { loud: 0.5, side: 0.42, room: 0.28, echo: 0.3 },
  scrape: { loud: 0.4, side: -0.35, room: 0.4, echo: 0.2 },
  boom: { loud: 0.4, side: 0, room: 0.6, echo: 0 },
  breath: { loud: 0.4, side: 0, room: 0.3, echo: 0 },
};
/** What happens to the drums once they have wholly fallen apart. The first four are how often a blow goes missing (less so the first kick of a bar, or the time would be lost), sounds broken, or stumbles into a second one. */
const FALLEN = { missing: 0.38, firstMissing: 0.1, broken: 0.85, stumbles: 0.2, late: 0.06, sags: 0.25 }; // the last two: the most seconds a blow comes late, and how much its pitch can drop

const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);
const between = (low: number, high: number, t: number): number => low * (high / low) ** t; // as the ear hears pitch
const inOctave = (note: number, lowest: number): number => lowest + (((note - lowest) % 12) + 12) % 12; // the same note, in the octave that starts here
const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

export class Music {
  private readonly ctx: BaseAudioContext;
  private readonly chance: () => number; // its own: never the Journey's
  private readonly out: GainNode;
  private readonly into: AudioNode;
  private readonly blows: Record<'whole' | 'broken', Record<Blow, AudioBuffer[]>>;
  private readonly taken = Object.fromEntries(BLOWS.map((name) => [name, 0])) as Record<Blow, number>; // how many times each was played: not the same take twice in a row
  private readonly cloud: AudioBuffer;
  private readonly wave: PeriodicWave; // of the chords
  // where what is written comes in
  private readonly strips = {} as Record<Blow, GainNode>;
  private readonly notes: { level: AudioParam; sides: AudioNode[] }[]; // of the chords
  private readonly cloudIn: GainNode;
  private readonly drift: GainNode; // moves every pitch a little, as an old tape does
  // what moves in time
  private readonly giving: AudioParam; // how much everything but the blows is left by the kick
  private readonly throb: { pitches: AudioParam[][]; gate: AudioParam; accent: AudioParam };
  private readonly sub: { pitch: AudioParam; loud: AudioParam };
  private readonly thread: AudioParam[]; // the pitch of the cold note
  // what glides after the mood
  private readonly set: Record<'chords' | 'chordsOpen' | 'throb' | 'cloud' | 'cloudOpen' | 'cold' | 'dread' | 'air' | 'full', AudioParam>;
  private readonly throbOpen: AudioParam[];
  private readonly muffler: AudioParam[];
  private readonly aims = new Map<AudioParam, number>(); // where each setting that glides is going
  // where it is
  private level = 0; // as last told; 0 is not playing
  private at = 0; // when the next sixteenth is due
  private count = 0; // of the sixteenths written
  private threat = 0; // as of the last beat: new blows come in on time
  private crumble = 0; // as last told
  private turn: 'none' | 'gap' | 'scatter' = 'none'; // how a bar that closes a phrase ends
  private held: { source: AudioScheduledSourceNode; env: AudioParam }[] = []; // the notes of the chord under way
  private leaving: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: BaseAudioContext, matter: Matter, into: AudioNode, chance: () => number = Math.random) {
    this.ctx = ctx;
    this.into = into;
    this.chance = chance;
    const takes = (of: Matter['blows']): Record<Blow, AudioBuffer[]> => Object.fromEntries(BLOWS.map((name) => [name, of[name].map((take) => this.buffer([take]))])) as Record<Blow, AudioBuffer[]>;
    this.blows = { whole: takes(matter.blows), broken: takes(matter.broken) };
    this.cloud = this.buffer(matter.cloud);
    const dust = this.buffer(matter.dust);

    // everything -> muffler -> held together -> bent a little -> out, with a dirty copy of the middle beside it
    this.out = this.gain(0);
    const muffler = [0.9, 1.1].map((q) => this.filter('lowpass', 19000, q)), mix = muffler[0], full = this.gain(1), glue = this.squeeze(-16, 2, 0.028, 0.16), middle = this.filter('bandpass', 620, 0.5);
    this.muffler = muffler.map((filter) => filter.frequency);
    mix.connect(muffler[1]).connect(this.filter('highpass', 28, 0)).connect(full).connect(glue).connect(this.bend(1.25)).connect(this.gain(0.6, this.out));
    full.connect(middle).connect(this.gain(2.5)).connect(this.bend(5)).connect(this.gain(0.05, glue));

    // all that is not a blow gives way to the kick: the room too, and that is what makes it breathe
    const giving = this.gain(1, mix), room = this.gain(1), hall = ctx.createConvolver();
    this.giving = giving.gain;
    hall.buffer = this.buffer(matter.hall);
    room.connect(hall).connect(this.gain(0.9, giving));
    const echo = this.gain(1), left = ctx.createDelay(2), right = ctx.createDelay(2);
    left.delayTime.value = STEP * 3;
    right.delayTime.value = STEP * 5;
    echo.connect(this.filter('bandpass', 1100, 0.4)).connect(left).connect(this.filter('lowpass', 2400, 0)).connect(right).connect(this.gain(0.42, left));
    left.connect(this.gain(0.45, this.placed(-0.8, giving)));
    right.connect(this.gain(0.45, this.placed(0.8, giving)));

    this.drift = this.gain(8);
    for (const [perSecond, share] of [[0.31, 0.6], [0.77, 0.35], [4.9, 0.12]]) this.hum('sine', perSecond, this.gain(share, this.drift));

    // the chords: slow, dark, a little torn
    this.wave = ctx.createPeriodicWave(new Float32Array(32), new Float32Array(32).map((_, n) => (n ? 1 / n ** 1.15 : 0)));
    const chords = this.gain(0, giving), chordsOpen = this.filter('lowpass', 400, 1);
    chordsOpen.connect(this.bend(1.8)).connect(chords);
    chords.connect(this.gain(0.8, room));
    this.sway(chordsOpen.detune, 0.037, 800);
    this.sway(chordsOpen.detune, 0.101, 300);
    this.notes = NOTE_FROM.map((_, i) => {
      const level = this.gain(0, chordsOpen);
      return { level: level.gain, sides: [-1, 1].map((side) => this.placed(side * (0.25 + 0.15 * i), level)) };
    });

    // the cloud, always over the root of the chord
    const cloud = this.gain(0, giving), cloudOpen = this.filter('lowpass', 900, 1);
    this.cloudIn = this.gain(1, cloudOpen);
    cloudOpen.connect(cloud).connect(this.gain(0.7, room));
    this.sway(cloudOpen.detune, 0.053, 900);

    // the mass: four notes, two saws each, cut in sixteenths, dulled twice, then driven
    const throb = this.gain(0, giving), gate = this.gain(0), dull = [this.filter('lowpass', 200, 5), this.filter('lowpass', 200, 1)], accent = ctx.createConstantSource();
    this.throbOpen = dull.map((filter) => filter.frequency);
    gate.connect(dull[0]).connect(dull[1]).connect(this.gain(1.3)).connect(this.bend(3.2)).connect(this.filter('highpass', 85, 0)).connect(throb).connect(this.gain(0.14, room));
    accent.offset.value = 0;
    for (const filter of dull) accent.connect(filter.detune);
    accent.start();
    this.sway(dull[0].detune, 0.029, 700);
    this.sway(dull[1].detune, 0.047, 500);
    const pitches = [0.34, 0.26, 0.2, 0.15].map((loud, i) => [-1, 1].map((side) => {
      const saw = this.hum('sawtooth', 110, this.gain(loud, this.placed(side * (0.15 + 0.22 * i), gate)), side * (7 + 2 * i));
      this.drift.connect(saw.detune);
      return saw.frequency;
    }));
    this.throb = { pitches, gate: gate.gain, accent: accent.offset };

    const subLoud = this.gain(0, this.gain(MIX.sub, giving));
    this.sub = { pitch: this.hum('sine', 55, subLoud).frequency, loud: subLoud.gain };

    // what is left when there is no warmth: a thread of air with a note in it
    const cold = this.gain(0, giving), air = this.gain(0, giving), dread = this.gain(0, giving), thread = this.filter('bandpass', 294, 60), alone = this.hum('triangle', 294, this.gain(0.25, cold)), crackle = ctx.createBufferSource();
    crackle.buffer = dust;
    crackle.loop = true;
    crackle.start();
    crackle.connect(thread).connect(this.gain(22, cold));
    this.drift.connect(alone.detune);
    this.thread = [alone.frequency, thread.frequency];
    cold.connect(this.gain(1.5, room));

    // dread: the same air through gaps tuned to notes that hurt each other
    for (const [note, side, perSecond] of [[62, -0.8, 0.13], [63, 0.8, 0.19], [56, 0.2, 0.29], [68.3, -0.3, 0.11]]) {
      const swell = this.gain(0.6, this.placed(side, dread));
      this.sway(swell.gain, perSecond, 0.4);
      crackle.connect(this.filter('bandpass', hertz(note), 45)).connect(swell);
    }
    dread.connect(room);
    crackle.connect(this.filter('highpass', 1800, 0)).connect(air);

    const drums = this.gain(MIX.drums, mix), sum = this.gain(1);
    sum.connect(this.bend(1.5)).connect(this.gain(0.8, drums));
    sum.connect(this.squeeze(-28, 8, 0.006, 0.12)).connect(this.gain(0.3, drums));
    for (const blow of BLOWS) {
      const { loud, side, room: wet, echo: far } = STRIP[blow], strip = this.gain(loud, this.placed(side, sum));
      strip.connect(this.gain(wet * MIX.drums, room));
      if (far) strip.connect(this.gain(far * MIX.drums, echo));
      this.strips[blow] = strip;
    }

    this.set = {
      chords: chords.gain, chordsOpen: chordsOpen.frequency, throb: throb.gain, cloud: cloud.gain, cloudOpen: cloudOpen.frequency,
      cold: cold.gain, dread: dread.gain, air: air.gain, full: full.gain,
    };
  }

  /** Goes on as the Score says. To be called often: only the next moments are written each time. */
  play(mood: Mood): void {
    const now = this.ctx.currentTime;
    if (mood.level !== this.level) {
      const fade = this.level === 0 && mood.beat === 0 ? RISE : FADE;
      if (this.level === 0) this.begin(now, mood);
      if (mood.level === 0) this.rest(now);
      this.out.gain.setTargetAtTime(mood.level * LOUDNESS, now, fade);
      this.level = mood.level;
    }
    if (this.level === 0) return;
    if (this.at < now) this.at = now; // it was not called for a while
    for (; this.at < now + AHEAD; this.at += STEP, this.count++) {
      this.follow(mood, this.at);
      this.write(mood, this.at);
    }
  }

  /** From the start of the bar it was in, with the chord it had. */
  private begin(now: number, mood: Mood): void {
    clearTimeout(this.leaving);
    this.out.connect(this.into);
    this.count -= this.count % BAR;
    this.at = now + 0.05;
    if (this.count % PHRASE !== 0) this.chord(this.at, mood.night); // otherwise it is about to be written
  }

  /** Lets go of the chord. Once nothing is heard any more it is taken off: what leads nowhere is not computed. */
  private rest(now: number): void {
    for (const { source, env } of this.held) {
      env.setTargetAtTime(0, now, FADE);
      source.stop(now + GONE);
    }
    this.leaving = setTimeout(() => this.out.disconnect(), GONE * 1000);
  }

  /** Everything that is not a blow glides to where the mood wants it. */
  private follow({ night, beat, threat, warmth, muffle }: Mood, at: number): void {
    const { set } = this;
    const glide = (setting: AudioParam, value: number, seconds: number): void => {
      if (this.aims.get(setting) === value) return;
      this.aims.set(setting, value);
      setting.setTargetAtTime(value, at, seconds);
    };
    this.notes.forEach(({ level }, i) => glide(level, i === 0 ? lerp(0.45, 1, warmth) : ramp(warmth, NOTE_FROM[i], NOTE_FROM[i] + 0.2), 1));
    glide(set.chords, MIX.chords * lerp(1, 0.6, threat), 1);
    glide(set.chordsOpen, between(230, 1500, warmth) * lerp(1.25, 0.8, night), 1);
    glide(set.cloud, MIX.cloud * lerp(0.35, 1, warmth) * lerp(1, 0.75, night), 1.5);
    glide(set.cloudOpen, between(420, 3200, warmth) * lerp(1.2, 0.7, night), 1.5);
    glide(set.throb, MIX.throb * beat * lerp(0.3, 1, ramp(threat, 0.05, 0.6)), 0.6);
    for (const open of this.throbOpen) glide(open, between(150, 2600, threat), 1.2);
    glide(set.cold, MIX.cold * (1 - warmth) ** 2, 1);
    glide(set.dread, MIX.dread * threat ** 1.5, 0.8);
    glide(set.air, MIX.air * lerp(0.5, 1, Math.max(night * 0.4, threat)), 1);
    for (const open of this.muffler) glide(open, between(19000, 260, muffle), 0.25);
    glide(set.full, lerp(1, 0.75, muffle), 0.25);
  }

  /** One sixteenth. */
  private write(mood: Mood, time: number): void {
    const { count } = this, place = count % BAR, at = time + SWING[count % 4] * STEP;
    this.crumble = mood.crumble;
    if (place % 4 === 0) this.threat = mood.threat;
    if (place === 0) this.turn = count % PHRASE < PHRASE - BAR || this.threat < 0.3 ? 'none' : this.chance() < 0.6 ? 'gap' : 'scatter';
    if (count % PHRASE === 0) this.chord(at, mood.night);
    const turning = place >= BAR - 4 ? this.turn : 'none', { beat } = mood;
    this.pulse(turning === 'gap' ? 0 : SIGNS[THROB[place]] ?? 0, at);
    if (beat <= 0.02) return;
    if (turning === 'none') for (const lane of LANES) this.lane(lane, at, beat);
    else if (turning === 'scatter') {
      const step = place - (BAR - 4), times = [2, 3, 4, 6][step];
      for (let i = 0; i < times; i++) this.blow(i % 3 ? 'crunch' : 'knock', at + i * STEP / times, (0.9 - 0.08 * i) * beat, 1 - 0.05 * step);
    } else if (place === BAR - 4) {
      this.blow('snare', at, 0.8 * beat, 0.8);
      this.blow('breath', at, 0.9 * beat, 1, BREATH - 4 * STEP); // only its end, so that it is loudest on the next bar
    }
    const loud = SIGNS[BASS[count % BASS.length]];
    if (!loud) return;
    let lasts = 1;
    while (lasts < 8 && !SIGNS[BASS[(count + lasts) % BASS.length]]) lasts++;
    this.sub.loud.setTargetAtTime(loud * beat, at, 0.012);
    this.sub.loud.setTargetAtTime(0, at + lasts * STEP * 0.85, 0.08);
  }

  /** The mass opens and closes at every sixteenth, brighter on the loud ones. */
  private pulse(loud: number, at: number): void {
    const { gate, accent } = this.throb;
    gate.setTargetAtTime(loud, at, 0.007);
    gate.setTargetAtTime(loud * 0.28, at + STEP * 0.45, 0.035);
    accent.setTargetAtTime(1100 * loud * (0.7 + 0.3 * this.chance()), at, 0.006);
    accent.setTargetAtTime(0, at + STEP * 0.3, 0.05);
  }

  private lane({ blow, steps, from, loud }: Lane, at: number, beat: number): void {
    const now = (SIGNS[steps[this.count % steps.length]] ?? 0) * loud * beat * (from === 0 ? 1 : ramp(this.threat, from - 0.04, from + 0.12));
    if (now < 0.03) return;
    const rolls = (blow === 'crunch' || blow === 'shaker') && this.chance() < 0.07 * ramp(this.threat, 0.2, 0.7), times = !rolls ? 1 : this.chance() < 0.5 ? 3 : 4;
    for (let i = 0; i < times; i++) this.blow(blow, at + i * STEP / times, now * (1 - 0.7 * i / times));
  }

  /** One blow, never quite like the one before; `from` is how many seconds of it are left out at its start. When the drums fall apart it can go missing, come late, sag, sound broken and stumble. */
  private blow(blow: Blow, time: number, loud: number, pace = 1, from = 0): void {
    const { chance, crumble } = this, fails = (often: number): boolean => crumble > 0 && chance() < crumble * often;
    if (fails(blow === 'kick' && this.count % BAR === 0 ? FALLEN.firstMissing : FALLEN.missing)) return;
    const at = time + 0.003 * chance() + (crumble && crumble * FALLEN.late * chance()), strength = loud * (0.82 + 0.18 * chance());
    const pitch = pace * (1 + (chance() - 0.5) * (blow === 'kick' ? 0.01 : 0.08)) * (1 - (crumble && crumble * FALLEN.sags * chance()));
    this.strike(blow, at, strength, pitch, from, fails(FALLEN.broken));
    if (fails(FALLEN.stumbles)) this.strike(blow, at + STEP / 2, strength / 2, pitch * 0.8, from, true);
    if (blow !== 'kick') return;
    this.giving.setTargetAtTime(1 - 0.82 * strength, at, 0.005);
    this.giving.setTargetAtTime(1, at + 0.07, 0.12);
  }

  private strike(blow: Blow, at: number, loud: number, pitch: number, from: number, broken: boolean): void {
    const takes = this.blows[broken ? 'broken' : 'whole'][blow], source = this.ctx.createBufferSource();
    source.buffer = takes[this.taken[blow]++ % takes.length];
    source.playbackRate.value = pitch;
    source.connect(this.gain(loud, this.strips[blow]));
    source.start(at, from);
  }

  /** The chord of this moment, until the end of its phrase, and all that is tuned to its root. */
  private chord(at: number, night: number): void {
    const { ctx } = this, chord = (night > 0.5 ? NIGHT : DAY)[Math.floor(this.count / PHRASE) % 4], until = at + (PHRASE - this.count % PHRASE) * STEP, fall = 1.1;
    this.held = [];
    chord.forEach((note, i) => this.notes[i].sides.forEach((into, side) => {
      const tone = ctx.createOscillator(), env = this.gain(0, into);
      tone.setPeriodicWave(this.wave);
      tone.frequency.value = hertz(note < 45 ? note + 12 : note);
      tone.detune.value = (side ? 1 : -1) * (10 + i);
      this.drift.connect(tone.detune);
      env.gain.setTargetAtTime(0.4, at, 0.7 + 0.2 * i);
      env.gain.setTargetAtTime(0, until, fall);
      tone.connect(env);
      tone.start(at);
      tone.stop(until + fall * 6);
      tone.onended = () => this.drift.disconnect(tone.detune);
      this.held.push({ source: tone, env: env.gain });
    }));

    const root = inOctave(chord[0], 35);
    // the mass has the root twice, the fifth, and the third above
    [root, chord[1] > 52 ? chord[1] - 12 : chord[1], root + 12, chord[2]].forEach((note, i) => { for (const pitch of this.throb.pitches[i]) pitch.setTargetAtTime(hertz(note), at, 0.04); });
    this.sub.pitch.setTargetAtTime(hertz(root > 41 ? root - 12 : root), at, 0.03);
    for (const pitch of this.thread) pitch.setTargetAtTime(hertz(inOctave(root, 57)), at, 0.4);

    const cloud = ctx.createBufferSource(), env = this.gain(0, this.cloudIn);
    cloud.buffer = this.cloud;
    cloud.loop = true;
    cloud.playbackRate.value = 2 ** ((inOctave(chord[0], 45) - CLOUD.note) / 12);
    env.gain.setTargetAtTime(1, at, 0.8);
    env.gain.setTargetAtTime(0, until, 0.8);
    cloud.connect(env);
    cloud.start(at, this.chance() * CLOUD.lasts);
    cloud.stop(until + 5);
    this.held.push({ source: cloud, env: env.gain });
  }

  // ---------------------------------------------------------------- building blocks

  private buffer(channels: readonly Samples[]): AudioBuffer {
    const buffer = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate);
    channels.forEach((samples, c) => buffer.copyToChannel(samples, c));
    return buffer;
  }

  private gain(value: number, into?: AudioNode): GainNode {
    const node = this.ctx.createGain();
    node.gain.value = value;
    if (into) node.connect(into);
    return node;
  }

  private filter(type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode {
    const node = this.ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  private squeeze(above: number, ratio: number, attack: number, release: number): DynamicsCompressorNode {
    const node = this.ctx.createDynamicsCompressor();
    node.threshold.value = above;
    node.ratio.value = ratio;
    node.attack.value = attack;
    node.release.value = release;
    node.knee.value = 8;
    return node;
  }

  /** Bends what is loud, as an old machine does: the more it is driven, the rougher. */
  private bend(drive: number): WaveShaperNode {
    const node = this.ctx.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 1024 - 1) * drive) / Math.tanh(drive);
    node.curve = curve;
    node.oversample = '2x';
    return node;
  }

  private placed(side: number, into: AudioNode): AudioNode {
    if (!this.ctx.createStereoPanner) return this.gain(1, into); // where it is missing, everything comes from the middle
    const node = this.ctx.createStereoPanner();
    node.pan.value = side;
    node.connect(into);
    return node;
  }

  /** A plain tone that never ends. */
  private hum(wave: OscillatorType, frequency: number, into: AudioNode, cents = 0): OscillatorNode {
    const tone = this.ctx.createOscillator();
    tone.type = wave;
    tone.frequency.value = frequency;
    tone.detune.value = cents;
    tone.connect(into);
    tone.start();
    return tone;
  }

  /** Moves a setting slowly up and down around its value, for ever. */
  private sway(setting: AudioParam, perSecond: number, by: number): void {
    const depth = this.gain(by);
    depth.connect(setting);
    this.hum('sine', perSecond, depth);
  }
}
