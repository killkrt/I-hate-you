import { clamp, lerp } from '../sim/math.ts';
import { BREATH, type Matter } from './matter.ts';
import type { Samples } from './samples.ts';
import type { Mood } from './score.ts';

// The Music: a dark Song for each Village, made while the game runs, with the browser's Web Audio and no
// library (docs/adr/0004). A Song knows how the Music has to be now, which the Score says, and nothing of
// the rules. Here is what the newer ones have in common: the clock, the drums, the room and the echo, and what
// the Journey does to all of it. What makes each one itself, its synths, its chords and its patterns, is in songs/.
// The first one, songs/pulse.ts, came before all this and does it by itself: it shares only the Rack.
// The author rejected high plucks, blips and any melody in front: no Song has them.
// Every number below is tuning, to be judged by ear.

const LOUDNESS = 0.7; // of the Music as a whole, beside the other sounds
const FADE = 0.4; // seconds it takes to come and to go, as any continuous sound
const RISE = 1.5; // the same when it comes out of silence with no beat: an atmosphere is there before it is noticed
const GONE = 3; // seconds after which nothing is left of it, and it stops costing anything
const AHEAD = 0.25; // seconds written before they are heard, so that a slow frame leaves no hole
/** What happens to the drums once they have wholly fallen apart. The first four are how often a blow goes missing (less so the first of a bar, or the time would be lost), sounds broken, or stumbles into a second one. */
const FALLEN = { missing: 0.38, firstMissing: 0.1, broken: 0.85, stumbles: 0.2, late: 0.06, sags: 0.25 }; // the last two: the most seconds a blow comes late, and how much its pitch can drop

/** From the root up, in the order in which a warmer Music adds them. */
export type Chord = readonly [number, number, number, number, number];
export const NOTE_FROM = [0, 0.16, 0.32, 0.48, 0.64];

const SIGNS: Record<string, number> = { x: 1, o: 0.68, '-': 0.36 };
/** The strength of a sign: a dot, or anything else, is nothing. */
export const sign = (steps: string, count: number): number => SIGNS[steps[count % steps.length]] ?? 0;

/** What one blow plays, over and over; from which threat on; `pace` makes it larger or smaller. */
export interface Lane { blow: string; steps: string; from: number; loud: number; pace?: number }
export interface Strip { loud: number; side: number; room: number; echo: number }
export interface Plan {
  tempo: number; perBeat: number; bar: number; bars: number; // sixteenths or sextuplets in a beat; steps in a bar; bars a chord lasts
  swing: readonly number[]; // how late each step of a beat is, in steps
  day: readonly Chord[]; night: readonly Chord[];
  lanes: readonly Lane[]; strips: Record<string, Strip>;
  drums: number; // how loud they are together
  leader: string; gives: number; back: number; // the blow everything else gives way to, by how much, and the seconds it takes to come back
  roll: readonly [string, string]; // what closes a phrase
  hall: number; // how loud the room is
  echo: { left: number; right: number; back: number; dull: number; wobble: number }; // in steps
}

export const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);
export const between = (low: number, high: number, t: number): number => low * (high / low) ** t;
export const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);
export const inOctave = (note: number, lowest: number): number => lowest + (((note - lowest) % 12) + 12) % 12;

/** A Song as the Instruments know it: `play` has it go on as the Score says, and `end` has it fade for good. */
export interface Playing { play(mood: Mood): void; end(): void }

/** What every Song is built with. */
export abstract class Rack {
  protected readonly ctx: BaseAudioContext;
  protected readonly sources: AudioScheduledSourceNode[] = []; // those that never end by themselves
  private readonly aims = new Map<AudioParam, number>(); // where each setting that glides is going

  constructor(ctx: BaseAudioContext) { this.ctx = ctx; }

  protected glide(setting: AudioParam, value: number, at: number, seconds: number): void {
    if (this.aims.get(setting) === value) return;
    this.aims.set(setting, value);
    setting.setTargetAtTime(value, at, seconds);
  }

