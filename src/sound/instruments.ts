import { clamp, randomFrom } from '../sim/math.ts';
import { CONTINUOUS_SOUNDS, SHORT_SOUNDS, type ContinuousSound, type Cue, type Heard, type ShortSound, type Tone } from './score.ts';

// The Instruments make what the Score describes, with the browser's Web Audio and
// no library. Continuous sounds are made by code, short ones are recordings
// (docs/adr/0003). No rule of the game lives here, only how each sound is made.
// Every number below is tuning, to be judged by ear.

const VOLUME = 0.8; // of everything together
const FADE = 0.4; // seconds a continuous sound takes to follow what the Score says of it
const CUT = 0.05; // the same, for a short sound that is cut: fast, but without a click

/** What a continuous sound is built from. */
interface Kit {
  ctx: BaseAudioContext;
  air: AudioBuffer; // noise in two channels that differ, for sounds that are all around
  hiss: AudioBuffer; // noise in one channel, for sounds that come from one place
}

/** A continuous sound once built: where it comes out, and, when it can change, what makes it fuller, thinner or broken. */
interface Voice { out: AudioNode; shape?: (tone: Tone, set: (setting: AudioParam, value: number) => void) => void }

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
  // a torch catching fire: flames torn away
  steal: {
    takes: [
      new URL('./recordings/steal-1.wav', import.meta.url).href,
      new URL('./recordings/steal-2.wav', import.meta.url).href,
      new URL('./recordings/steal-3.wav', import.meta.url).href,
    ],
    loudness: 1.6,
    lasts: 0.8,
  },
  // a few twigs crackling
  gather: {
    takes: [
      new URL('./recordings/gather-1.wav', import.meta.url).href,
      new URL('./recordings/gather-2.wav', import.meta.url).href,
      new URL('./recordings/gather-3.wav', import.meta.url).href,
    ],
    loudness: 0.6,
    lasts: 0.35,
  },
  // jets of gas lit all at once
  stoke: {
    takes: [new URL('./recordings/stoke-1.wav', import.meta.url).href],
    loudness: 1.2,
    lasts: 2.1,
  },
  // a burst of steam that dies away: the Torch put out
  fall: {
    takes: [new URL('./recordings/fall-1.wav', import.meta.url).href],
    loudness: 1.3,
    lasts: 1.45,
  },
  // a torch being lit
  rise: {
    takes: [new URL('./recordings/rise-1.wav', import.meta.url).href],
    loudness: 1.1,
    lasts: 0.95,
  },
  // the wood of a large tree straining
  creak: {
    takes: [
      new URL('./recordings/creak-1.wav', import.meta.url).href,
      new URL('./recordings/creak-2.wav', import.meta.url).href,
      new URL('./recordings/creak-3.wav', import.meta.url).href,
    ],
    loudness: 1.3,
    lasts: 3.2,
  },
};

/** Each continuous sound, built once and left running; what comes out of it is turned up and down, and placed, by what the Score says. */
const CONTINUOUS: Record<ContinuousSound, (kit: Kit) => Voice> = {
  // air through a gap that opens and closes slowly, wide and high by Day, low and dark at Night, with a hum that grows in the dark
  wind: ({ ctx, air }) => {
    const source = loop(ctx, air), dull = ctx.createBiquadFilter(), gap = ctx.createBiquadFilter(), hollow = ctx.createBiquadFilter();
    const rush = ctx.createGain(), hum = ctx.createGain(), gusts = ctx.createGain(), gustDepth = ctx.createGain();
    dull.type = 'lowpass';
    gap.type = hollow.type = 'bandpass';
    gap.Q.value = 0.7;
    hollow.Q.value = 9;
    sway(ctx, gap.frequency, 0.13, 70);
    sway(ctx, gap.frequency, 0.31, 40);
    sway(ctx, hollow.frequency, 0.07, 45);
    source.connect(dull).connect(gap).connect(rush).connect(gusts);
    source.connect(hollow).connect(hum).connect(gusts);
    loop(ctx, wander(ctx, 23, 0.05, 0.5)).connect(gustDepth).connect(gusts.gain);
    const shape: Voice['shape'] = ({ body, broken }, set) => {
      const between = (open: number, dark: number): number => open * (dark / open) ** body; // as the ear hears pitch
      set(dull.frequency, between(1700, 650));
      set(gap.frequency, between(520, 210));
      set(hollow.frequency, between(620, 360));
      set(rush.gain, between(0.42, 0.6)); // a lower wind needs more to be heard as loud
      set(hum.gain, 0.9 * body ** 2);
      set(gustDepth.gain, 0.8 * broken);
    };
    shape({ level: 0, side: 0, body: 0, broken: 0 }, (setting, value) => { setting.value = value; });
    return { out: gusts, shape };
  },
  // a large fire: a deep roar under slow, heavy crackles
  cartFire: (kit) => fire(kit, { roarBelow: [420, 150], roar: [0.35, 4.2], hissAround: 1300, hiss: [0.1, 0.16], crackles: [0.5, 0.75], popsPerSecond: 9, popsAround: 1100, flicker: [1, 5], depth: 0.3 }),
  // a rag burning in the wind: quick flaps and a little hiss, nothing deep
  torch: (kit) => fire(kit, { roarBelow: [700, 520], roar: [0.26, 0.55], hissAround: 2600, hiss: [0.065, 0.09], crackles: [0.2, 0.16], popsPerSecond: 5, popsAround: 3200, flicker: [5, 13], depth: 0.45 }),
};

