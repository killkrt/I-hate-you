import { randomFrom } from '../sim/math.ts';
import { CONTINUOUS_SOUNDS, type ContinuousSound, type Cue, type Heard, type ShortSound } from './score.ts';

// The Instruments make what the Score describes, with the browser's Web Audio and
// nothing else: no audio file, no library. No rule of the game lives here, only
// how each sound is made. Every number below is tuning, to be judged by ear.

const VOLUME = 0.8; // of everything together
const FADE = 0.4; // seconds a continuous sound takes to follow its level

/** What a sound is built from. */
interface Kit {
  ctx: BaseAudioContext;
  noise: AudioBuffer; // one channel
  air: AudioBuffer; // two channels that differ, for sounds that are all around
  flicker: AudioBuffer; // the uneven swelling of flames, from -1 to 1
  sparks: AudioBuffer; // scattered crackles
}
/** One short sound being made: where it goes, when it starts, and how it differs from the last one: its pitch and the stretch of noise it uses. */
interface Voice extends Kit { out: AudioNode; at: number; pitch: number; noiseAt: number }
/** The pitch a part of a sound slides from and to, in Hz at the usual pitch, how loud it is at its loudest and how long it lasts. The slide takes the whole length, unless `slides` says how many seconds. */
interface Shape { from: number; to: number; peak: number; lasts: number; slides?: number }

interface ShortRecipe { lasts: number; make: (v: Voice) => void }

// Every Move is built in layers: the blow itself, its low body, the flames it
// throws out, and a few sparks. The body has a part around 200 to 400 Hz too:
// a phone's speaker gives nothing of what is below.
const SHORT: Record<ShortSound, ShortRecipe> = {
  // the Torch swung close: a dull smack, and its flame dragged through the air
  strike: {
    lasts: 0.38,
    make: (v) => {
      hiss(v, { type: 'lowpass', from: 1500, to: 220, q: 0.7, peak: 2.2, attack: 0.004, lasts: 0.12 });
      thump(v, { from: 165, to: 62, slides: 0.08, peak: 0.75, lasts: 0.24 });
      thump(v, { from: 380, to: 190, slides: 0.05, peak: 0.3, lasts: 0.12 });
      flames(v, { from: 1900, to: 320, peak: 2, attack: 0.05, lasts: 0.36 });
      crackle(v, { peak: 0.35, attack: 0.03, lasts: 0.36 });
    },
  },
  // flames all around: the deepest blow, a roar that closes slowly, and sparks falling after it
  burst: {
    lasts: 1.5,
    make: (v) => {
      hiss(v, { type: 'lowpass', from: 2600, to: 160, q: 0.7, peak: 1.7, attack: 0.006, lasts: 0.3 });
      thump(v, { from: 120, to: 40, slides: 0.22, peak: 0.95, lasts: 0.75 });
      thump(v, { from: 260, to: 105, slides: 0.16, peak: 0.45, lasts: 0.35 });
      flames(v, { from: 2400, to: 200, peak: 2, attack: 0.07, lasts: 1.4 });
      crackle(v, { peak: 0.7, attack: 0.15, lasts: 1.45 });
    },
  },
  // fire leaving the hand: a soft push, then flames that rush away, rising, with no blow
  throw: {
    lasts: 0.5,
    make: (v) => {
      thump(v, { from: 95, to: 150, slides: 0.12, peak: 0.45, lasts: 0.22 });
      hiss(v, { type: 'bandpass', from: 280, to: 1300, q: 1.1, peak: 2.6, attack: 0.09, lasts: 0.42 });
      flames(v, { from: 500, to: 1500, peak: 1.3, attack: 0.07, lasts: 0.48 });
    },
  },
  // the thrown fire bursting on a Shade: a hard crack, a heavy blow and flames that catch
  throwLands: {
    lasts: 0.85,
    make: (v) => {
      hiss(v, { type: 'bandpass', from: 2600, to: 700, q: 0.6, peak: 1.6, attack: 0.002, lasts: 0.07 });
      hiss(v, { type: 'lowpass', from: 1300, to: 180, q: 0.7, peak: 2.6, attack: 0.004, lasts: 0.2 });
      thump(v, { from: 210, to: 52, slides: 0.1, peak: 0.95, lasts: 0.4 });
      thump(v, { from: 460, to: 170, slides: 0.07, peak: 0.35, lasts: 0.18 });
      flames(v, { from: 2600, to: 300, peak: 1.7, attack: 0.04, lasts: 0.75 });
      crackle(v, { peak: 0.7, attack: 0.02, lasts: 0.8 });
    },
  },
};

