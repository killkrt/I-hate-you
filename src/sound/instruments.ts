import { clamp, randomFrom } from '../sim/math.ts';
import type { ShadeKind } from '../sim/types.ts';
import type { Matter, SongName } from './matter.ts';
import type { Playing } from './music.ts';
import { CHANNELS, type Channel } from './settings.ts';
import { Beacon } from './songs/beacon.ts';
import { Embers } from './songs/embers.ts';
import { Pulse } from './songs/pulse.ts';
import { CONTINUOUS_SOUNDS, rankOf, RANKS, SHORT_SOUNDS, SILENT, type ContinuousSound, type Cue, type Heard, type Part, type ShortSound, type Tone } from './score.ts';

// The Instruments make what the Score describes, with the browser's Web Audio and
// no library. The wind and the refill are made by code; the Rain, the fires, the wheels, the Shades and
// every short sound are recordings (docs/adr/0003); the Music is in music.ts and songs/. No rule of the game lives here, only how each sound is made.
// Every number below is tuning, to be judged by ear.

const VOLUME = 0.73; // of everything together
const FADE = 0.4; // seconds a continuous sound takes to follow what the Score says of it
const CUT = 0.05; // the same, for a short sound that is cut: fast, but without a click
const TURN = 0.05; // the same, for a volume the player changes: it has to answer the hand
const PARTS: readonly Part[] = [...RANKS, 'music'];
const DUCK = { down: 0.04, up: 0.25 }; // the same, for a rank that is turned down, at once, and for one that comes back

/** What a continuous sound is built from. */
interface Kit {
  ctx: BaseAudioContext;
  air: AudioBuffer; // noise in two channels that differ, for sounds that are all around
  hiss: AudioBuffer; // noise in one channel, for sounds that come from one place
  replay: (address: string, pace?: number, from?: number) => AudioBufferSourceNode; // a recording played over and over at this pace, starting at a share of it, as soon as it is ready
}

/** A continuous sound once built: where it comes out, and, when it can change, what makes it fuller, thinner or broken. */
interface Voice { out: AudioNode; shape?: (tone: Tone, set: (setting: AudioParam, value: number) => void) => void }

