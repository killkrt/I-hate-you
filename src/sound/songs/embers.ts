import { lerp } from '../../sim/math.ts';
import type { Mood } from '../score.ts';
import type { Matter } from '../matter.ts';
import { between, hertz, inOctave, NOTE_FROM, ramp, sign, Song, type Chord, type Plan } from '../music.ts';

// Hollowmere: "Embers". Slow, in C minor, dark and close: no chord has a major third over its root. Every pitch is made by one sine that bends another (FM):
// a harmonium that breathes, low felt keys, and a growl under them that opens its mouth as Shades come near.

const PLAN: Plan = {
  tempo: 92, perBeat: 4, bar: 16, bars: 2, swing: [0, 0.12, 0, 0.2],
  day: [[48, 55, 51, 60, 50], [41, 48, 56, 53, 55], [46, 53, 49, 58, 60], [48, 55, 51, 58, 50], [44, 51, 47, 56, 58], [41, 48, 56, 60, 55], [43, 49, 46, 55, 53], [43, 50, 46, 55, 57]],
  night: [[48, 55, 51, 60, 49], [44, 51, 47, 56, 55], [41, 48, 56, 53, 55], [48, 54, 51, 60, 57], [46, 53, 49, 58, 54], [42, 49, 45, 54, 53], [48, 55, 51, 60, 50], [43, 50, 46, 55, 56]],
  lanes: [
    { blow: 'heart', steps: 'x..o............', from: 0, loud: 1 },
    { blow: 'skin', steps: '........x.......', from: 0, loud: 0.62 },
    { blow: 'heart', steps: '..........x.....', from: 0.14, loud: 0.85 },
    { blow: 'skin', steps: '......-.....o.......-.....-.o.-.', from: 0.22, loud: 0.7, pace: 1.32 },
    { blow: 'skin', steps: '..o..-....-..o..', from: 0.42, loud: 0.75, pace: 0.8 },
    { blow: 'skin', steps: '-.-..-.-.-', from: 0.6, loud: 0.55, pace: 1.7 },
    { blow: 'hands', steps: '........x.......', from: 0.34, loud: 0.9 },
    { blow: 'hands', steps: '..............-........-......-.', from: 0.55, loud: 0.6 },
    { blow: 'rim', steps: '...-......o.......-....o..-.....', from: 0.16, loud: 0.5 },
    { blow: 'ember', steps: 'o..-..-....', from: 0, loud: 0.55 },
    { blow: 'ember', steps: '-.o--.-', from: 0.35, loud: 0.6 },
    { blow: 'brush', steps: '....o.......o...', from: 0.08, loud: 0.5 },
    { blow: 'brush', steps: 'o.-.x.-.o.-.x.-o', from: 0.4, loud: 0.6 },
    { blow: 'far', steps: 'x...............................................................', from: 0, loud: 0.8 },
  ],
  strips: {
    heart: { loud: 0.62, side: 0, room: 0.05, echo: 0 }, skin: { loud: 0.55, side: 0.14, room: 0.25, echo: 0 }, hands: { loud: 0.68, side: -0.06, room: 0.3, echo: 0 },
    rim: { loud: 0.4, side: 0.45, room: 0.3, echo: 0.25 }, ember: { loud: 0.5, side: -0.5, room: 0.14, echo: 0.1 }, brush: { loud: 0.6, side: 0.32, room: 0.12, echo: 0 },
    far: { loud: 0.4, side: 0, room: 0.6, echo: 0 }, breath: { loud: 0.35, side: 0, room: 0.3, echo: 0 },
  },
  drums: 0.55, leader: 'heart', gives: 0.42, back: 0.16, roll: ['skin', 'rim'],
  hall: 0.8,
  echo: { left: 3, right: 6, back: 0.32, dull: 1500, wobble: 0.0006 },
};
// which note of the chord the keys play at each step, and those that join them among many Shades
const KEYS = '0..1..2...1...3.0..2....1..3..2.', MORE = '..2..0..1..2..0...1..2.0..2...1.';
const GROWL = 'x..o..-...x..-..x.....o.-.x..o-.', BASS = 'x.........o.....x.....o.....-...';