/** Each continuous sound, built once and left running; what it returns is turned up and down by its level. */
const CONTINUOUS: Record<ContinuousSound, (kit: Kit) => AudioNode> = {
  // air through a narrow gap that opens and closes slowly, in gusts
  wind: ({ ctx, air }) => {
    const source = ctx.createBufferSource(), dull = ctx.createBiquadFilter(), gap = ctx.createBiquadFilter(), gust = ctx.createGain();
    source.buffer = air;
    source.loop = true;
    dull.type = 'lowpass';
    dull.frequency.value = 1200;
    gap.type = 'bandpass';
    gap.frequency.value = 380;
    gap.Q.value = 0.7;
    gust.gain.value = 0.35;
    sway(ctx, gap.frequency, 0.13, 150);
    sway(ctx, gap.frequency, 0.31, 80);
    sway(ctx, gust.gain, 0.09, 0.11);
    source.connect(dull).connect(gap).connect(gust);
    source.start();
    return gust;
  },
};

/** How long a short sound lasts, in seconds. */
export const lastsFor = (sound: ShortSound): number => SHORT[sound].lasts;

/** Makes what the Score describes on a Web Audio context: the speakers, or one that only computes, for measuring. */
export class Instruments {
  private readonly kit: Kit;
  private readonly out: GainNode;
  private readonly faders = {} as Record<ContinuousSound, GainNode>; // what turns each continuous sound up and down
  private readonly lastLevel = {} as Record<ContinuousSound, number>; // the level each one was last told
  private noiseAt = 0; // where in the noise the next short sound starts, from 0 to 1

  constructor(ctx: BaseAudioContext) {
    this.kit = { ctx, noise: noiseOf(ctx, 1, 2), air: noiseOf(ctx, 2, 5), flicker: flickerOf(ctx, 3), sparks: sparksOf(ctx, 3) };
    this.out = ctx.createGain();
    this.out.gain.value = VOLUME;
    this.out.connect(bend(ctx, ceiling, ctx.destination)); // many Moves at once are held back, not cut off
    for (const name of CONTINUOUS_SOUNDS) {
      const fader = this.faders[name] = ctx.createGain();
      fader.gain.value = this.lastLevel[name] = 0;
      CONTINUOUS[name](this.kit).connect(fader).connect(this.out);
    }
  }

  play(heard: Heard): void {
    const now = this.kit.ctx.currentTime;
    for (const name of CONTINUOUS_SOUNDS) {
      const level = heard.levels[name];
      if (Math.abs(level - this.lastLevel[name]) < 0.001) continue;
      this.lastLevel[name] = level;
      this.faders[name].gain.setTargetAtTime(level, now, FADE);
    }
    for (const cue of heard.cues) this.start(cue, now);
  }

  private start(cue: Cue, at: number): void {
    const { ctx } = this.kit, loud = ctx.createGain();
    loud.gain.value = cue.loudness;
    if (ctx.createStereoPanner) { // where it is missing, everything comes from the middle
      const side = ctx.createStereoPanner();
      side.pan.value = cue.side;
      loud.connect(side).connect(this.out);
    } else loud.connect(this.out);
    this.noiseAt = (this.noiseAt + 0.37) % 1; // not the same stretch of noise every time
    // the layers are pressed together, so that they are heard as one sound; before the loudness, so that a far Move is fainter and otherwise the same
    SHORT[cue.sound].make({ ...this.kit, out: bend(ctx, Math.tanh, loud), at, pitch: cue.pitch, noiseAt: this.noiseAt });
  }
}

