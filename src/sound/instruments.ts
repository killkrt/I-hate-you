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
}
/** One short sound being made: where it goes, when it starts, and how it differs from the last one: its pitch and the stretch of noise it uses. */
interface Voice extends Kit { out: AudioNode; at: number; pitch: number; noiseAt: number }
/** The pitch a part of a sound slides from and to, in Hz at the usual pitch, how loud it is at its loudest and how long it lasts. */
interface Shape { from: number; to: number; peak: number; lasts: number }

interface ShortRecipe { lasts: number; make: (v: Voice) => void }

const SHORT: Record<ShortSound, ShortRecipe> = {
  // the Torch swung close: a quick swish falling in pitch, and the blow under it
  strike: {
    lasts: 0.22,
    make: (v) => {
      hiss(v, { type: 'bandpass', from: 2200, to: 700, q: 1.2, peak: 1.3, attack: 0.015, lasts: 0.2 });
      thump(v, { from: 150, to: 70, peak: 0.3, lasts: 0.12 });
    },
  },
  // flames all around: a deep blow and a roar that closes slowly
  burst: {
    lasts: 0.9,
    make: (v) => {
      hiss(v, { type: 'lowpass', from: 2400, to: 300, q: 0.7, peak: 0.9, attack: 0.04, lasts: 0.85 });
      thump(v, { from: 90, to: 38, peak: 0.45, lasts: 0.5 });
    },
  },
  // fire leaving the hand: a narrow hiss that rises, with no blow
  throw: {
    lasts: 0.35,
    make: (v) => hiss(v, { type: 'bandpass', from: 500, to: 2600, q: 5, peak: 5, attack: 0.08, lasts: 0.33 }),
  },
  // the thrown fire bursting on a Shade: a bright crack and a small blow
  throwLands: {
    lasts: 0.32,
    make: (v) => {
      hiss(v, { type: 'bandpass', from: 3200, to: 900, q: 0.7, peak: 0.8, attack: 0.004, lasts: 0.3 });
      thump(v, { from: 220, to: 80, peak: 0.3, lasts: 0.18 });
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
    this.kit = { ctx, noise: noiseOf(ctx, 1, 2), air: noiseOf(ctx, 2, 5) };
    this.out = ctx.createGain();
    this.out.gain.value = VOLUME;
    this.out.connect(ctx.destination);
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
    SHORT[cue.sound].make({ ...this.kit, out: loud, at, pitch: cue.pitch, noiseAt: this.noiseAt });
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
  const source = v.ctx.createBufferSource(), filter = v.ctx.createBiquadFilter(), gain = v.ctx.createGain();
  source.buffer = v.noise;
  source.loop = true;
  filter.type = o.type;
  filter.Q.value = o.q;
  slide(filter.frequency, v, o);
  swell(gain.gain, v.at, o.peak, o.attack, o.lasts);
  source.connect(filter).connect(gain).connect(v.out);
  source.start(v.at, v.noiseAt * v.noise.duration);
  source.stop(v.at + o.lasts);
}

/** A low tone that slides down: the body of a blow. */
function thump(v: Voice, o: Shape): void {
  const tone = v.ctx.createOscillator(), gain = v.ctx.createGain();
  slide(tone.frequency, v, o);
  swell(gain.gain, v.at, o.peak, 0.005, o.lasts);
  tone.connect(gain).connect(v.out);
  tone.start(v.at);
  tone.stop(v.at + o.lasts);
}

/** Slides a frequency from where the shape starts to where it ends, over its length. */
function slide(frequency: AudioParam, v: Voice, o: Shape): void {
  frequency.setValueAtTime(o.from * v.pitch, v.at);
  frequency.exponentialRampToValueAtTime(o.to * v.pitch, v.at + o.lasts);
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

/** The same noise every time, so that a sound measured twice gives the same numbers. */
function noiseOf(ctx: BaseAudioContext, channels: number, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(channels, Math.round(seconds * ctx.sampleRate), ctx.sampleRate), chance = randomFrom(20261227);
  for (let c = 0; c < channels; c++) {
    const samples = buffer.getChannelData(c);
    for (let i = 0; i < samples.length; i++) samples[i] = chance() * 2 - 1;
  }
  return buffer;
}