export class Embers extends Song {
  private readonly reed: AudioParam; // how far the harmonium is bent: from a flute to a reed
  private readonly reedNode: ConstantSourceNode;
  private readonly notes: { level: AudioParam; sides: AudioNode[] }[];
  private readonly pads: AudioParam;
  private readonly open: AudioParam;
  private readonly keysIn: GainNode;
  private readonly keys: AudioParam;
  private readonly keysOpen: AudioParam;
  private readonly growl: { pitch: AudioParam; bend: AudioParam; gate: AudioParam; open: AudioParam; level: AudioParam };
  private readonly sub: { pitch: AudioParam; loud: AudioParam };
  private readonly dread: AudioParam;
  private readonly smoke: AudioParam;
  private readonly drift: GainNode;
  private now: Chord = PLAN.day[0];

  constructor(ctx: BaseAudioContext, matter: Matter, into: AudioNode, chance: () => number) {
    super(ctx, matter, into, PLAN, chance);
    this.drift = this.gain(5);
    for (const [perSecond, share] of [[0.23, 0.7], [0.61, 0.4]]) this.hum('sine', perSecond, this.gain(share, this.drift));

    // the harmonium, with bellows
    this.reedNode = this.number(0.5);
    this.reed = this.reedNode.offset;
    this.sway(this.reed, 0.071, 0.22);
    const pads = this.gain(0, this.giving), bellows = this.gain(0.85, pads), open = this.filter('lowpass', 500, 0.7, bellows);
    pads.connect(this.gain(0.6, this.room));
    this.pads = pads.gain;
    this.open = open.frequency;
    this.sway(bellows.gain, 0.19, 0.12);
    this.sway(bellows.gain, 4.7, 0.035);
    this.notes = NOTE_FROM.map((_, i) => { const level = this.gain(0, open); return { level: level.gain, sides: [-1, 1].map((side) => this.placed(side * (0.2 + 0.13 * i), level)) }; });

    // the keys, played softly on felt
    const keys = this.gain(0, this.giving), keysOpen = this.filter('lowpass', 900, 0.6, keys);
    this.keysIn = this.gain(1, keysOpen);
    keys.connect(this.gain(0.35, this.room));
    keys.connect(this.gain(0.4, this.echo));
    this.keys = keys.gain;
    this.keysOpen = keysOpen.frequency;

    // the growl
    const level = this.gain(0, this.giving), growlOpen = this.filter('lowpass', 200, 2.2, level), gate = this.gain(0), carrier = this.hum('sine', 65, gate), bent = this.gain(0, carrier.frequency), by = this.hum('sine', 65, bent);
    const twin = this.hum('sine', 65.5, gate);
    bent.connect(twin.frequency);
    gate.connect(this.bend(2)).connect(growlOpen);
    level.connect(this.gain(0.12, this.room));
    const pitch = this.number(65);
    for (const tone of [carrier, twin, by]) tone.frequency.value = 0; // all of it comes from the number below
    pitch.connect(carrier.frequency);
    pitch.connect(this.gain(1.006, twin.frequency));
    pitch.connect(this.gain(1.5, by.frequency)); // a fifth above, so that what comes out lies an octave below
    this.growl = { pitch: pitch.offset, bend: bent.gain, gate: gate.gain, open: growlOpen.frequency, level: level.gain };

    const loud = this.gain(0, this.gain(0.13, this.giving));
    this.sub = { pitch: this.hum('sine', 65, loud).frequency, loud: loud.gain };

    // dread: two reeds that quarrel, far away
    const dread = this.gain(0, this.room), beating = this.filter('lowpass', 700, 1, dread);
    for (const [note, side] of [[61, -0.7], [60.4, 0.7], [54, 0.1]]) {
      const swell = this.gain(0.5, this.placed(side, beating)), tone = this.hum('sine', hertz(note), swell);
      this.hum('sine', hertz(note) * 1.41, this.gain(hertz(note) * 1.6, tone.frequency));
      this.sway(swell.gain, 0.09 + 0.07 * (side + 1), 0.4);
    }
    this.dread = dread.gain;
    const smoke = this.gain(0, this.giving);
    this.texture(this.buffer(matter.textures.smoke), this.filter('bandpass', 520, 0.5, smoke));
    this.smoke = smoke.gain;
  }