  protected buffer(channels: readonly Samples[]): AudioBuffer {
    const buffer = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate);
    channels.forEach((samples, c) => buffer.copyToChannel(samples, c));
    return buffer;
  }

  protected gain(value: number, into?: AudioNode | AudioParam): GainNode {
    const node = this.ctx.createGain();
    node.gain.value = value;
    if (into instanceof AudioParam) node.connect(into);
    else if (into) node.connect(into);
    return node;
  }

  protected filter(type: BiquadFilterType, frequency: number, q: number, into?: AudioNode): BiquadFilterNode {
    const node = this.ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    if (into) node.connect(into);
    return node;
  }

  protected squeeze(above: number, ratio: number, attack: number, release: number): DynamicsCompressorNode {
    const node = this.ctx.createDynamicsCompressor();
    node.threshold.value = above;
    node.ratio.value = ratio;
    node.attack.value = attack;
    node.release.value = release;
    node.knee.value = 8;
    return node;
  }

  protected shape(bent: (x: number) => number): WaveShaperNode {
    const node = this.ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) curve[i] = bent(i / 2048 - 1);
    node.curve = curve;
    node.oversample = '2x';
    return node;
  }

  protected bend(drive: number): WaveShaperNode { return this.shape((x) => Math.tanh(x * drive) / Math.tanh(drive)); }

  protected placed(side: number, into: AudioNode): AudioNode {
    if (!this.ctx.createStereoPanner) return this.gain(1, into);
    const node = this.ctx.createStereoPanner();
    node.pan.value = side;
    node.connect(into);
    return node;
  }

  /** A tone that goes on as long as the song. */
  protected hum(wave: OscillatorType, frequency: number, into: AudioNode, cents = 0): OscillatorNode {
    const tone = this.ctx.createOscillator();
    tone.type = wave;
    tone.frequency.value = frequency;
    tone.detune.value = cents;
    tone.connect(into);
    tone.start();
    this.sources.push(tone);
    return tone;
  }

  /** A number that can glide and be sent to many settings at once. */
  protected number(value: number): ConstantSourceNode {
    const node = this.ctx.createConstantSource();
    node.offset.value = value;
    node.start();
    this.sources.push(node);
    return node;
  }

  /** A texture that goes round for as long as the song. */
  protected texture(buffer: AudioBuffer, into: AudioNode, pace = 1): AudioBufferSourceNode {
    const node = this.ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.playbackRate.value = pace;
    node.connect(into);
    node.start();
    this.sources.push(node);
    return node;
  }

  protected sway(setting: AudioParam, perSecond: number, by: number): void { if (by) this.hum('sine', perSecond, this.gain(by, setting)); }

  /** Opens at once and closes by itself. */
  protected pluck(setting: AudioParam, to: number, at: number, opens: number, holds: number, closes: number, rest = 0): void {
    setting.setTargetAtTime(to, at, opens);
    setting.setTargetAtTime(rest, at + holds, closes);
  }
}

export abstract class Song extends Rack implements Playing {
  protected readonly plan: Plan;
  protected readonly chance: () => number;
  protected readonly step: number; // seconds
  protected readonly giving: GainNode; // all that is not a blow goes here
  protected readonly room: GainNode;
  protected readonly echo: GainNode;
  protected threat = 0; // as of the last beat
  private readonly out: GainNode;
  private readonly into: AudioNode;
  private readonly strips: Record<string, GainNode> = {};
  private readonly blows: Record<'whole' | 'broken', Record<string, AudioBuffer[]>>;
  private readonly taken: Record<string, number> = {};
  private readonly muffler: AudioParam[];
  private readonly full: AudioParam;
  private held: { source: AudioScheduledSourceNode; env: AudioParam }[] = []; // the notes of the chord under way
  private leaving: ReturnType<typeof setTimeout> | undefined;
  private level = 0; // as last told; 0 is not playing
  private at = 0; // when the next step is due
  private count = 0; // of the steps written
  private crumble = 0; // as last told
  private turn: 'none' | 'gap' | 'roll' = 'none'; // how a bar that closes a phrase ends

