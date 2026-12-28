import { randomFrom } from '../sim/math.ts';
import { makePulse } from './pulse-matter.ts';
import { draw, pass, TAU, type Samples } from './samples.ts';

// What the Songs are made of, computed sample by sample once, before each starts: a set of drums, a room
// and one or two long textures for each. Far richer than what could be built live for every blow, and
// lighter to play. No browser code: it runs in matter-worker.ts, so that the game never waits for it.
// Every number below is tuning, judged by ear.

type Maker = (rate: number, chance: () => number, take: number) => Samples;

/** Every Song there is. Which Village has which is in places.ts. */
export const SONGS = ['pulse', 'embers', 'beacon'] as const;
export type SongName = (typeof SONGS)[number];
type Newer = Exclude<SongName, 'pulse'>; // the first Song has its matter in a file of its own, pulse-matter.ts

interface Kit { whole: Record<string, Samples[]>; broken: Record<string, Samples[]> } // a few takes of each blow, and the same from a machine that is failing
export interface Matter extends Kit {
  hall: Samples[]; // this and the textures are in two channels
  textures: Record<string, Samples[]>; // each can be looped
}

const TAKES = 4;
export const BREATH = 1; // seconds; loudest at its very end

// ---------------------------------------------------------------- building blocks

const noiseOf = (chance: () => number) => (): number => chance() * 2 - 1;

/** A tone that falls from high to low, as a skin that was hit. */
function falling(rate: number, low: number, falls: readonly (readonly [by: number, dies: number])[]): (t: number) => number {
  let phase = 0;
  return (t) => {
    phase += TAU * falls.reduce((sum, [by, dies]) => sum + by * Math.exp(-t / dies), low) / rate;
    return phase;
  };
}

/** Something solid that rings for a moment at frequencies of its own. */
function ringing(rate: number, seconds: number, chance: () => number, modes: readonly (readonly [hertz: number, dies: number, loud: number])[], hit: { around: number; dies: number; loud: number }, drive = 1.4): Samples {
  const vary = 0.94 + 0.12 * chance(), noise = noiseOf(chance), touch = pass(rate, hit.around, 0.7, 'around'), all = modes.map(([hertz, dies, loud]) => ({ turn: TAU * hertz * vary * (1 + 0.02 * chance()), dies, loud }));
  return draw(rate, seconds, (t) => {
    let sum = touch(noise()) * hit.loud * Math.exp(-t / hit.dies);
    for (const { turn, dies, loud } of all) sum += Math.sin(turn * t) * loud * Math.exp(-t / dies);
    return Math.tanh(sum * drive);
  });
}

/** Tiny pieces: a few impulses at random moments, each a burst of noise that dies at once. */
function grit(rate: number, chance: () => number, perSecond: number, dies: number): () => number {
  const noise = noiseOf(chance);
  let loud = 0;
  return () => {
    if (chance() < perSecond / rate) loud = 0.35 + 0.65 * chance();
    loud *= Math.exp(-1 / (dies * rate));
    return noise() * loud;
  };
}

/** Air that swells and falls. */
const puff = (hertz: number, q: number, rises: number, dies: number, seconds: number): Maker => (rate, chance, take) => {
  const air = pass(rate, hertz * (0.93 + 0.14 * chance()), q, 'around'), noise = noiseOf(chance), peak = rises * (1 + 0.15 * take);
  return draw(rate, seconds, (t) => air(noise()) * (t < peak ? (t / peak) ** 2 : Math.exp(-(t - peak) / dies)));
};

const breath: Maker = (rate, chance) => {
  const low = pass(rate, 420, 0.7, 'around'), high = pass(rate, 1900, 0.7, 'around'), noise = noiseOf(chance);
  return draw(rate, BREATH, (t) => { const n = noise(), rise = t / BREATH; return (low(n) * (1 - rise) + high(n) * rise) * rise ** 3 * Math.min(1, (BREATH - t) / 0.006); });
};

const boom = (low: number, dies: number, rumbles: number): Maker => (rate, chance) => {
  const rumble = pass(rate, rumbles, 0.6, 'around'), noise = noiseOf(chance), phase = falling(rate, low, [[low * 0.8, 0.09]]);
  return draw(rate, dies * 5, (t) => Math.tanh(Math.sin(phase(t)) * 1.4) * Math.exp(-t / dies) + rumble(noise()) * 0.9 * Math.exp(-t / (dies * 0.7)));
};

// ---------------------------------------------------------------- the drums of each place