  protected follow({ night, beat, threat, warmth }: Mood, at: number): void {
    this.notes.forEach(({ level }, i) => this.glide(level, i === 0 ? lerp(0.6, 1, warmth) : ramp(warmth, NOTE_FROM[i], NOTE_FROM[i] + 0.2), at, 1));
    this.glide(this.pads, 0.14 * lerp(1, 0.6, threat), at, 1);
    this.glide(this.open, between(300, 1500, warmth) * lerp(1.2, 0.8, night), at, 1);
    this.glide(this.reed, lerp(0.35, 1.2, warmth) * lerp(1, 1.25, threat), at, 1);
    this.glide(this.keys, 0.2 * beat * lerp(0.6, 1, threat), at, 0.6);
    this.glide(this.keysOpen, between(380, 1500, Math.max(threat, warmth * 0.5)), at, 0.8);
    this.glide(this.growl.level, 0.34 * beat * lerp(0.22, 1, ramp(threat, 0.08, 0.7)), at, 0.5);
    this.glide(this.growl.open, between(170, 2100, threat), at, 1);
    this.glide(this.dread, 0.085 * Math.max(0.2 * night, threat ** 1.5), at, 0.8);
    this.glide(this.smoke, 0.1 * lerp(0.5, 1, Math.max(night * 0.6, threat)), at, 1);
  }

  protected move({ beat }: Mood, at: number, count: number, closing: boolean): void {
    if (beat <= 0.02 || closing) return;
    const key = KEYS[count % KEYS.length], more = MORE[count % MORE.length], joins = ramp(this.threat, 0.3, 0.6);
    if (key !== '.' && this.chance() < 0.9) this.key(this.now[Number(key)], at, 0.7 + 0.3 * this.chance());
    if (more !== '.' && joins > 0.05) this.key(this.now[Number(more)] - 12, at, joins * 0.8);
    const growl = sign(GROWL, count), root = this.growl.pitch.value;
    if (growl) {
      this.pluck(this.growl.gate, growl, at, 0.012, this.step * 1.3, 0.09);
      this.pluck(this.growl.bend, (0.6 + 5.5 * this.threat * growl) * Math.max(root, 50), at, 0.03, this.step * 0.8, 0.13, 20);
    }
    const bass = sign(BASS, count);
    if (bass) this.pluck(this.sub.loud, bass * beat, at, 0.015, this.step * 4.5, 0.12);
  }

  /** A soft hammer: bright for an instant, then almost a pure tone. Kept low, or it would come in front. */
  private key(note: number, at: number, loud: number): void {
    const { ctx } = this, pitch = hertz(inOctave(note, note < 48 ? 36 : 48)), env = this.gain(0, this.placed(this.chance() * 0.7 - 0.35, this.keysIn)), tone = ctx.createOscillator(), by = ctx.createOscillator(), bent = this.gain(0, tone.frequency);
    tone.frequency.value = pitch;
    by.frequency.value = pitch * 2.001;
    this.drift.connect(tone.detune);
    by.connect(bent);
    bent.gain.setValueAtTime(pitch * 2.2 * loud, at);
    bent.gain.setTargetAtTime(pitch * 0.25, at, 0.09);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(loud * 0.8, at + 0.009);
    env.gain.setTargetAtTime(0, at + 0.01, 0.28);
    tone.connect(env);
    for (const each of [tone, by]) { each.start(at); each.stop(at + 2); }
    tone.onended = () => { this.drift.disconnect(tone.detune); env.disconnect(); };
  }

  protected chord(chord: Chord, at: number, until: number): void {
    const { ctx } = this;
    this.now = chord;
    chord.forEach((note, i) => this.notes[i].sides.forEach((into, side) => {
      const tone = ctx.createOscillator(), by = ctx.createOscillator(), bent = this.gain(0, tone.frequency), env = this.gain(0, into), pitch = hertz(note);
      tone.frequency.value = pitch;
      tone.detune.value = (side ? 1 : -1) * (4 + i);
      by.frequency.value = pitch * (side ? 1 : 2) * 1.0008; // a reed on one side, something hollow on the other
      const far = this.gain(pitch, bent.gain);
      this.reedNode.connect(far);
      this.drift.connect(tone.detune);
      by.connect(bent);
      tone.connect(env);
      env.gain.setTargetAtTime(0.42, at, 0.45 + 0.12 * i);
      env.gain.setTargetAtTime(0, until, 0.55);
      for (const each of [tone, by]) { each.start(at); each.stop(until + 4); }
      this.hold(tone, env.gain);
      tone.onended = () => { this.drift.disconnect(tone.detune); this.reedNode.disconnect(far); env.disconnect(); };
    }));
    const root = hertz(inOctave(chord[0], 31));
    this.growl.pitch.setTargetAtTime(root * (root < 52 ? 2 : 1), at, 0.02);
    this.sub.pitch.setTargetAtTime(root < 42 ? root * 2 : root, at, 0.03);
  }
}
