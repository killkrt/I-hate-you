import { lerp } from '../../sim/math.ts';
import type { Mood } from '../score.ts';
import { METAL, type Matter } from '../matter.ts';
import { between, hertz, inOctave, NOTE_FROM, ramp, sign, Song, type Chord, type Plan } from '../music.ts';

// Cairnwick: "Dead beacon". Fast and straight, in B phrygian, hard and cold. The chords are bars of
// iron, bowed. Under them two lines of folded sines, seven steps against five, turn over the four of the kick
// and never fall in the same place twice; the more Shades there are, the more folds they have.

const PLAN: Plan = {
  tempo: 128, perBeat: 4, bar: 16, bars: 4, swing: [0, 0.03, 0, 0.05],
  day: [[47, 54, 59, 61, 66], [43, 50, 59, 54, 57], [40, 52, 59, 54, 62], [45, 52, 59, 61, 64], [47, 54, 62, 61, 57], [38, 50, 57, 52, 61], [43, 55, 50, 59, 66], [42, 54, 59, 61, 64]],
  night: [[47, 54, 59, 62, 60], [48, 55, 59, 54, 64], [47, 54, 59, 57, 62], [45, 52, 60, 59, 64], [43, 50, 59, 54, 60], [47, 53, 59, 62, 57], [40, 52, 59, 55, 60], [42, 54, 60, 57, 64]],
  lanes: [
    { blow: 'kick', steps: 'x.......x.......', from: 0, loud: 1 },
    { blow: 'kick', steps: '....x.......x...', from: 0.12, loud: 1 },
    { blow: 'kick', steps: '..............-........-......o.', from: 0.62, loud: 0.8 },
    { blow: 'tick', steps: '..o...o...o...x.', from: 0.08, loud: 0.7 },
    { blow: 'tick', steps: '-o.--o-', from: 0.42, loud: 0.55 },
    { blow: 'steam', steps: '....x.......x...', from: 0.32, loud: 0.85 },
    { blow: 'steam', steps: '.......-.........-..........-.-.', from: 0.55, loud: 0.6, pace: 1.2 },
    { blow: 'iron', steps: '...........-..................o.', from: 0, loud: 0.5 },
    { blow: 'iron', steps: '...o..-....-..', from: 0.26, loud: 0.65 },
    { blow: 'iron', steps: '-....o...', from: 0.58, loud: 0.6, pace: 0.67 },
    { blow: 'stone', steps: 'o..-.', from: 0, loud: 0.45 },
    { blow: 'stone', steps: '-.o-.-.', from: 0.36, loud: 0.6, pace: 1.2 },
    { blow: 'slab', steps: 'x...............................................................', from: 0, loud: 0.8 },
    { blow: 'slab', steps: '........................x.......', from: 0.5, loud: 0.6, pace: 1.3 },
  ],
  strips: {
    kick: { loud: 0.66, side: 0, room: 0.02, echo: 0 }, tick: { loud: 0.42, side: 0.25, room: 0.05, echo: 0 }, steam: { loud: 0.68, side: -0.08, room: 0.22, echo: 0 },
    iron: { loud: 0.46, side: -0.45, room: 0.4, echo: 0.3 }, stone: { loud: 0.44, side: 0.5, room: 0.25, echo: 0.2 }, slab: { loud: 0.44, side: 0, room: 0.6, echo: 0 }, breath: { loud: 0.36, side: 0, room: 0.4, echo: 0 },
  },
  drums: 0.55, leader: 'kick', gives: 0.78, back: 0.09, roll: ['iron', 'stone'],
  hall: 0.75,
  echo: { left: 3, right: 5, back: 0.45, dull: 2600, wobble: 0 },
};
/** The two lines, in semitones over the root: a space is a rest. The low one is there all Night, the other comes with the Shades. */
interface Line { notes: readonly (number | null)[]; accents: string; side: number; from: number; lowest: number }
const LINES: readonly Line[] = [
  { notes: [0, null, 0, 12, null, 0, 7], accents: 'x.o-.ox', side: -0.18, from: 0, lowest: 35 },
  { notes: [12, null, 7, null, 12], accents: 'o.x.-', side: 0.4, from: 0.3, lowest: 40 },
];
const FLAT = 1; // the second of this scale, half a tone over the root: heard now and then, at Night
const BASS = '..xo..xo..xo..xx';

export class Beacon extends Song {
  private readonly metal: AudioBuffer;
  private readonly iron: AudioParam;
  private readonly ironOpen: AudioParam;
  private readonly notes: { level: AudioParam; into: AudioNode }[];
  private readonly lines: { pitch: AudioParam; folds: AudioParam; gate: AudioParam; open: AudioParam; level: AudioParam }[];
  private readonly sub: { pitch: AudioParam; loud: AudioParam; level: AudioParam };
  private readonly wind: AudioParam;
  private readonly dread: AudioParam;
  private root = 35;