/** Embers: skins, wood and a fire that crackles. */
const EMBERS: Record<string, Maker> = {
  heart: (rate, chance) => { // a heart more than a drum: no click at all
    const phase = falling(rate, 41, [[46, 0.042]]), dull = pass(rate, 190, 0.7, 'around'), noise = noiseOf(chance);
    return draw(rate, 0.6, (t) => Math.tanh(Math.sin(phase(t)) * 1.6) * Math.min(1, t / 0.004) * Math.exp(-t / 0.13) + dull(noise()) * 0.8 * Math.exp(-t / 0.02));
  },
  skin: (rate, chance) => {
    const vary = 0.95 + 0.1 * chance(), phase = falling(rate, 84 * vary, [[34, 0.03]]), palm = pass(rate, 520, 0.7, 'around'), noise = noiseOf(chance);
    return draw(rate, 0.7, (t) => { const p = phase(t); return Math.tanh(1.3 * (Math.sin(p) * Math.exp(-t / 0.16) + 0.4 * Math.sin(p * 1.59) * Math.exp(-t / 0.07) + 0.22 * Math.sin(p * 2.14) * Math.exp(-t / 0.045) + palm(noise()) * 1.1 * Math.exp(-t / 0.012))); });
  },
  hands: (rate, chance) => {
    const wide = pass(rate, 1150, 0.55, 'around'), noise = noiseOf(chance), starts = [0, 0.011 + 0.004 * chance(), 0.024 + 0.006 * chance()];
    return draw(rate, 0.4, (t) => { let loud = 0; for (const start of starts) if (t >= start) loud += Math.exp(-(t - start) / 0.007); return Math.tanh(1.6 * wide(noise()) * (loud + 0.55 * Math.exp(-t / 0.07))); });
  },
  rim: (rate, chance) => ringing(rate, 0.25, chance, [[231, 0.045, 1], [518, 0.026, 0.55], [903, 0.012, 0.35]], { around: 1300, dies: 0.003, loud: 1 }),
  ember: (rate, chance) => { // one crack of burning wood, and what falls from it
    const near = pass(rate, 1000 * 2 ** (chance() * 1.2), 1, 'around'), bits = grit(rate, chance, 190, 0.0014), noise = noiseOf(chance);
    return draw(rate, 0.16, (t) => near(bits() + (t < 0.002 ? noise() * 1.4 : 0)) * Math.exp(-t / 0.045));
  },
  brush: puff(3100, 0.6, 0.035, 0.04, 0.3),
  far: boom(36, 0.5, 120), breath,
};

/** Beacon: stone and iron in thin air. */
const BEACON: Record<string, Maker> = {
  kick: (rate, chance) => {
    const phase = falling(rate, 47, [[130, 0.021], [420, 0.0035]]), click = pass(rate, 1900, 0.7, 'around'), noise = noiseOf(chance);
    return draw(rate, 0.45, (t) => Math.tanh(Math.sin(phase(t)) * 2.4) * Math.exp(-Math.max(0, t - 0.06) / 0.06) + click(noise()) * 0.5 * Math.exp(-t / 0.004));
  },
  iron: (rate, chance) => ringing(rate, 0.6, chance, [[196, 0.13, 0.8], [331, 0.1, 0.8], [487, 0.075, 0.6], [742, 0.05, 0.4], [1129, 0.026, 0.25]], { around: 1700, dies: 0.005, loud: 0.9 }, 1.7),
  stone: (rate, chance) => ringing(rate, 0.12, chance, [[640, 0.012, 0.9], [1010, 0.009, 0.7], [1630, 0.006, 0.5]], { around: 2300, dies: 0.004, loud: 1.2 }),
  tick: (rate, chance, take) => { const thin = pass(rate, 7200, 0.8, 'above'), noise = noiseOf(chance); return draw(rate, 0.09, (t) => thin(noise()) * Math.exp(-t / (0.009 + 0.003 * take))); },
  steam: (rate, chance) => { const air = pass(rate, 2700, 0.5, 'around'), thin = pass(rate, 5200, 0.8, 'above'), noise = noiseOf(chance); return draw(rate, 0.4, (t) => { const n = noise(); return (air(n) * 0.9 + thin(n) * 0.35) * Math.min(1, t / 0.002) * (0.75 * Math.exp(-t / 0.022) + 0.4 * Math.exp(-t / 0.09)); }); },
  slab: (rate, chance) => { const bits = grit(rate, chance, 420, 0.003), near = pass(rate, 480, 0.6, 'around'), base = boom(39, 0.4, 170)(rate, chance, 0); return base.map((sample, i) => sample + near(bits()) * 1.4 * Math.exp(-i / rate / 0.25)); },
  breath,
};

const KITS: Record<Newer, Record<string, Maker>> = { embers: EMBERS, beacon: BEACON };

function makeKit(name: Newer, rate: number): Kit {
  const kit: Kit = { whole: {}, broken: {} };
  Object.entries(KITS[name]).forEach(([blow, maker], b) => {
    kit.whole[blow] = Array.from({ length: TAKES }, (_, take) => finish(maker(rate, randomFrom(7000 + name.length * 900 + b * 50 + take), take), rate));
    kit.broken[blow] = kit.whole[blow].map((whole, take) => ruin(whole, rate, take));
  });
  return kit;
}

