import { randomFrom } from '../sim/math.ts';
import { CONTINUOUS_SOUNDS, SHORT_SOUNDS, type ContinuousSound, type Cue, type Heard, type ShortSound } from './score.ts';

// The Instruments make what the Score describes, with the browser's Web Audio and
// no library. Continuous sounds are made by code; the Bearer's Moves are recordings,
// because made by code they did not convince the ear (docs/adr/0003). No rule of the
// game lives here, only how each sound is made. Every number below is tuning, to be
// judged by ear.

const VOLUME = 0.8; // of everything together
const FADE = 0.4; // seconds a continuous sound takes to follow its level

/** What a continuous sound is built from. */
interface Kit {
  ctx: BaseAudioContext;
  air: AudioBuffer; // noise in two channels that differ, for sounds that are all around
}

/** A short sound: the takes it is played from, one after the other, how loud they are played, and the seconds within which it ends. */
interface ShortRecipe { takes: readonly string[]; loudness: number; lasts: number }

// Where each recording comes from is in recordings/CC0.txt. The addresses are written whole because the build looks for them.
const SHORT: Record<ShortSound, ShortRecipe> = {
  // a burning torch swung through the air
  strike: {
    takes: [
      new URL('./recordings/strike-1.wav', import.meta.url).href,
      new URL('./recordings/strike-2.wav', import.meta.url).href,
      new URL('./recordings/strike-3.wav', import.meta.url).href,
    ],
    loudness: 1.1,
    lasts: 0.5,
  },
  // one blast of a flame thrower
  burst: {
    takes: [
      new URL('./recordings/burst-1.wav', import.meta.url).href,
      new URL('./recordings/burst-2.wav', import.meta.url).href,
      new URL('./recordings/burst-3.wav', import.meta.url).href,
    ],
    loudness: 1.55,
    lasts: 1.7,
  },
  // a fire bottle flying by, made faster and lighter
  throw: {
    takes: [
      new URL('./recordings/throw-1.wav', import.meta.url).href,
      new URL('./recordings/throw-2.wav', import.meta.url).href,
      new URL('./recordings/throw-3.wav', import.meta.url).href,
    ],
    loudness: 0.67,
    lasts: 0.55,
  },
  // a small, muffled explosion
  throwLands: {
    takes: [new URL('./recordings/throw-lands-1.wav', import.meta.url).href],
    loudness: 1.55,
    lasts: 0.95,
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

const files = new Map<string, Promise<ArrayBuffer>>(); // every recording asked for, by address: downloaded once

/** The content of a recording. One that cannot be downloaded is asked for again the next time. */
function download(address: string): Promise<ArrayBuffer> {
  let file = files.get(address);
  if (!file) {
    file = fetch(address).then((answer) => {
      if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
      return answer.arrayBuffer();
    });
    files.set(address, file);
    file.catch(() => files.delete(address));
  }
  return file;
}

/** Makes what the Score describes on a Web Audio context: the speakers, or one that only computes, for measuring. */
export class Instruments {
  /** When every recording that can be had is ready to be played. Until then, a short sound that is not ready is not heard. */
  readonly ready: Promise<void>;
  private readonly ctx: BaseAudioContext;
  private readonly out: GainNode;
  private readonly faders = {} as Record<ContinuousSound, GainNode>; // what turns each continuous sound up and down
  private readonly lastLevel = {} as Record<ContinuousSound, number>; // the level each one was last told
  private readonly takes = {} as Record<ShortSound, AudioBuffer[]>; // the recordings that are ready
  private readonly played = {} as Record<ShortSound, number>; // how many times each short sound was played

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = VOLUME;
    this.out.connect(ceiling(ctx, ctx.destination)); // many Moves at once are held back, not cut off
    const kit: Kit = { ctx, air: noiseOf(ctx, 2, 5) };
    for (const name of CONTINUOUS_SOUNDS) {
      const fader = this.faders[name] = ctx.createGain();
      fader.gain.value = this.lastLevel[name] = 0;
      CONTINUOUS[name](kit).connect(fader).connect(this.out);
    }
    this.ready = Promise.all(SHORT_SOUNDS.map(async (name) => {
      this.takes[name] = [];
      this.played[name] = 0;
      const found = await Promise.allSettled(SHORT[name].takes.map(async (address) => ctx.decodeAudioData((await download(address)).slice(0)))); // a copy: decoding empties what it is given
      this.takes[name] = found.flatMap((take) => (take.status === 'fulfilled' ? [take.value] : [])); // the ones that are missing are done without
    })).then(() => {});
  }

  play(heard: Heard): void {
    const now = this.ctx.currentTime;
    for (const name of CONTINUOUS_SOUNDS) {
      const level = heard.levels[name];
      if (Math.abs(level - this.lastLevel[name]) < 0.001) continue;
      this.lastLevel[name] = level;
      this.faders[name].gain.setTargetAtTime(level, now, FADE);
    }
    for (const cue of heard.cues) this.start(cue, now);
  }

  private start(cue: Cue, at: number): void {
    const { ctx } = this, takes = this.takes[cue.sound];
    if (!takes.length) return;
    const source = ctx.createBufferSource(), loud = ctx.createGain();
    source.buffer = takes[this.played[cue.sound]++ % takes.length]; // not the same take twice in a row, where there is more than one
    source.playbackRate.value = cue.pitch;
    loud.gain.value = cue.loudness * SHORT[cue.sound].loudness;
    source.connect(loud);
    if (ctx.createStereoPanner) { // where it is missing, everything comes from the middle
      const side = ctx.createStereoPanner();
      side.pan.value = cue.side;
      loud.connect(side).connect(this.out);
    } else loud.connect(this.out);
    source.start(at);
  }
}

/** The game's way to the speakers. Silent until `start` is called from a press, as browsers require, and for ever where the browser gives no sound. */
export class Speakers {
  private ctx: AudioContext | null = null;
  private instruments: Instruments | null = null;
  private broken = false;

  /** The recordings are downloaded at once, to be ready by the first press. */
  constructor() {
    for (const { takes } of Object.values(SHORT)) for (const address of takes) download(address).catch(() => { /* asked for again at the first press */ });
  }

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

/** Moves a setting slowly up and down around its value, for ever. */
function sway(ctx: BaseAudioContext, setting: AudioParam, timesPerSecond: number, by: number): void {
  const wave = ctx.createOscillator(), depth = ctx.createGain();
  wave.frequency.value = timesPerSecond;
  depth.gain.value = by;
  wave.connect(depth).connect(setting);
  wave.start();
}

const REACH = 4; // how loud the sounds together can be before they are simply cut

/** Where to send what must never go above 1 on the way to `out`: nothing changes up to 0.7, then it is bent. */
function ceiling(ctx: BaseAudioContext, out: AudioNode): AudioNode {
  const into = ctx.createGain(), shaper = ctx.createWaveShaper(), curve = new Float32Array(4097); // odd, so that silence stays silence
  for (let i = 0; i < curve.length; i++) {
    const loudness = (i / (curve.length - 1) * 2 - 1) * REACH, over = Math.abs(loudness) - 0.7;
    curve[i] = over <= 0 ? loudness : Math.sign(loudness) * (0.7 + 0.3 * Math.tanh(over / 0.3));
  }
  into.gain.value = 1 / REACH;
  shaper.curve = curve;
  into.connect(shaper).connect(out);
  return into;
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
