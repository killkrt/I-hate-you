import { CFG } from '../sim/config.ts';
import { clamp, lerp, nextRandom } from '../sim/math.ts';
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
  const look = skyOf(j);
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

/** Where the sun is, as shares of the view's width and of the sky's height: it rises on the right and sets on the left. */
export function sunAt(j: Journey): [x: number, y: number] {
  const way = j.phase === 'day' ? j.clock / CFG.DAY : j.clock < CFG.NIGHT / 2 ? 1 : 0;
  return [0.9 - 0.75 * way, 0.74 - 0.5 * Math.sin(Math.PI * (0.14 + 0.84 * way))];
}