/** A short sound: the takes it is played from, one after the other, and how loud they are played. */
interface ShortRecipe { takes: readonly string[]; loudness: number }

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
  },
  // one blast of a flame thrower
  burst: {
    takes: [
      new URL('./recordings/burst-1.wav', import.meta.url).href,
      new URL('./recordings/burst-2.wav', import.meta.url).href,
      new URL('./recordings/burst-3.wav', import.meta.url).href,
    ],
    loudness: 1.55,
  },
  // a fire bottle flying by, made faster and lighter
  throw: {
    takes: [
      new URL('./recordings/throw-1.wav', import.meta.url).href,
      new URL('./recordings/throw-2.wav', import.meta.url).href,
      new URL('./recordings/throw-3.wav', import.meta.url).href,
    ],
    loudness: 0.67,
  },
  // a small, muffled explosion
  throwLands: {
    takes: [new URL('./recordings/throw-lands-1.wav', import.meta.url).href],
    loudness: 1.55,
  },
  // a torch catching fire: flames torn away
  steal: {
    takes: [
      new URL('./recordings/steal-1.wav', import.meta.url).href,
      new URL('./recordings/steal-2.wav', import.meta.url).href,
      new URL('./recordings/steal-3.wav', import.meta.url).href,
    ],
    loudness: 1.6,
  },
  // a few twigs crackling
  gather: {
    takes: [
      new URL('./recordings/gather-1.wav', import.meta.url).href,
      new URL('./recordings/gather-2.wav', import.meta.url).href,
      new URL('./recordings/gather-3.wav', import.meta.url).href,
    ],
    loudness: 0.6,
  },
  // jets of gas lit all at once
  stoke: {
    takes: [new URL('./recordings/stoke-1.wav', import.meta.url).href],
    loudness: 1.2,
  },
  // a burst of steam that dies away: the Torch put out
  fall: {
    takes: [new URL('./recordings/fall-1.wav', import.meta.url).href],
    loudness: 1.3,
  },
  // a torch being lit
  rise: {
    takes: [new URL('./recordings/rise-1.wav', import.meta.url).href],
    loudness: 1.1,
  },
  // a flame flapping like cloth
  torchLow: {
    takes: [
      new URL('./recordings/torch-low-1.wav', import.meta.url).href,
      new URL('./recordings/torch-low-2.wav', import.meta.url).href,
    ],
    loudness: 1.75,
  },
  // a jet of gas catching
  torchFull: {
    takes: [new URL('./recordings/torch-full-1.wav', import.meta.url).href],
    loudness: 1.5,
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
  },
  // blows on something padded
  struck: {
    takes: [
      new URL('./recordings/struck-1.wav', import.meta.url).href,
      new URL('./recordings/struck-2.wav', import.meta.url).href,
      new URL('./recordings/struck-3.wav', import.meta.url).href,
    ],
    loudness: 1.4,
  },
  // a tap of a knife on a board, dulled
  refused: {
    takes: [new URL('./recordings/refused-1.wav', import.meta.url).href],
    loudness: 0.65,
  },
  // gear rattling on someone's back
  hire: {
    takes: [
      new URL('./recordings/hire-1.wav', import.meta.url).href,
      new URL('./recordings/hire-2.wav', import.meta.url).href,
    ],
    loudness: 0.75,
  },
  // three blows of a hammer on stakes
  build: {
    takes: [new URL('./recordings/build-1.wav', import.meta.url).href],
    loudness: 1,
  },
  // a wooden wagon coming to a stop
  makeCamp: {
    takes: [new URL('./recordings/make-camp-1.wav', import.meta.url).href],
    loudness: 1,
  },
  // the rattle of a wagon
  breakCamp: {
    takes: [
      new URL('./recordings/break-camp-1.wav', import.meta.url).href,
      new URL('./recordings/break-camp-2.wav', import.meta.url).href,
    ],
    loudness: 1,
  },
  // a sword on something large
  guardBlow: {
    takes: [
      new URL('./recordings/guard-blow-1.wav', import.meta.url).href,
      new URL('./recordings/guard-blow-2.wav', import.meta.url).href,
      new URL('./recordings/guard-blow-3.wav', import.meta.url).href,
    ],
    loudness: 0.65,
  },
  // a thin whip, quicker
  slingerShot: {
    takes: [
      new URL('./recordings/slinger-shot-1.wav', import.meta.url).href,
      new URL('./recordings/slinger-shot-2.wav', import.meta.url).href,
      new URL('./recordings/slinger-shot-3.wav', import.meta.url).href,
    ],
    loudness: 0.6,
  },
  // punches on cloth
  followerHit: {
    takes: [
      new URL('./recordings/follower-hit-1.wav', import.meta.url).href,
      new URL('./recordings/follower-hit-2.wav', import.meta.url).href,
      new URL('./recordings/follower-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.7,
  },
  // something falling, with a rustle of cloth
  followerDies: {
    takes: [
      new URL('./recordings/follower-dies-1.wav', import.meta.url).href,
      new URL('./recordings/follower-dies-2.wav', import.meta.url).href,
      new URL('./recordings/follower-dies-3.wav', import.meta.url).href,
    ],
    loudness: 1.1,
  },
  // an axe on a door
  barricadeHit: {
    takes: [
      new URL('./recordings/barricade-hit-1.wav', import.meta.url).href,
      new URL('./recordings/barricade-hit-2.wav', import.meta.url).href,
      new URL('./recordings/barricade-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.9,
  },
  // a wooden building collapsing
  barricadeBreaks: {
    takes: [new URL('./recordings/barricade-breaks-1.wav', import.meta.url).href],
    loudness: 1.5,
  },
  // twigs breaking, slowed down
  shadeHit: {
    takes: [
      new URL('./recordings/shade-hit-1.wav', import.meta.url).href,
      new URL('./recordings/shade-hit-2.wav', import.meta.url).href,
      new URL('./recordings/shade-hit-3.wav', import.meta.url).href,
    ],
    loudness: 0.8,
  },
  // an unnatural breath going by
  shadeDies: {
    takes: [new URL('./recordings/shade-dies-1.wav', import.meta.url).href],
    loudness: 1.1,
  },
  // pops of a gas flame
  shadeBurns: {
    takes: [
      new URL('./recordings/shade-burns-1.wav', import.meta.url).href,
      new URL('./recordings/shade-burns-2.wav', import.meta.url).href,
      new URL('./recordings/shade-burns-3.wav', import.meta.url).href,
    ],
    loudness: 1,
  },
  // a sudden jet of gas, slowed down
  ambush: {
    takes: [new URL('./recordings/ambush-1.wav', import.meta.url).href],
    loudness: 1.9,
  },
  // an arrow going by, slowed down
  stoneFlies: {
    takes: [
      new URL('./recordings/stone-flies-1.wav', import.meta.url).href,
      new URL('./recordings/stone-flies-2.wav', import.meta.url).href,
      new URL('./recordings/stone-flies-3.wav', import.meta.url).href,
    ],
    loudness: 1.2,
  },
  // a thump on something large and hollow, of wood
  stoneOnWood: {
    takes: [
      new URL('./recordings/stone-on-wood-1.wav', import.meta.url).href,
      new URL('./recordings/stone-on-wood-2.wav', import.meta.url).href,
      new URL('./recordings/stone-on-wood-3.wav', import.meta.url).href,
    ],
    loudness: 1.1,
  },
  // a single dry thump
  stoneOnPerson: {
    takes: [
      new URL('./recordings/stone-on-person-1.wav', import.meta.url).href,
      new URL('./recordings/stone-on-person-2.wav', import.meta.url).href,
      new URL('./recordings/stone-on-person-3.wav', import.meta.url).href,
    ],
    loudness: 1.0,
  },
  // a shovel poked into the ground, slowed down
  stoneOnGround: {
    takes: [
      new URL('./recordings/stone-on-ground-1.wav', import.meta.url).href,
      new URL('./recordings/stone-on-ground-2.wav', import.meta.url).href,
      new URL('./recordings/stone-on-ground-3.wav', import.meta.url).href,
    ],
    loudness: 1.0,
  },
  // the wood of a large tree straining
  creak: {
    takes: [
      new URL('./recordings/creak-1.wav', import.meta.url).href,
      new URL('./recordings/creak-2.wav', import.meta.url).href,
      new URL('./recordings/creak-3.wav', import.meta.url).href,
    ],
    loudness: 1.3,
  },
  // a crow far away, cawing two or three times
  crow: {
    takes: [
      new URL('./recordings/crow-1.wav', import.meta.url).href,
      new URL('./recordings/crow-2.wav', import.meta.url).href,
      new URL('./recordings/crow-3.wav', import.meta.url).href,
    ],
    loudness: 1.2,
  },
  // on the screens, where everything is kept quiet: a cup set down on a table
  menuMove: {
    takes: [
      new URL('./recordings/menu-move-1.wav', import.meta.url).href,
      new URL('./recordings/menu-move-2.wav', import.meta.url).href,
      new URL('./recordings/menu-move-3.wav', import.meta.url).href,
    ],
    loudness: 0.4,
  },
  // something small put down on a wooden table
  menuPress: {
    takes: [
      new URL('./recordings/menu-press-1.wav', import.meta.url).href,
      new URL('./recordings/menu-press-2.wav', import.meta.url).href,
    ],
    loudness: 0.45,
  },
  // a sand bag dropped on a wooden floor
  menuBack: {
    takes: [new URL('./recordings/menu-back-1.wav', import.meta.url).href],
    loudness: 0.45,
  },
  // a match struck and lit
  menuBuy: {
    takes: [
      new URL('./recordings/menu-buy-1.wav', import.meta.url).href,
      new URL('./recordings/menu-buy-2.wav', import.meta.url).href,
    ],
    loudness: 0.65,
  },
  // a flat, dull knock on wood
  menuRefused: {
    takes: [
      new URL('./recordings/menu-refused-1.wav', import.meta.url).href,
      new URL('./recordings/menu-refused-2.wav', import.meta.url).href,
    ],
    loudness: 0.6,
  },
};

/** The recordings played over and over: their end is blended into their start. */
const LOOPS: Record<'rain' | 'cartFire' | 'torch' | 'wheels' | ShadeKind, string> = {
  rain: new URL('./recordings/rain-loop.wav', import.meta.url).href, // rain on a hard surface, each drop apart from the others
  cartFire: new URL('./recordings/cart-fire-loop.wav', import.meta.url).href, // a fire burning, close up
  torch: new URL('./recordings/torch-loop.wav', import.meta.url).href, // a steady flame that crackles
  wheels: new URL('./recordings/wheels-loop.wav', import.meta.url).href, // a creaking wooden wagon
  prowler: new URL('./recordings/prowler-loop.wav', import.meta.url).href, // something dragged and sliding
  thief: new URL('./recordings/thief-loop.wav', import.meta.url).href, // quick movement in dry leaves
  brute: new URL('./recordings/brute-loop.wav', import.meta.url).href, // a great weight dragged on the ground, much slowed down
  lurker: new URL('./recordings/lurker-loop.wav', import.meta.url).href, // an eerie wind
  hurler: new URL('./recordings/hurler-loop.wav', import.meta.url).href, // a giant tree groaning
};

/** Each continuous sound, built once and left running; what comes out of it is turned up and down, and placed, by what the Score says. */
const CONTINUOUS: Record<ContinuousSound, (kit: Kit) => Voice> = {
  // air through a gap that opens and closes slowly, wide and high by Day, low and dark at Night, with a hum that grows in the dark
  wind: ({ ctx, air }) => {
    const source = loop(ctx, air), dull = ctx.createBiquadFilter(), gap = ctx.createBiquadFilter(), hollow = ctx.createBiquadFilter();
    const rush = ctx.createGain(), hum = ctx.createGain(), gusts = ctx.createGain(), gustDepth = ctx.createGain(), out = ctx.createGain();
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
    out.gain.value = 0.4; // always underneath: the author wanted it 8 dB quieter than it was first made
    gusts.connect(out);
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
    return { out, shape };
  },
  // the same recording for each ear, half of it apart, so that it is all around
  rain: ({ ctx, replay }) => {
    const ears = ctx.createChannelMerger(2), out = ctx.createGain();
    out.gain.value = 0.21; // about as loud as the wind: the author wanted it 6 dB quieter than it was first made
    [0, 0.5].forEach((from, ear) => replay(LOOPS.rain, 1, from).connect(ears, 0, ear));
    ears.connect(out);
    return { out };
  },
  // a hearth close by, crackling: deeper with more Load, and duller the farther it is
  cartFire: (kit) => fire(kit, LOOPS.cartFire, ({ body, near }) => ({ loud: 0.23, deep: 0.9 * body, dullAbove: 500 * 16 ** near })),
  // a steady flame, always the same but for its high part: the less Fire is left, the more of it is taken away. What it is like below its warning is told by torchLow
  torch: (kit) => {
    const { ctx } = kit, into = ctx.createGain(), dull = [ctx.createBiquadFilter(), ctx.createBiquadFilter()]; // two, one after the other, to be clearly heard
    for (const filter of dull) { filter.type = 'lowpass'; filter.Q.value = 0; }
    kit.replay(LOOPS.torch).connect(into).connect(dull[0]).connect(dull[1]);
    const shape: Voice['shape'] = ({ body }, set) => {
      for (const filter of dull) set(filter.frequency, 400 * 25 ** body); // as the ear hears pitch: from 400 Hz to all there is
      set(into.gain, 0.73 + 0.45 * (1 - body)); // what is left has to be heard
    };
    shape(SILENT, (setting, value) => { setting.value = value; });
    return { out: dull[1], shape };
  },
  // a flame drawn up by a draught: it flutters fast, and rises as the Torch fills
  refill: ({ ctx, hiss }) => {
    const draught = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), lowLoud = ctx.createGain(), flutter = ctx.createGain(), depth = ctx.createGain(), out = ctx.createGain(), source = loop(ctx, hiss, 1, 2);
    draught.type = 'bandpass';
    draught.Q.value = 1.6;
    low.type = 'lowpass';
    lowLoud.gain.value = 1.2;
    flutter.gain.value = 0.65;
    depth.gain.value = 0.5;
    out.gain.value = 1.3;
    source.connect(draught).connect(flutter);
    source.connect(low).connect(lowLoud).connect(flutter);
    loop(ctx, wander(ctx, 7, 9, 17)).connect(depth).connect(flutter.gain);
    flutter.connect(out);
    const shape: Voice['shape'] = ({ body }, set) => {
      set(draught.frequency, 320 * 5 ** body); // as the ear hears pitch
      set(low.frequency, 160 * 2 ** body);
    };
    shape(SILENT, (setting, value) => { setting.value = value; });
    return { out, shape };
  },
  // a creaking wooden wagon, played over and over: as fast as the Cart goes, and duller under a full Load
  wheels: ({ ctx, replay }) => {
    const wagon = replay(LOOPS.wheels), dull = ctx.createBiquadFilter(), out = ctx.createGain();
    dull.type = 'lowpass';
    out.gain.value = 0.55;
    wagon.connect(dull).connect(out);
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
  hurlerLeft: (kit) => shades(kit, 'hurler', 0),
  hurlerRight: (kit) => shades(kit, 'hurler', 0.5),
};

/** The Shades of one kind on one side. The first moves alone; as there are more, a second and a third join in, each at a pace of its own, so that many sound like many.
 * `from` is where in its recording it starts, as a share of it: the two sides must not move together. */
function shades({ ctx, replay }: Kit, kind: ShadeKind, from: number): Voice {
  const all = ctx.createGain(), far = ctx.createBiquadFilter();
  all.gain.value = 1.4;
  far.type = 'lowpass';
  replay(LOOPS[kind], 1, from).connect(all).connect(far);
  const others = [0.87, 1.16].map((pace, i) => {
    const joins = ctx.createGain();
    replay(LOOPS[kind], pace, (from + (i + 1) * 0.29) % 1).connect(joins).connect(all);
    return joins;
  });
  const shape: Voice['shape'] = ({ body, near }, set) => {
    set(far.frequency, 280 * 22 ** near); // the air takes the high ones first
    others.forEach((joins, i) => set(joins.gain, 0.6 * clamp(body * 2 - i, 0, 1)));
  };
  shape(SILENT, (setting, value) => { setting.value = value; });
  return { out: far, shape };
}

/** A fire recorded with its crackles, played over and over. A broken one goes out for a moment and catches again, as slowly as it burns. */
function fire(kit: Kit, recording: string, shapeOf: (tone: Tone) => { loud: number; deep: number; dullAbove: number }): Voice {
  const { ctx } = kit, flames = ctx.createGain(), dull = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), roar = ctx.createGain(), gasps = ctx.createGain(), gaspDepth = ctx.createGain();
  dull.type = low.type = 'lowpass';
  low.frequency.value = 260;
  kit.replay(recording).connect(flames).connect(dull).connect(gasps);
  flames.connect(low).connect(roar).connect(gasps);
  // what is broken away from a steady fire is given back only in gasps
  const gasping = loop(ctx, wander(ctx, 9, 0.8, 4, (height) => clamp((height + 0.1) * 5, 0, 1)));
  gasping.connect(gaspDepth).connect(gasps.gain);
  const shape: Voice['shape'] = (tone, set) => {
    const { loud, deep, dullAbove } = shapeOf(tone);
    set(gasping.playbackRate, tone.pace);
    set(flames.gain, loud);
    set(roar.gain, deep);
    set(dull.frequency, dullAbove);
    set(gasps.gain, 1 - tone.broken);
    set(gaspDepth.gain, tone.broken);
  };
  shape(SILENT, (setting, value) => { setting.value = value; });
  return { out: gasps, shape };
}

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

const PLAYED: Record<SongName, new (ctx: BaseAudioContext, matter: Matter, into: AudioNode, chance: () => number) => Playing> = { pulse: Pulse, embers: Embers, beacon: Beacon };
const matters = new Map<string, Promise<Matter>>(); // what each Song is made of, by its name and the samples per second: computed once

/** Computed away from the game, which goes on meanwhile. */
function matterOf(song: SongName, rate: number): Promise<Matter> {
  const key = `${song} ${rate}`;
  let matter = matters.get(key);
  if (!matter) {
    matter = new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./matter-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Matter>) => { worker.terminate(); resolve(data); };
      worker.onerror = (error) => { worker.terminate(); reject(new Error(`No Music: ${error.message}`)); };
      worker.postMessage({ song, rate });
    });
    matters.set(key, matter);
  }
  return matter;
}