/** The game's way to the speakers. Silent until `start` is called from a press, as browsers require, and for ever where the browser gives no sound. */
export class Speakers {
  private ctx: AudioContext | null = null;
  private instruments: Instruments | null = null;
  private broken = false;

  /** To be called from a press of the player; every press may call it. */
  start(): void {
    if (this.broken) return;
    try {
      if (!this.ctx) {
        const Context = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) { this.broken = true; return; }
        this.ctx = new Context();
        this.instruments = new Instruments(this.ctx);
      }
      if (this.ctx.state !== 'running') void this.ctx.resume()?.catch(() => { /* the next press tries again */ });
    } catch (error) { this.giveUp(error); }
  }

  get running(): boolean { return !this.broken && this.ctx?.state === 'running'; }

  /** Nothing is kept for later: what cannot be heard now is never heard. */
  play(heard: Heard): void {
    if (!this.running) return;
    try { this.instruments!.play(heard); } catch (error) { this.giveUp(error); }
  }

  /** The game goes on without sound. */
  private giveUp(error: unknown): void {
    this.broken = true;
    console.warn('No sound:', error);
    try { void this.ctx?.close()?.catch(() => {}); } catch { /* it was not open */ }
  }
}

// ---------------------------------------------------------------- what sounds are built from

/** Noise through a filter that slides from one pitch to another, rising fast and dying away. */
function hiss(v: Voice, o: Shape & { type: BiquadFilterType; q: number; attack: number }): void {
  const filter = v.ctx.createBiquadFilter(), gain = v.ctx.createGain();
  filter.type = o.type;
  filter.Q.value = o.q;
  slide(filter.frequency, v, o);
  swell(gain.gain, v.at, o.peak, o.attack, o.lasts);
  loop(v, v.noise, o.lasts).connect(filter).connect(gain).connect(v.out);
}

/** Fire itself: dull noise that swells and sinks unevenly, as flames do. */
function flames(v: Voice, o: Shape & { attack: number }): void {
  const uneven = v.ctx.createGain(), flicker = loop(v, v.flicker, o.lasts), depth = v.ctx.createGain();
  depth.gain.value = 0.55;
  flicker.connect(depth).connect(uneven.gain);
  uneven.connect(v.out);
  hiss({ ...v, out: uneven, noiseAt: (v.noiseAt + 0.5) % 1 }, { ...o, type: 'lowpass', q: 0.5 }); // not the noise of the blow
}

/** A few sparks: scattered crackles, never in the same places twice. */
function crackle(v: Voice, o: { peak: number; attack: number; lasts: number }): void {
  const gain = v.ctx.createGain();
  swell(gain.gain, v.at, o.peak, o.attack, o.lasts);
  loop(v, v.sparks, o.lasts).connect(gain).connect(v.out);
}

/** Plays a stretch of a buffer for as long as asked, from a place that changes from one sound to the next. */
function loop(v: Voice, buffer: AudioBuffer, lasts: number): AudioBufferSourceNode {
  const source = v.ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(v.at, v.noiseAt * buffer.duration);
  source.stop(v.at + lasts);
  return source;
}

/** A low tone that slides: the body of a blow. */
function thump(v: Voice, o: Shape): void {
  const tone = v.ctx.createOscillator(), gain = v.ctx.createGain();
  slide(tone.frequency, v, o);
  swell(gain.gain, v.at, o.peak, 0.005, o.lasts);
  tone.connect(gain).connect(v.out);
  tone.start(v.at);
  tone.stop(v.at + o.lasts);
}

