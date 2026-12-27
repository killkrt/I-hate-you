import { clamp, randomFrom } from '../sim/math.ts';
import type { ShadeKind } from '../sim/types.ts';
import { CONTINUOUS_SOUNDS, SHORT_SOUNDS, SILENT, type ContinuousSound, type Cue, type Heard, type ShortSound, type Tone } from './score.ts';

// The Instruments make what the Score describes, with the browser's Web Audio and
// no library. Continuous sounds are made by code, all but the wheels, and short ones
// are recordings (docs/adr/0003). No rule of the game lives here, only how each sound is made.
// Every number below is tuning, to be judged by ear.

const VOLUME = 0.8; // of everything together
const FADE = 0.4; // seconds a continuous sound takes to follow what the Score says of it
const CUT = 0.05; // the same, for a short sound that is cut: fast, but without a click

/** What a continuous sound is built from. */
interface Kit {
  ctx: BaseAudioContext;
  air: AudioBuffer; // noise in two channels that differ, for sounds that are all around
  hiss: AudioBuffer; // noise in one channel, for sounds that come from one place
  once: (name: string, make: () => AudioBuffer) => AudioBuffer; // what several sounds are built from is made only once
  recorded: (address: string, use: (recording: AudioBuffer) => void) => void; // hands over a recording as soon as it is ready, or never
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
  // slow steps in loose earth
  step: {
    takes: [
      new URL('./recordings/step-1.wav', import.meta.url).href,
      new URL('./recordings/step-2.wav', import.meta.url).href,
      new URL('./recordings/step-3.wav', import.meta.url).href,
      new URL('./recordings/step-4.wav', import.meta.url).href,
    ],
    loudness: 0.25,
    lasts: 0.5,
  },
  // blows on something padded
  struck: {
    takes: [
      new URL('./recordings/struck-1.wav', import.meta.url).href,
      new URL('./recordings/struck-2.wav', import.meta.url).href,
      new URL('./recordings/struck-3.wav', import.meta.url).href,
    ],
    loudness: 1.4,
    lasts: 0.4,
  },
  // a tap of a knife on a board, dulled
  refused: {
    takes: [new URL('./recordings/refused-1.wav', import.meta.url).href],
    loudness: 0.65,
    lasts: 0.15,
  },
  // gear rattling on someone's back
  hire: {
    takes: [
      new URL('./recordings/hire-1.wav', import.meta.url).href,
      new URL('./recordings/hire-2.wav', import.meta.url).href,
    ],
    loudness: 0.75,
    lasts: 0.85,
  },
  // three blows of a hammer on stakes
  build: {
    takes: [new URL('./recordings/build-1.wav', import.meta.url).href],
    loudness: 1,
    lasts: 1.4,
  },
  // a wooden wagon coming to a stop
  makeCamp: {
    takes: [new URL('./recordings/make-camp-1.wav', import.meta.url).href],
    loudness: 1,
    lasts: 1.95,
  },
  // the rattle of a wagon
  breakCamp: {
    takes: [
      new URL('./recordings/break-camp-1.wav', import.meta.url).href,
      new URL('./recordings/break-camp-2.wav', import.meta.url).href,
    ],
    loudness: 1,
    lasts: 0.9,
  },
  // a sword on something large
  guardBlow: {
    takes: [
      new URL('./recordings/guard-blow-1.wav', import.meta.url).href,
      new URL('./recordings/guard-blow-2.wav', import.meta.url).href,
      new URL('./recordings/guard-blow-3.wav', import.meta.url).href,
    ],
    loudness: 0.65,
    lasts: 0.5,
  },
  // a thin whip, quicker
  slingerShot: {
    takes: [
      new URL('./recordings/slinger-shot-1.wav', import.meta.url).href,
      new URL('./recordings/slinger-shot-2.wav', import.meta.url).href,
      new URL('./recordings/slinger-shot-3.wav', import.meta.url).href,
    ],
    loudness: 0.6,
    lasts: 0.4,
  },
  // punches on cloth
  followerHit: {
    takes: [
      new URL('./recordings/follower-hit-1.wav', import.meta.url).href,
      new URL('./recordings/follower-hit-2.wav', import.meta.url).href,
      new URL('./recordings/follower-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.7,
    lasts: 0.4,
  },
  // something falling, with a rustle of cloth
  followerDies: {
    takes: [
      new URL('./recordings/follower-dies-1.wav', import.meta.url).href,
      new URL('./recordings/follower-dies-2.wav', import.meta.url).href,
      new URL('./recordings/follower-dies-3.wav', import.meta.url).href,
    ],
    loudness: 1.1,
    lasts: 1.65,
  },
  // an axe on a door
  barricadeHit: {
    takes: [
      new URL('./recordings/barricade-hit-1.wav', import.meta.url).href,
      new URL('./recordings/barricade-hit-2.wav', import.meta.url).href,
      new URL('./recordings/barricade-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.9,
    lasts: 0.4,
  },
  // a wooden building collapsing
  barricadeBreaks: {
    takes: [new URL('./recordings/barricade-breaks-1.wav', import.meta.url).href],
    loudness: 1.5,
    lasts: 2.3,
  },
  // twigs breaking, slowed down
  shadeHit: {
    takes: [
      new URL('./recordings/shade-hit-1.wav', import.meta.url).href,
      new URL('./recordings/shade-hit-2.wav', import.meta.url).href,
      new URL('./recordings/shade-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.8,
    lasts: 0.6,
  },
  // an unnatural breath going by
  shadeDies: {
    takes: [new URL('./recordings/shade-dies-1.wav', import.meta.url).href],
    loudness: 1.1,
    lasts: 1.55,
  },
  // pops of a gas flame
  shadeBurns: {
    takes: [
      new URL('./recordings/shade-burns-1.wav', import.meta.url).href,
      new URL('./recordings/shade-burns-2.wav', import.meta.url).href,
      new URL('./recordings/shade-burns-3.wav', import.meta.url).href,
    ],
    loudness: 1,
    lasts: 0.5,
  },
  // a sudden jet of gas, slowed down
  ambush: {
    takes: [new URL('./recordings/ambush-1.wav', import.meta.url).href],
    loudness: 1.9,
    lasts: 1.2,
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

const WAGON = new URL('./recordings/wheels-loop.wav', import.meta.url).href;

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
    shape(SILENT, (setting, value) => { setting.value = value; });
    return { out: gusts, shape };
  },
  // a large fire: a deep roar under slow, heavy crackles
  cartFire: (kit) => fire(kit, { roarBelow: [420, 150], roar: [0.35, 4.2], hissAround: 1300, hiss: [0.1, 0.16], crackles: [0.5, 0.75], popsPerSecond: 9, popsAround: 1100, flicker: [1, 5], depth: 0.3 }),
  // a rag burning in the wind: quick flaps and a little hiss, nothing deep
  torch: (kit) => fire(kit, { roarBelow: [700, 520], roar: [0.26, 0.55], hissAround: 2600, hiss: [0.065, 0.09], crackles: [0.2, 0.16], popsPerSecond: 5, popsAround: 3200, flicker: [5, 13], depth: 0.45 }),
  // a creaking wooden wagon, played over and over: as fast as the Cart goes, and duller under a full Load. The one continuous sound that is a recording
  wheels: ({ ctx, recorded }) => {
    const wagon = ctx.createBufferSource(), dull = ctx.createBiquadFilter(), out = ctx.createGain();
    wagon.loop = true;
    dull.type = 'lowpass';
    out.gain.value = 1.1;
    wagon.connect(dull).connect(out);
    recorded(WAGON, (buffer) => { wagon.buffer = buffer; wagon.start(); });
    const shape: Voice['shape'] = ({ body, pace }, set) => {
      set(dull.frequency, 6000 - 4000 * body);
      set(wagon.playbackRate, pace);
    };
    shape(SILENT, (setting, value) => { setting.value = value; });
    return { out, shape };
  },
  prowlerLeft: (kit) => shades(kit, 'prowler', 0),
  prowlerRight: (kit) => shades(kit, 'prowler', 0.5),
  thiefLeft: (kit) => shades(kit, 'thief', 0),
  thiefRight: (kit) => shades(kit, 'thief', 0.5),
  bruteLeft: (kit) => shades(kit, 'brute', 0),
  bruteRight: (kit) => shades(kit, 'brute', 0.5),
  lurkerLeft: (kit) => shades(kit, 'lurker', 0),
  lurkerRight: (kit) => shades(kit, 'lurker', 0.5),
};

/** How a kind of Shade moves, written as knocks one after the other, and the air that moves with it. Neither human nor animal: no breath, no voice, no step that could be a person's. */
interface ShadeRecipe { seconds: number; moves: (chance: () => number, seconds: number) => Knock[]; loudness: number; air: { around: number; narrow: number; loudness: number } }

const SHADES: Record<ShadeKind, ShadeRecipe> = {
  // something dry dragged along the ground, again and again
  prowler: {
    seconds: 9.7,
    moves: (chance, seconds) => every(seconds, 0.72, 0.16, chance).flatMap((at, i) => [
      { at, loud: 0.8 + 0.3 * chance(), pitch: i % 2 ? 470 : 380, rough: 1, comes: 0.13, fades: 0.14 },
      { at: at + 0.2 + 0.1 * chance(), loud: 0.16 * chance(), pitch: 1500 + 700 * chance(), rough: 0.5, comes: 0.001, fades: 0.012 },
    ]),
    loudness: 1.5,
    air: { around: 620, narrow: 1.2, loudness: 0.16 },
  },
  // quick dry ticks, running and stopping
  thief: {
    seconds: 7.3,
    moves: (chance, seconds) => every(seconds, 0.083, 0.02, chance).filter((at) => Math.sin(2 * Math.PI * 7 * at / seconds) > -0.75).map((at, i) => (
      { at, loud: 0.45 + 0.5 * chance(), pitch: (i % 2 ? 2300 : 2900) + 500 * chance(), rough: 0.55, comes: 0.0008, fades: 0.007 }
    )),
    loudness: 1.5,
    air: { around: 4200, narrow: 1.5, loudness: 0.07 },
  },
  // a great weight set down, then stone ground against stone
  brute: {
    seconds: 11.3,
    moves: (chance, seconds) => every(seconds, 1.4, 0.12, chance).flatMap((at) => [
      { at, loud: 1.2, pitch: 64, rough: 0.15, comes: 0.006, fades: 0.17 },
      { at, loud: 0.6, pitch: 230 + 40 * chance(), rough: 0.6, comes: 0.004, fades: 0.07 },
      { at: at + 0.45 + 0.1 * chance(), loud: 0.75, pitch: 170, rough: 1, comes: 0.28, fades: 0.2 },
    ]),
    loudness: 1.2,
    air: { around: 110, narrow: 1.5, loudness: 0.7 },
  },
  // a stiff thing bent until it slips: bursts of clicks, closer and closer together
  lurker: {
    seconds: 8.9,
    moves: (chance, seconds) => every(seconds, 0.78, 0.2, chance).flatMap((from) => {
      const knocks: Knock[] = [], pitch = 850 + 350 * chance();
      for (let at = 0, wait = 0.062; at < 0.5; at += wait, wait = Math.max(0.017, wait * 0.9)) knocks.push({ at: from + at, loud: 0.25 + at * 1.1, pitch: pitch * (1 + at * 0.6), rough: 0.2, comes: 0.0005, fades: 0.011 });
      return knocks;
    }),
    loudness: 1.3,
    air: { around: 1250, narrow: 22, loudness: 0.55 },
  },
};

/** The Shades of one kind on one side. The first moves alone; as there are more, a second and a third join in, each at a pace of its own, so that many sound like many.
 * `from` is where in its moves it starts, as a share of them: the two sides must not move together. */
function shades(kit: Kit, kind: ShadeKind, from: number): Voice {
  const { ctx, hiss } = kit, { seconds, moves, loudness, air } = SHADES[kind];
  const buffer = kit.once(kind, () => knocks(ctx, seconds, moves(randomFrom(seconds * 1000), seconds)));
  const out = ctx.createGain(), breeze = ctx.createBiquadFilter(), breezeLoud = ctx.createGain();
  out.gain.value = loudness;
  const others = [0.87, 1.16].map((pace, i) => {
    const joins = ctx.createGain();
    loop(ctx, buffer, pace, seconds * ((from + (i + 1) * 0.29) % 1)).connect(joins).connect(out);
    return joins;
  });
  loop(ctx, buffer, 1, seconds * from).connect(out);
  breeze.type = 'bandpass';
  breeze.frequency.value = air.around;
  breeze.Q.value = air.narrow;
  loop(ctx, hiss, 1, from).connect(breeze).connect(breezeLoud).connect(out);
  const shape: Voice['shape'] = ({ body }, set) => {
    others.forEach((joins, i) => set(joins.gain, 0.6 * clamp(body * 2 - i, 0, 1)));
    set(breezeLoud.gain, air.loudness * (1 + body));
  };
  shape(SILENT, (setting, value) => { setting.value = value; });
  return { out, shape };
}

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
  const shape: Voice['shape'] = ({ body, broken }, set) => {
    const between = ([thin, full]: [number, number]): number => thin + (full - thin) * body;
    set(roar.frequency, between(recipe.roarBelow));
    set(deep.frequency, between(recipe.roarBelow));
    set(roarLoud.gain, between(recipe.roar));
    set(hissLoud.gain, between(recipe.hiss));
    set(crackleLoud.gain, between(recipe.crackles));
    set(gasps.gain, 1 - broken);
    set(gaspDepth.gain, broken);
  };
  shape(SILENT, (setting, value) => { setting.value = value; });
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
    const made = new Map<string, AudioBuffer>();
    const once: Kit['once'] = (name, make) => { const buffer = made.get(name) ?? make(); made.set(name, buffer); return buffer; };
    const read = async (address: string): Promise<AudioBuffer> => ctx.decodeAudioData((await download(address)).slice(0)); // a copy: decoding empties what it is given
    const loops: Promise<void>[] = [];
    const recorded: Kit['recorded'] = (address, use) => { loops.push(read(address).then(use, () => { /* done without */ })); };
    const kit: Kit = { ctx, air: noiseOf(ctx, 2, 5), hiss: noiseOf(ctx, 1, 7), once, recorded };
    for (const name of CONTINUOUS_SOUNDS) {
      const fader = ctx.createGain(), place = ctx.createStereoPanner?.(), { out, shape } = CONTINUOUS[name](kit); // where it cannot be placed, everything comes from the middle
      fader.gain.value = 0;
      out.connect(fader);
      (place ? fader.connect(place) : fader).connect(this.out);
      this.going[name] = { fader, place, shape, told: SILENT };
    }
    this.ready = Promise.all([...loops, ...SHORT_SOUNDS.map(async (name) => {
      this.takes[name] = [];
      this.played[name] = 0;
      const found = await Promise.allSettled(SHORT[name].takes.map(read));
      this.takes[name] = found.flatMap((take) => (take.status === 'fulfilled' ? [take.value] : [])); // the ones that are missing are done without
    })]).then(() => {});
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
    for (const address of [WAGON, ...Object.values(SHORT).flatMap(({ takes }) => takes)]) download(address).catch(() => { /* asked for again at the first press */ });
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
const differ = (a: Tone, b: Tone): boolean => (a.level === 0) !== (b.level === 0) || (['level', 'side', 'body', 'broken', 'pace'] as const).some((part) => Math.abs(a[part] - b[part]) > 0.004);

// ---------------------------------------------------------------- what sounds are built from

/** Plays a stretch of samples over and over, from now on: at this pace, starting so many seconds into it. */
function loop(ctx: BaseAudioContext, buffer: AudioBuffer, pace = 1, from = 0): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = pace;
  source.start(0, from);
  return source;
}

/** One thing touching another. */
interface Knock {
  at: number; // seconds from the start of the loop
  loud: number;
  pitch: number; // Hz: of the ring, or around which the noise is
  rough: number; // from 0, a clean ring, to 1, only noise
  comes: number; // seconds it takes to be at its loudest
  fades: number; // seconds it then takes to be about a third as loud
}

const KNOCK_RATE = 16000; // samples per second: enough for the highest of them

/** Moments about so many seconds apart, never quite, that fill a loop. */
function every(seconds: number, apart: number, uneven: number, chance: () => number): number[] {
  const count = Math.round(seconds / apart);
  return Array.from({ length: count }, (_, i) => (i + 0.5) * seconds / count + (chance() * 2 - 1) * uneven / 2);
}

/** Knocks one after the other. What goes past the end goes on from the start, so that they can be looped. */
function knocks(ctx: BaseAudioContext, seconds: number, list: readonly Knock[]): AudioBuffer {
  const rate = KNOCK_RATE, buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate), samples = buffer.getChannelData(0), chance = randomFrom(seconds * 1000 + list.length);
  for (const { at, loud, pitch, rough, comes, fades } of list) {
    const from = Math.round(at * rate) + samples.length, dull = Math.min(1, 2 * Math.PI * pitch / rate); // noise is made as low as the knock is
    let low = 0, lower = 0;
    for (let i = 0; i < (comes + fades * 6) * rate; i++) {
      const t = i / rate, height = t < comes ? t / comes : Math.exp(-(t - comes) / fades);
      low += (chance() * 2 - 1 - low) * dull;
      lower += (low - lower) * dull;
      samples[(from + i) % samples.length] += loud * height * (Math.sin(2 * Math.PI * pitch * t) * (1 - rough) + (low - lower) * rough / Math.sqrt(dull) * 1.5);
    }
  }
  return buffer;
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
