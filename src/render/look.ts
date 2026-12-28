import { CFG } from '../sim/config.ts';
import { clamp, lerp, nextRandom } from '../sim/math.ts';
import { SIGN } from '../sim/rain.ts';
import type { Journey } from '../sim/types.ts';
import { placeOf } from './places.ts';

/** Colours of the sky and of the air at one moment, as amounts of light. */
export interface Look {
  top: number[]; low: number[]; ambient: number[]; fog: number[];
  sunlight: number[]; // what the sun throws on the land
  disc: number[]; // how much of the sun itself is seen
  day: number[]; // 1 while the sun rules the sky, 0 while the moon does
  clear: number[]; // 0 a closed sky, 1 almost no clouds
  mist: number[]; // how much the air hides what is far away
  moon: number[]; stars: number[];
}

/** The sky of this Day. It depends on the seed the Journey started from, not on `j.seed`, which moves on during a Day. */
const dayLook = (j: Journey, days: Look[]): Look => days[(Math.floor(nextRandom(j.startSeed)[1] * days.length) + j.day - 1) % days.length];

const mix = (a: Look, b: Look, t: number): Look =>
  Object.fromEntries((Object.keys(a) as (keyof Look)[]).map((k) => [k, a[k].map((v, i) => lerp(v, b[k][i], t))])) as unknown as Look;
const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

export function lookOf(j: Journey): Look {
  const sky = skyOf(j), closed = cloudsOf(j), look = closed ? mix(sky, underClouds(sky), closed) : sky;
  look.moon = [look.moon[0] * (1 - look.day[0]) ** 4]; // never together with the sun
  return look;
}

function skyOf(j: Journey): Look {
  const { days, dusk, night } = placeOf(j.village);
  if (j.phase === 'day') {
    const left = CFG.DAY - j.clock, day = dayLook(j, days);
    if (left < 9) return mix(dusk, night, ramp(left, 9, 0) * 0.75);
    if (left < 26) return mix(day, dusk, ramp(left, 26, 9));
    return j.day === 1 ? { ...day } : mix(dusk, day, ramp(j.clock, 0, 9));
  }
  const left = CFG.NIGHT - j.clock;
  if (left < 9) return mix(night, dusk, ramp(left, 9, 0));
  return mix(dusk, night, 0.75 + 0.25 * ramp(j.clock, 0, 4));
}

const CLOSES = 7, OPENS = 12; // seconds the sky takes to close when the warning begins, and to open again after a Rain

/** How far the sky has closed for a Rain, 0..1: soon after the warning begins, so that it is noticed, and open again a little after the end. */
const cloudsOf = (j: Journey): number =>
  Math.max(0, ...j.rains.map((from) => ramp(j.time, from - CFG.RAIN.WARNING, from - CFG.RAIN.WARNING + CLOSES) * ramp(j.time, from + CFG.RAIN.LASTS + OPENS, from + CFG.RAIN.LASTS)));

/** The same moment under the clouds of a Rain. A Day stays daylight, only without sun. */
function underClouds(sky: Look): Look {
  const times = (c: number[], by: number): number[] => c.map((v) => v * by);
  return {
    top: times(sky.top, 0.52), low: times(sky.low, 0.74), ambient: times(sky.ambient, 0.8), fog: times(sky.fog, 0.68),
    sunlight: times(sky.sunlight, 0.08), disc: [0], day: sky.day, clear: [0], mist: [Math.max(sky.mist[0], 0.9)], moon: times(sky.moon, 0.15), stars: [0],
  };
}

const FIRST_DROPS = 0.45; // how thick the drops of the warning get, against those of the Rain

/** How thick the drops fall, 0..1. None while the sign of the Rain is shown, a few through the rest of the warning, then all at once: that is when the Rain begins to take Fire. */
export const dropsOf = (j: Journey): number => Math.max(0, ...j.rains.map((from) => {
  const { WARNING, LASTS } = CFG.RAIN, since = j.time - from;
  if (since < 0) return FIRST_DROPS * ramp(since, SIGN - WARNING, SIGN - WARNING + 4); // enough of them early on: at Night they are all the warning there is
  return lerp(FIRST_DROPS, 1, ramp(since, 0, 1)) * ramp(since, LASTS + 2, LASTS);
}));

const RISES = 3, SETTLES = 0.45; // seconds the wind takes to rise in the warning, and what is left of it once the Rain falls

/** How hard the wind of a Rain blows, 0..1: hardest in the warning. It is only a picture: no rule knows of it. */
export const windOf = (j: Journey): number => Math.max(0, ...j.rains.map((from) => {
  const { WARNING, LASTS } = CFG.RAIN, since = j.time - from;
  return ramp(since, -WARNING, -WARNING + RISES) * lerp(1, SETTLES, ramp(since, 0, 4)) * ramp(since, LASTS + 6, LASTS);
}));

const SOAKS = 8, DRIES = 45; // seconds the Road takes to be wet through, and to dry after a Rain
const DAMP = 0.2; // how wet the first drops leave it

/** How wet the Road is, 0..1. It is only a picture: no rule knows of it. */
export const wetOf = (j: Journey): number => Math.max(0, ...j.rains.map((from) => {
  const { WARNING, LASTS } = CFG.RAIN, since = j.time - from;
  return since < 0 ? DAMP * ramp(since, SIGN - WARNING, 0) : lerp(DAMP, 1, ramp(since, 0, SOAKS)) * ramp(since, LASTS + DRIES, LASTS);
}));

/** Where the sun is, as shares of the view's width and of the sky's height: it rises on the right and sets on the left. */
export function sunAt(j: Journey): [x: number, y: number] {
  const way = j.phase === 'day' ? j.clock / CFG.DAY : j.clock < CFG.NIGHT / 2 ? 1 : 0;
  return [0.9 - 0.75 * way, 0.74 - 0.5 * Math.sin(Math.PI * (0.14 + 0.84 * way))];
}
