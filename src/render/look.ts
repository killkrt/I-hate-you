import { CFG } from '../sim/config.ts';
import { clamp, lerp, nextRandom } from '../sim/math.ts';
import type { Journey } from '../sim/types.ts';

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

const CLOSED: Look = {
  top: [0.125, 0.148, 0.172], low: [0.3, 0.325, 0.34], ambient: [1.7, 1.75, 1.78], fog: [0.215, 0.235, 0.25],
  sunlight: [0.35, 0.34, 0.32], disc: [0], day: [1], clear: [0], mist: [0.65], moon: [0], stars: [0],
};
const BROKEN: Look = {
  top: [0.085, 0.15, 0.25], low: [0.36, 0.42, 0.46], ambient: [1.55, 1.65, 1.78], fog: [0.25, 0.29, 0.32],
  sunlight: [2.9, 2.45, 1.8], disc: [0.8], day: [1], clear: [0.5], mist: [0.3], moon: [0], stars: [0],
};
const SUNNY: Look = {
  top: [0.06, 0.15, 0.33], low: [0.4, 0.5, 0.56], ambient: [1.45, 1.62, 1.85], fog: [0.27, 0.34, 0.39],
  sunlight: [5.2, 4.3, 2.9], disc: [1], day: [1], clear: [1], mist: [0.08], moon: [0], stars: [0],
};
const DUSK: Look = {
  top: [0.012, 0.013, 0.018], low: [0.085, 0.05, 0.038], ambient: [0.32, 0.29, 0.3], fog: [0.036, 0.029, 0.029],
  sunlight: [0.12, 0.05, 0.02], disc: [0], day: [0], clear: [0], mist: [1], moon: [0.5], stars: [0.2],
};
const NIGHT: Look = {
  top: [0.005, 0.0066, 0.01], low: [0.017, 0.022, 0.031], ambient: [0.175, 0.21, 0.27], fog: [0.0125, 0.0165, 0.0235],
  sunlight: [0, 0, 0], disc: [0], day: [0], clear: [0], mist: [1], moon: [0.6], stars: [0.8],
};

// Days follow each other in this order; where a Journey starts in it depends on its seed.
const DAYS = [SUNNY, BROKEN, SUNNY, CLOSED];
const dayLook = (j: Journey): Look => DAYS[(Math.floor(nextRandom(j.seed)[1] * DAYS.length) + j.day - 1) % DAYS.length];

const mix = (a: Look, b: Look, t: number): Look =>
  Object.fromEntries((Object.keys(a) as (keyof Look)[]).map((k) => [k, a[k].map((v, i) => lerp(v, b[k][i], t))])) as unknown as Look;
const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

export function lookOf(j: Journey): Look {
  const look = skyOf(j);
  look.moon = [look.moon[0] * (1 - look.day[0]) ** 4]; // never together with the sun
  return look;
}

function skyOf(j: Journey): Look {
  if (j.phase === 'day') {
    const left = CFG.DAY - j.clock, day = dayLook(j);
    if (left < 9) return mix(DUSK, NIGHT, ramp(left, 9, 0) * 0.75);
    if (left < 26) return mix(day, DUSK, ramp(left, 26, 9));
    return j.day === 1 ? { ...day } : mix(DUSK, day, ramp(j.clock, 0, 9));
  }
  const left = CFG.NIGHT - j.clock;
  if (left < 9) return mix(NIGHT, DUSK, ramp(left, 9, 0));
  return mix(DUSK, NIGHT, 0.75 + 0.25 * ramp(j.clock, 0, 4));
}

/** Where the sun is, as shares of the view's width and of the sky's height: it rises on the right and sets on the left. */
export function sunAt(j: Journey): [x: number, y: number] {
  const way = j.phase === 'day' ? j.clock / CFG.DAY : j.clock < CFG.NIGHT / 2 ? 1 : 0;
  return [0.9 - 0.75 * way, 0.74 - 0.5 * Math.sin(Math.PI * (0.14 + 0.84 * way))];
}