/** What makes one fire unlike another. Pairs go from the thinnest body to the fullest. */
interface FireRecipe {
  roarBelow: [thin: number, full: number]; // Hz: the lower, the deeper
  roar: [thin: number, full: number]; // loudness
  hissAround: number; // Hz
  hiss: [thin: number, full: number];
  crackles: [thin: number, full: number];
  popsPerSecond: number;
  popsAround: number; // Hz
  flicker: [slowest: number, fastest: number]; // times per second the flames swell
  depth: number; // how much they do, below 1
}

/** A fire: flames that roar and hiss, swelling unevenly, and crackles on top. A broken one goes out for a moment and catches again. */
function fire({ ctx, hiss: noise }: Kit, recipe: FireRecipe): Voice {
  const roar = ctx.createBiquadFilter(), deep = ctx.createBiquadFilter(), roarLoud = ctx.createGain();
  const hiss = ctx.createBiquadFilter(), hissLoud = ctx.createGain(), crackleLoud = ctx.createGain();
  const flames = ctx.createGain(), gasps = ctx.createGain(), gaspDepth = ctx.createGain();
  const source = loop(ctx, noise);
  roar.type = deep.type = 'lowpass';
  hiss.type = 'bandpass';
  hiss.frequency.value = recipe.hissAround;
  hiss.Q.value = 0.5;
  source.connect(roar).connect(deep).connect(roarLoud).connect(flames);
  source.connect(hiss).connect(hissLoud).connect(flames);
  flames.gain.value = 1 - recipe.depth;
  const [slowest, fastest] = recipe.flicker, swell = ctx.createGain();
  swell.gain.value = recipe.depth;
  loop(ctx, wander(ctx, 13, slowest, fastest)).connect(swell).connect(flames.gain);
  flames.connect(gasps);
  loop(ctx, crackles(ctx, 11, recipe.popsPerSecond, recipe.popsAround)).connect(crackleLoud).connect(gasps);
  // what is broken away from a steady fire is given back only in gasps
  loop(ctx, wander(ctx, 9, 0.8, 4, (height) => clamp((height + 0.1) * 5, 0, 1))).connect(gaspDepth).connect(gasps.gain);
  const shape = ({ body, broken }: { body: number; broken: number }, set: (setting: AudioParam, value: number) => void): void => {
    const between = ([thin, full]: [number, number]): number => thin + (full - thin) * body;
    set(roar.frequency, between(recipe.roarBelow));
    set(deep.frequency, between(recipe.roarBelow));
    set(roarLoud.gain, between(recipe.roar));
    set(hissLoud.gain, between(recipe.hiss));
    set(crackleLoud.gain, between(recipe.crackles));
    set(gasps.gain, 1 - broken);
    set(gaspDepth.gain, broken);
  };
  shape({ body: 0, broken: 0 }, (setting, value) => { setting.value = value; });
  return { out: gasps, shape };
}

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
  private readonly going = {} as Record<ContinuousSound, { fader: GainNode; place?: StereoPannerNode; shape: Voice['shape']; told: Tone }>; // the continuous sounds, and what each was last told
  private readonly takes = {} as Record<ShortSound, AudioBuffer[]>; // the recordings that are ready
  private readonly played = {} as Record<ShortSound, number>; // how many times each short sound was played
  private readonly sounding = new Map<AudioBufferSourceNode, GainNode>(); // the short sounds still being heard, and how loud each is

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = VOLUME;
    this.out.connect(ceiling(ctx, ctx.destination)); // many Moves at once are held back, not cut off
    const kit: Kit = { ctx, air: noiseOf(ctx, 2, 5), hiss: noiseOf(ctx, 1, 7) };
    for (const name of CONTINUOUS_SOUNDS) {
      const fader = ctx.createGain(), place = ctx.createStereoPanner?.(), { out, shape } = CONTINUOUS[name](kit); // where it cannot be placed, everything comes from the middle
      fader.gain.value = 0;
      out.connect(fader);
      (place ? fader.connect(place) : fader).connect(this.out);
      this.going[name] = { fader, place, shape, told: { level: 0, side: 0, body: 0, broken: 0 } };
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
      const going = this.going[name], tone = heard.tones[name];
      if (!differ(going.told, tone)) continue;
      const wasSilent = going.told.level === 0;
      going.told = tone;
      going.fader.gain.setTargetAtTime(tone.level, now, FADE);
      if (tone.level === 0) continue; // it fades as it is
      const fade = wasSilent ? FADE / 20 : FADE; // what starts, starts from its own place and shape, not from where it was last heard
      if (going.place) going.place.pan.setTargetAtTime(tone.side, now, fade);
      going.shape?.(tone, (setting, value) => setting.setTargetAtTime(value, now, fade));
    }
    for (const cue of heard.cues) this.start(cue, now);
  }

  /** Ends the short sounds still being heard. */
  cut(): void {
    const now = this.ctx.currentTime;
    for (const [source, loud] of this.sounding) {
      loud.gain.setTargetAtTime(0, now, CUT);
      source.stop(now + CUT * 8);
    }
    this.sounding.clear();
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
    this.sounding.set(source, loud);
    source.onended = () => this.sounding.delete(source);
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

  /** For when the Journey stops being heard: a short sound would otherwise go on to its end. */
  cut(): void {
    if (!this.running) return;
    try { this.instruments!.cut(); } catch (error) { this.giveUp(error); }
  }

  /** The game goes on without sound. */
  private giveUp(error: unknown): void {
    this.broken = true;
    console.warn('No sound:', error);
    try { void this.ctx?.close()?.catch(() => {}); } catch { /* it was not open */ }
  }
}