  constructor(ctx: BaseAudioContext, matter: Matter, into: AudioNode, chance: () => number) {
    super(ctx, matter, into, PLAN, chance);
    this.metal = this.buffer(matter.textures.metal);

    const iron = this.gain(0, this.giving), ironOpen = this.filter('lowpass', 900, 0.8, iron);
    iron.connect(this.gain(0.9, this.room));
    this.sway(ironOpen.detune, 0.043, 700);
    this.iron = iron.gain;
    this.ironOpen = ironOpen.frequency;
    this.notes = NOTE_FROM.map((_, i) => { const level = this.gain(0, ironOpen); return { level: level.gain, into: this.placed([0, -0.5, 0.5, -0.8, 0.8][i], level) }; });

    // a sine driven through a curve that turns back on itself: each fold adds a layer of overtones
    this.lines = LINES.map(({ side }) => {
      const level = this.gain(0, this.placed(side, this.giving)), open = this.filter('lowpass', 300, 1.6, level), gate = this.gain(0, open), folds = this.gain(0.1);
      folds.connect(this.shape((x) => Math.sin(x * Math.PI * 3.5) * 0.8 + 0.15 * Math.sin(x * Math.PI * 7 + 0.6) - 0.15 * Math.sin(0.6))).connect(this.filter('highpass', 45, 0)).connect(gate);
      level.connect(this.gain(0.16, this.room));
      level.connect(this.gain(0.22, this.echo));
      return { pitch: this.hum('sine', 62, folds).frequency, folds: folds.gain, gate: gate.gain, open: open.frequency, level: level.gain };
    });

    const level = this.gain(0, this.giving), loud = this.gain(0, level);
    this.sub = { pitch: this.hum('sine', 49, loud).frequency, loud: loud.gain, level: level.gain };

    const wind = this.gain(0, this.giving), hollow = this.filter('bandpass', 760, 5, wind);
    this.texture(this.buffer(matter.textures.wind), hollow);
    this.sway(hollow.detune, 0.067, 500);
    this.sway(hollow.detune, 0.151, 260);
    wind.connect(this.gain(0.6, this.room));
    this.wind = wind.gain;

    // dread: the same iron, much larger, tuned to notes that hurt each other
    const dread = this.gain(0, this.room), dull = this.filter('lowpass', 1300, 0.7, dread);
    for (const [note, side, perSecond] of [[36, -0.8, 0.13], [35, 0.8, 0.19], [41.4, 0.1, 0.09]]) {
      const swell = this.gain(0.6, this.placed(side, dull));
      this.sway(swell.gain, perSecond, 0.4);
      this.texture(this.metal, swell, 2 ** ((note - METAL.note) / 12));
    }
    this.dread = dread.gain;
  }

  protected follow({ night, beat, threat, warmth }: Mood, at: number): void {
    this.notes.forEach(({ level }, i) => this.glide(level, i === 0 ? lerp(0.7, 1, warmth) : ramp(warmth, NOTE_FROM[i], NOTE_FROM[i] + 0.2), at, 1));
    this.glide(this.iron, 0.42 * lerp(1, 0.6, threat), at, 1);
    this.glide(this.ironOpen, between(380, 3000, warmth) * lerp(1.25, 0.85, night), at, 1);
    this.lines.forEach(({ level }, i) => this.glide(level, [0.36, 0.27][i] * beat * (LINES[i].from ? ramp(threat, LINES[i].from, LINES[i].from + 0.25) : lerp(0.5, 1, ramp(threat, 0.05, 0.6))), at, 0.5));
    this.glide(this.sub.level, 0.24 * beat * lerp(0.6, 1, threat), at, 0.5);
    this.glide(this.wind, 0.2 * lerp(0.6, 1, Math.max(night * 0.5, threat)), at, 1);
    this.glide(this.dread, 0.75 * threat ** 1.5, at, 0.8);
  }

  protected move({ beat, night }: Mood, at: number, count: number, closing: boolean): void {
    if (beat <= 0.02) return;
    if (!closing) this.lines.forEach((line, i) => {
      const { notes, accents, lowest } = LINES[i], over = notes[count % notes.length], loud = sign(accents, count) * (0.8 + 0.2 * this.chance());
      if (over === null || !loud) return;
      const strays = night > 0.5 && over === 0 && this.chance() < 0.12 + 0.12 * this.threat, note = inOctave(this.root, lowest - 5) + over + (strays ? FLAT : 0);
      line.pitch.setTargetAtTime(hertz(note), at, 0.004);
      this.pluck(line.gate, loud, at, 0.003, 0.03, 0.055 + 0.05 * this.threat);
      this.pluck(line.folds, 0.1 + 0.75 * this.threat * loud, at, 0.004, 0.03, 0.06, 0.09);
      this.pluck(line.open, between(420, 4200, this.threat) * (0.5 + loud * 0.5), at, 0.004, 0.03, 0.07, 190);
    });
    const bass = sign(BASS, count);
    this.sub.loud.setTargetAtTime(bass, at, 0.012);
  }

  protected chord(chord: Chord, at: number, until: number): void {
    chord.forEach((note, i) => {
      const bow = this.ctx.createBufferSource(), env = this.gain(0, this.notes[i].into);
      bow.buffer = this.metal;
      bow.loop = true;
      bow.playbackRate.value = 2 ** ((note - METAL.note) / 12);
      bow.connect(env);
      env.gain.setTargetAtTime(0.5, at + 0.25 * i, 0.8 + 0.15 * i); // the bow takes one bar after the other
      env.gain.setTargetAtTime(0, until, 0.9);
      bow.start(at, this.chance() * METAL.lasts);
      bow.stop(until + 6);
      this.hold(bow, env.gain);
      bow.onended = () => env.disconnect();
    });
    this.root = chord[0];
    this.sub.pitch.setTargetAtTime(hertz(inOctave(chord[0], 31)), at, 0.01);
  }
}