  constructor(ctx: BaseAudioContext, matter: Matter, into: AudioNode, plan: Plan, chance: () => number) {
    super(ctx);
    this.into = into;
    this.plan = plan;
    this.chance = chance;
    this.step = 60 / plan.tempo / plan.perBeat;
    const buffers = (of: Record<string, Samples[]>) => Object.fromEntries(Object.entries(of).map(([name, takes]) => [name, takes.map((take) => this.buffer([take]))]));
    this.blows = { whole: buffers(matter.whole), broken: buffers(matter.broken) };

    this.out = this.gain(0);
    const muffler = [0.9, 1.1].map((q) => this.filter('lowpass', 19000, q)), mix = muffler[0], full = this.gain(1), glue = this.squeeze(-16, 2, 0.028, 0.16);
    this.muffler = muffler.map((filter) => filter.frequency);
    this.full = full.gain;
    mix.connect(muffler[1]).connect(this.filter('highpass', 28, 0)).connect(full).connect(glue).connect(this.bend(1.25)).connect(this.gain(0.6, this.out));

    this.giving = this.gain(1, mix);
    this.room = this.gain(1);
    const hall = ctx.createConvolver();
    hall.buffer = this.buffer(matter.hall);
    this.room.connect(hall).connect(this.gain(plan.hall, this.giving));

    this.echo = this.gain(1);
    const left = ctx.createDelay(3), right = ctx.createDelay(3), { echo } = plan;
    left.delayTime.value = this.step * echo.left;
    right.delayTime.value = this.step * echo.right;
    this.sway(left.delayTime, 0.43, echo.wobble);
    this.sway(right.delayTime, 0.31, echo.wobble);
    this.echo.connect(this.filter('highpass', 180, 0)).connect(left).connect(this.filter('lowpass', echo.dull, 0)).connect(right).connect(this.gain(echo.back, left));
    left.connect(this.gain(0.45, this.placed(-0.75, this.giving)));
    right.connect(this.gain(0.45, this.placed(0.75, this.giving)));
    right.connect(this.gain(0.15, this.room));

    const drums = this.gain(plan.drums, mix), sum = this.gain(1);
    sum.connect(this.bend(1.4)).connect(this.gain(0.8, drums));
    sum.connect(this.squeeze(-28, 6, 0.008, 0.14)).connect(this.gain(0.3, drums));
    for (const [blow, { loud, side, room, echo: far }] of Object.entries(plan.strips)) {
      const strip = this.gain(loud, this.placed(side, sum));
      strip.connect(this.gain(room * plan.drums, this.room));
      if (far) strip.connect(this.gain(far * plan.drums, this.echo));
      this.strips[blow] = strip;
    }
  }