/** Whether what is asked of a continuous sound has changed enough to be heard. Silence is always told exactly. */
const differ = (a: Tone, b: Tone): boolean => (a.level === 0) !== (b.level === 0) || (['level', 'side', 'body', 'broken'] as const).some((part) => Math.abs(a[part] - b[part]) > 0.004);

// ---------------------------------------------------------------- what sounds are built from

/** Plays a stretch of samples over and over, from now on. */
function loop(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

const SLOW_RATE = 8000; // samples per second, for what is too slow to be heard by itself

/** An uneven swell between -1 and 1, for moving a setting. It joins up with its own start, so that it can be looped without a click. */
function wander(ctx: BaseAudioContext, seconds: number, slowest: number, fastest: number, bend = (height: number): number => height): AudioBuffer {
  const buffer = ctx.createBuffer(1, seconds * SLOW_RATE, SLOW_RATE), samples = buffer.getChannelData(0), chance = randomFrom(seconds * 1000 + fastest);
  const waves = Array.from({ length: 10 }, () => ({ turns: Math.round((slowest + (fastest - slowest) * chance()) * seconds), from: chance() }));
  for (let i = 0; i < samples.length; i++) {
    let height = 0;
    for (const { turns, from } of waves) height += Math.sin(2 * Math.PI * (turns * i / samples.length + from));
    samples[i] = bend(clamp(height / 5, -1, 1));
  }
  return buffer;
}

/** Wood cracking at random moments: most pops faint, a few sharp. It can be looped too. */
function crackles(ctx: BaseAudioContext, seconds: number, perSecond: number, around: number): AudioBuffer {
  const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate), samples = buffer.getChannelData(0), chance = randomFrom(perSecond * 1000 + around);
  for (let pop = 0; pop < seconds * perSecond; pop++) {
    const from = Math.floor(chance() * samples.length), loud = 0.08 + 0.92 * chance() ** 4, fades = (0.0015 + 0.007 * chance() ** 2) * rate, pitch = around * 2 ** (chance() * 2 - 1);
    for (let i = 0; i < fades * 6; i++) {
      const ring = Math.sin(2 * Math.PI * pitch * i / rate) * 0.6 + (chance() * 2 - 1) * 0.4;
      samples[(from + i) % samples.length] += loud * ring * Math.exp(-i / fades) * Math.min(1, i / 8);
    }
  }
  return buffer;
}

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