/** All equally loud, and faded at the end. */
function finish(samples: Samples, rate: number): Samples {
  const fade = Math.min(samples.length, Math.round(rate * 0.006));
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  return samples.map((sample, i) => sample * 0.95 / peak * Math.min(1, (samples.length - 1 - i) / fade));
}

/** The same blow from a machine that is failing. */
function ruin(whole: Samples, rate: number, take: number): Samples {
  const chance = randomFrom(900 + take), hold = Math.round(rate / [9000, 3800, 12000, 6000][take % 4]), gap = Math.round(rate * 0.017);
  let held = 0, open = true;
  return whole.map((_, i) => {
    if (i % gap === 0) open = i === 0 || chance() < 0.72;
    if (i % hold === 0) held = Math.round(whole[Math.floor(i * (1 - 0.16 * i / whole.length))] * 7) / 7;
    return open ? held * 0.85 : 0;
  });
}

// ---------------------------------------------------------------- rooms and textures, in two channels

/** How a place answers. `wait` is the moment of nothing before it does, in seconds; `dulls` how quickly its highs are lost, from 0 to 1; below `thin`, in Hz, it has nothing to muddy the rest with. */
interface Hall { lasts: number; wait: number; dulls: number; thin: number }
const HALLS: Record<Newer, Hall> = {
  embers: { lasts: 3.6, wait: 0.012, dulls: 0.75, thin: 170 }, // a hall of wood
  beacon: { lasts: 6, wait: 0.045, dulls: 0.25, thin: 260 }, // the far side of a valley
};

function makeHall(rate: number, { lasts, wait, dulls, thin }: Hall): Samples[] {
  const late = Math.round(wait * rate);
  return [21, 22].map((seed) => {
    const chance = randomFrom(seed), cut = pass(rate, thin, 0.8, 'above');
    let dull = 0;
    return draw(rate, lasts, (t, i) => {
      dull += ((chance() * 2 - 1) - dull) * (0.05 + (0.75 - 0.6 * dulls) * Math.exp(-t / (lasts * (0.4 - 0.3 * dulls))));
      return i < late ? 0 : cut(dull) * Math.exp(-6.2 * t / lasts) * Math.min(1, (i - late) / (0.03 * rate) + 0.1);
    });
  });
}

export const METAL = { note: 47, lasts: 8 };
/** A bar of iron that is bowed without end: its overtones are not those of a string, and each comes and goes by itself. It can be looped. */
function makeMetal(rate: number): Samples[] {
  const chance = randomFrom(31), length = METAL.lasts * rate, sides = [new Float32Array(length), new Float32Array(length)], root = 440 * 2 ** ((METAL.note - 69) / 12);
  for (const [ratio, loud] of [[1, 1], [2.003, 0.42], [2.756, 0.3], [3.01, 0.14], [4.07, 0.13], [5.404, 0.1], [6.79, 0.045]]) for (const cents of [-6, 1, 7]) {
    const turn = TAU * Math.round(root * ratio * 2 ** (cents / 1200) * METAL.lasts) / length, sway = TAU * (1 + Math.floor(chance() * 6)) / length, from = chance() * TAU, starts = chance() * TAU, side = 0.2 + 0.6 * chance();
    for (let i = 0; i < length; i++) {
      const sample = Math.sin(turn * i + starts) * (0.55 + 0.45 * Math.sin(sway * i + from)) * loud * 0.2;
      sides[0][i] += sample * Math.sqrt(1 - side);
      sides[1][i] += sample * Math.sqrt(side);
    }
  }
  return sides;
}

/** Plain noise, dull or bright, that can be looped: its end melts into its start. */
function makeNoise(rate: number, seconds: number, dull: number): Samples[] {
  return [41, 42].map((seed) => {
    const chance = randomFrom(seed), length = Math.round(seconds * rate), melt = Math.round(0.5 * rate);
    let slow = 0;
    const long = draw(rate, seconds + 0.5, () => (slow += ((chance() * 2 - 1) - slow) * dull) / Math.sqrt(dull) * 0.5);
    return long.slice(0, length).map((sample, i) => (i < melt ? sample * Math.sqrt(i / melt) + (long[length + i] ?? 0) * Math.sqrt(1 - i / melt) : sample));
  });
}

const TEXTURES: Record<Newer, Record<string, (rate: number) => Samples[]>> = {
  embers: { smoke: (rate) => makeNoise(rate, 7, 0.1) },
  beacon: { metal: makeMetal, wind: (rate) => makeNoise(rate, 9.1, 0.5) },
};

/** `rate` is in samples per second. Always the same samples for the same Song and rate. */
export function makeMatter(song: SongName, rate: number): Matter {
  if (song === 'pulse') return makePulse(rate);
  return { ...makeKit(song, rate), hall: makeHall(rate, HALLS[song]), textures: Object.fromEntries(Object.entries(TEXTURES[song]).map(([name, make]) => [name, make(rate)])) };
}