  /** Where everything that glides has to go. */
  protected abstract follow(mood: Mood, at: number): void;
  /** One step of the synths. `closing`: the last beat of a phrase that ends with a gap. */
  protected abstract move(mood: Mood, at: number, count: number, closing: boolean): void;
  /** The chord of this moment, and all that is tuned to it. */
  protected abstract chord(chord: Chord, at: number, until: number): void;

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
    for (; this.at < now + AHEAD; this.at += this.step, this.count++) this.write(mood, this.at);
  }

  /** Fades away and is never heard again: another Song takes its place. */
  end(): void {
    const now = this.ctx.currentTime;
    if (this.level > 0) this.rest(now);
    this.level = 0;
    this.out.gain.setTargetAtTime(0, now, FADE);
    for (const source of this.sources) source.stop(now + GONE);
  }

  /** From the start of the bar it was in, with the chord it had. */
  private begin(now: number, mood: Mood): void {
    clearTimeout(this.leaving);
    this.out.connect(this.into);
    this.count -= this.count % this.plan.bar;
    this.at = now + 0.05;
    if (this.count % this.phrase !== 0) this.change(this.at, mood.night); // otherwise it is about to be written
  }

  /** Lets go of the chord. Once nothing is heard any more it is taken off: what leads nowhere is not computed. */
  private rest(now: number): void {
    for (const { source, env } of this.held) {
      env.setTargetAtTime(0, now + AHEAD, FADE); // after what was already written
      source.stop(now + AHEAD + GONE);
    }
    this.held = [];
    this.leaving = setTimeout(() => this.out.disconnect(), GONE * 1000);
  }

  /** The steps a chord lasts. */
  private get phrase(): number { return this.plan.bar * this.plan.bars; }

  private change(at: number, night: number): void {
    const chords = night > 0.5 ? this.plan.night : this.plan.day, { phrase, count } = this;
    this.held = [];
    this.chord(chords[Math.floor(count / phrase) % chords.length], at, at + (phrase - count % phrase) * this.step);
  }

  /** A note that lasts as long as its chord, or less if the Music stops. */
  protected hold(source: AudioScheduledSourceNode, env: AudioParam): void { this.held.push({ source, env }); }

  /** One step. */
  private write(mood: Mood, time: number): void {
    const { count, plan, phrase } = this, { bar, perBeat } = plan, place = count % bar, at = time + (plan.swing[count % perBeat] ?? 0) * this.step;
    this.crumble = mood.crumble;
    if (count % perBeat === 0) this.threat = mood.threat;
    if (place === 0) this.turn = count % phrase < phrase - bar || count % (phrase * 2) < phrase || this.threat < 0.28 ? 'none' : this.chance() < 0.55 ? 'gap' : 'roll';
    for (const [i, frequency] of this.muffler.entries()) this.glide(frequency, between(19000, i ? 280 : 260, mood.muffle), time, 0.25);
    this.glide(this.full, lerp(1, 0.75, mood.muffle), time, 0.25);
    this.follow(mood, time);
    if (count % phrase === 0) this.change(at, mood.night);
    const turning = place >= bar - perBeat ? this.turn : 'none', { beat } = mood;
    this.move(mood, at, count, turning === 'gap');
    if (beat <= 0.02) return;
    if (turning === 'none') for (const lane of plan.lanes) this.lane(lane, at, beat);
    else if (turning === 'roll') {
      const step = place - (bar - perBeat), times = step < perBeat / 2 ? 1 : 2;
      for (let i = 0; i < times; i++) this.blow(plan.roll[(step + i) % 2], at + i * this.step / times, (0.45 + 0.5 * step / perBeat) * beat, 1 - 0.04 * step);
    } else if (place === bar - perBeat) this.blow('breath', at, 0.8 * beat, 1, Math.max(0, BREATH - perBeat * this.step));
  }

  private lane({ blow, steps, from, loud, pace = 1 }: Lane, at: number, beat: number): void {
    const now = sign(steps, this.count) * loud * beat * (from === 0 ? 1 : ramp(this.threat, from - 0.04, from + 0.12));
    if (now >= 0.03) this.blow(blow, at, now, pace);
  }

  /** One blow, never quite like the one before. When the Defence gives way it can go missing, come late, sag, sound broken and stumble. */
  private blow(blow: string, time: number, loud: number, pace = 1, from = 0): void {
    const { chance, crumble, plan } = this, fails = (often: number): boolean => crumble > 0 && chance() < crumble * often, leads = blow === plan.leader;
    if (fails(leads && this.count % plan.bar === 0 ? FALLEN.firstMissing : FALLEN.missing)) return;
    const at = time + 0.004 * chance() + crumble * FALLEN.late * chance(), strength = loud * (0.8 + 0.2 * chance()), pitch = pace * (1 + (chance() - 0.5) * (leads ? 0.01 : 0.07)) * (1 - crumble * FALLEN.sags * chance());
    this.strike(blow, at, strength, pitch, from, fails(FALLEN.broken));
    if (fails(FALLEN.stumbles)) this.strike(blow, at + this.step / 2, strength / 2, pitch * 0.8, from, true);
    if (!leads) return;
    this.giving.gain.setTargetAtTime(1 - plan.gives * strength, at, 0.006);
    this.giving.gain.setTargetAtTime(1, at + 0.07, plan.back);
  }

  private strike(blow: string, at: number, loud: number, pitch: number, from: number, broken: boolean): void {
    const takes = this.blows[broken ? 'broken' : 'whole'][blow], source = this.ctx.createBufferSource(), take = this.taken[blow] = (this.taken[blow] ?? 0) + 1;
    source.buffer = takes[take % takes.length];
    source.playbackRate.value = pitch;
    source.connect(this.gain(loud, this.strips[blow]));
    source.start(at, from);
  }
}