/** Slides a frequency from where the shape starts to where it ends. */
function slide(frequency: AudioParam, v: Voice, o: Shape): void {
  frequency.setValueAtTime(o.from * v.pitch, v.at);
  frequency.exponentialRampToValueAtTime(o.to * v.pitch, v.at + (o.slides ?? o.lasts));
}

/** From nothing up to `peak`, then dying away to nothing by the end. */
function swell(gain: AudioParam, at: number, peak: number, attack: number, lasts: number): void {
  const tail = Math.min(0.02, lasts / 4); // the last moment goes all the way down, so that the end does not click
  gain.setValueAtTime(0, at);
  gain.linearRampToValueAtTime(peak, at + attack);
  gain.exponentialRampToValueAtTime(peak * 0.03, at + lasts - tail);
  gain.linearRampToValueAtTime(0, at + lasts);
}

/** Moves a setting slowly up and down around its value, for ever. */
function sway(ctx: BaseAudioContext, setting: AudioParam, timesPerSecond: number, by: number): void {
  const wave = ctx.createOscillator(), depth = ctx.createGain();
  wave.frequency.value = timesPerSecond;
  depth.gain.value = by;
  wave.connect(depth).connect(setting);
  wave.start();
}

const BEND_REACH = 4; // how loud what is bent can be before it is simply cut

/** Where to send what has to be bent by a function of its loudness on the way to `out`. The function leaves quiet sounds as they are and never goes above 1. */
function bend(ctx: BaseAudioContext, by: (loudness: number) => number, out: AudioNode): AudioNode {
  const into = ctx.createGain(), shaper = ctx.createWaveShaper(), curve = new Float32Array(4097); // odd, so that silence stays silence
  for (let i = 0; i < curve.length; i++) curve[i] = by((i / (curve.length - 1) * 2 - 1) * BEND_REACH);
  into.gain.value = 1 / BEND_REACH;
  shaper.curve = curve;
  into.connect(shaper).connect(out);
  return into;
}

/** Changes nothing up to 0.7, then bends so as never to pass 1. */
function ceiling(loudness: number): number {
  const over = Math.abs(loudness) - 0.7;
  return over <= 0 ? loudness : Math.sign(loudness) * (0.7 + 0.3 * Math.tanh(over / 0.3));
}

/** Heights drawn by chance about 20 times per second, with smooth slopes between them. */
function flickerOf(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const count = seconds * 20, chance = randomFrom(20261228), heights = Array.from({ length: count }, () => chance() * 2 - 1);
  const buffer = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate), samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const at = i / samples.length * count, from = Math.floor(at), slope = (1 - Math.cos((at - from) * Math.PI)) / 2;
    samples[i] = heights[from] * (1 - slope) + heights[(from + 1) % count] * slope;
  }
  return buffer;
}

/** About 25 crackles per second, most of them faint, each a few thousandths of a second of noise dying away. */
function sparksOf(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate), samples = buffer.getChannelData(0), chance = randomFrom(20261229);
  for (let n = 0; n < seconds * 25; n++) {
    const from = Math.floor(chance() * samples.length), loud = 0.1 + 0.9 * chance() ** 3, dies = (0.0007 + 0.003 * chance()) * ctx.sampleRate;
    let dull = 0; // takes the edge off the noise
    for (let i = 0; i < dies * 6; i++) {
      dull += (chance() * 2 - 1 - dull) * 0.45;
      samples[(from + i) % samples.length] += dull * loud * Math.exp(-i / dies);
    }
  }
  return buffer;
}

/** The same noise every time, so that a sound measured twice gives the same numbers. */
function noiseOf(ctx: BaseAudioContext, channels: number, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(channels, Math.round(seconds * ctx.sampleRate), ctx.sampleRate), chance = randomFrom(20261227);
  for (let c = 0; c < channels; c++) {
    const samples = buffer.getChannelData(c);
    for (let i = 0; i < samples.length; i++) samples[i] = chance() * 2 - 1;
  }
  return buffer;
}