/** Makes what the Score describes on a Web Audio context: the speakers, or one that only computes, for measuring. */
export class Instruments {
  /** When every recording that can be had is ready to be played. Until then, what is not ready is not heard. */
  readonly ready: Promise<void>;
  private readonly ctx: BaseAudioContext;
  private readonly channels: Record<Channel, GainNode>; // the sounds and the Music, each at the volume the player gave it
  private readonly going = {} as Record<ContinuousSound, { fader: GainNode; place?: StereoPannerNode; shape: Voice['shape']; told: Tone }>; // the continuous sounds, and what each was last told
  private readonly takes = {} as Record<ShortSound, AudioBuffer[]>; // the recordings that are ready
  private readonly played = {} as Record<ShortSound, number>; // how many times each short sound was played
  private readonly sounding = new Map<Cue, { source: AudioBufferSourceNode; loud: GainNode }>(); // the short sounds still being heard
  private readonly chance: () => number;
  private song: { name: SongName; plays: Playing | null; ready: Promise<void> } | null = null; // the one last asked for; it plays nothing until it is ready, or for ever if it cannot be made
  private readonly parts = {} as Record<Part, { all: GainNode; told: number }>; // everything of one rank passes through here, and so does the Music, to be turned down together

  /** `chance` gives the Music its variations. */
  constructor(ctx: BaseAudioContext, chance: () => number = Math.random) {
    this.ctx = ctx;
    this.chance = chance;
    const out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(ceiling(ctx, ctx.destination)); // many Moves at once are held back, not cut off
    this.channels = { sounds: ctx.createGain(), music: ctx.createGain() };
    for (const channel of CHANNELS) this.channels[channel].connect(out);
    for (const part of PARTS) {
      const all = ctx.createGain();
      all.gain.value = 1;
      all.connect(part === 'music' ? this.channels.music : this.channels.sounds);
      this.parts[part] = { all, told: 1 };
    }
    const loops: Promise<void>[] = [];
    const replay: Kit['replay'] = (address, pace = 1, from = 0) => {
      const source = ctx.createBufferSource();
      source.loop = true;
      source.playbackRate.value = pace;
      loops.push(this.read(address).then((recording) => { source.buffer = recording; source.start(0, recording.duration * from); }, () => { /* done without */ }));
      return source;
    };
    const kit: Kit = { ctx, air: noiseOf(ctx, 2, 5), hiss: noiseOf(ctx, 1, 7), replay };
    for (const name of CONTINUOUS_SOUNDS) {
      const fader = ctx.createGain(), place = ctx.createStereoPanner?.(), { out, shape } = CONTINUOUS[name](kit); // where it cannot be placed, everything comes from the middle
      fader.gain.value = 0;
      out.connect(fader);
      (place ? fader.connect(place) : fader).connect(this.parts[rankOf(name)].all);
      this.going[name] = { fader, place, shape, told: SILENT };
    }
    this.ready = Promise.all([...loops, ...SHORT_SOUNDS.map(async (name) => {
      this.takes[name] = [];
      this.played[name] = 0;
      const found = await Promise.allSettled(SHORT[name].takes.map((address) => this.read(address)));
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
    for (const part of PARTS) {
      const going = this.parts[part], share = heard.shares[part];
      if (share === going.told || (share !== 1 && Math.abs(share - going.told) < 0.004)) continue;
      going.all.gain.setTargetAtTime(share, now, share < going.told ? DUCK.down : DUCK.up);
      going.told = share;
    }
    for (const cue of heard.dropped) this.stop(cue, now);
    for (const cue of heard.cues) this.start(cue, now);
    if (heard.music.song) void this.prepare(heard.music.song);
    this.song?.plays?.play(heard.music);
  }

  /** Has a Song take the place of the one before, which fades meanwhile. It is ready once it can be played: the other sounds do not wait for it. */
  prepare(name: SongName): Promise<void> {
    if (this.song?.name === name) return this.song.ready;
    this.song?.plays?.end();
    const { ctx } = this, song: NonNullable<typeof this.song> = { name, plays: null, ready: Promise.resolve() };
    this.song = song;
    if (typeof Worker !== 'undefined') song.ready = matterOf(name, ctx.sampleRate).then((matter) => {
      if (this.song === song) song.plays = new PLAYED[name](ctx, matter, this.parts.music.all, this.chance); // unless another was asked for meanwhile
    }).catch((error: unknown) => console.warn(error)); // the other sounds go on without it
    return song.ready;
  }

  /** Sets how loud each channel is, from 0 to 1. */
  mix(volumes: Record<Channel, number>): void {
    for (const channel of CHANNELS) this.channels[channel].gain.setTargetAtTime(volumes[channel] ** 2, this.ctx.currentTime, TURN); // squared: as the ear hears it
  }

  /** Ends the short sounds still being heard. */
  cut(): void {
    const now = this.ctx.currentTime;
    for (const cue of this.sounding.keys()) this.stop(cue, now);
  }

  private stop(cue: Cue, at: number): void {
    const going = this.sounding.get(cue);
    if (!going) return; // it had ended, or was never ready to be played
    going.loud.gain.setTargetAtTime(0, at, CUT);
    going.source.stop(at + CUT * 8);
    this.sounding.delete(cue);
  }

  private async read(address: string): Promise<AudioBuffer> {
    return this.ctx.decodeAudioData((await download(address)).slice(0)); // a copy: decoding empties what it is given
  }

  private start(cue: Cue, at: number): void {
    const { ctx } = this, takes = this.takes[cue.sound], out = this.parts[rankOf(cue.sound)].all;
    if (!takes.length) return;
    const source = ctx.createBufferSource(), loud = ctx.createGain();
    source.buffer = takes[this.played[cue.sound]++ % takes.length]; // not the same take twice in a row, where there is more than one
    source.playbackRate.value = cue.pitch;
    loud.gain.value = cue.loudness * SHORT[cue.sound].loudness;
    source.connect(loud);
    if (ctx.createStereoPanner) { // where it is missing, everything comes from the middle
      const side = ctx.createStereoPanner();
      side.pan.value = cue.side;
      loud.connect(side).connect(out);
    } else loud.connect(out);
    this.sounding.set(cue, { source, loud });
    source.onended = () => this.sounding.delete(cue);
    source.start(at);
  }
}

/** The game's way to the speakers. Silent until `start` is called from a press, as browsers require, and for ever where the browser gives no sound. */
export class Speakers {
  private ctx: AudioContext | null = null;
  private instruments: Instruments | null = null;
  private broken = false;
  private volumes: Record<Channel, number> = { sounds: 1, music: 1 };
  private wanted = true;

  /** The recordings are downloaded at once, to be ready by the first press. */
  constructor() {
    for (const address of [...Object.values(LOOPS), ...Object.values(SHORT).flatMap(({ takes }) => takes)]) download(address).catch(() => { /* asked for again at the first press */ });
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
        this.instruments.mix(this.volumes);
      }
      this.claim();
      if (this.ctx.state !== 'running') void this.ctx.resume()?.catch(() => { /* the next press tries again */ });
    } catch (error) { this.giveUp(error); }
  }

  /** Whether the player wants to hear anything at all. */
  want(wanted: boolean): void {
    this.wanted = wanted;
    if (this.ctx) this.claim();
  }

  /** An iPhone in silent mode silences a page, unless it says that it is there to be heard. That stops what other apps play, so it is said only while there is something to hear. */
  private claim(): void {
    const session = (globalThis.navigator as { audioSession?: { type: string } } | undefined)?.audioSession, type = this.wanted ? 'playback' : 'auto';
    if (session && session.type !== type) session.type = type;
  }

  /** For a hidden page: nothing goes on behind the player's back, until `wake`. */
  rest(): void { void this.ctx?.suspend().catch(() => { /* it is silent anyway */ }); }

  /** Goes on after `rest`, if sound had started at all. */
  wake(): void { if (this.ctx) this.start(); }

  get running(): boolean { return !this.broken && this.ctx?.state === 'running'; }

  /** Sets how loud the sounds and the Music are, from 0 to 1. It holds for when sound starts, too. */
  mix(volumes: Record<Channel, number>): void {
    this.volumes = volumes;
    if (this.broken) return;
    try { this.instruments?.mix(volumes); } catch (error) { this.giveUp(error); }
  }

  /** Nothing is kept for later: what cannot be heard now is never heard. */
  play(heard: Heard): void {
    if (!this.running) return;
    try { this.instruments!.play(heard); } catch (error) { this.giveUp(error); }
  }

  /** For when the Journey stops being heard: a short sound of its own would otherwise go on to its end. */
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
const differ = (a: Tone, b: Tone): boolean => (a.level === 0) !== (b.level === 0) || (['level', 'side', 'body', 'broken', 'pace', 'near'] as const).some((part) => Math.abs(a[part] - b[part]) > 0.004);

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

/** Moves a setting slowly up and down around its value, for ever. */
function sway(ctx: BaseAudioContext, setting: AudioParam, timesPerSecond: number, by: number): void {
  const wave = ctx.createOscillator(), depth = ctx.createGain();
  wave.frequency.value = timesPerSecond;
  depth.gain.value = by;
  wave.connect(depth).connect(setting);
  wave.start();
}

export const UNBENT = 0.92; // how loud the sounds together can be and still come out exactly as they are
const REACH = 4; // how loud the sounds together can be before they are simply cut

/** Where to send what must never go above 1 on the way to `out`: nothing changes up to UNBENT, then it is bent. */
function ceiling(ctx: BaseAudioContext, out: AudioNode): AudioNode {
  const into = ctx.createGain(), shaper = ctx.createWaveShaper(), curve = new Float32Array(4097); // odd, so that silence stays silence
  for (let i = 0; i < curve.length; i++) {
    const loudness = (i / (curve.length - 1) * 2 - 1) * REACH, over = Math.abs(loudness) - UNBENT, room = 1 - UNBENT;
    curve[i] = over <= 0 ? loudness : Math.sign(loudness) * (UNBENT + room * Math.tanh(over / room));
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
