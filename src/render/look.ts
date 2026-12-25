import { CFG } from '../sim/config.ts';
import { clamp, lerp } from '../sim/math.ts';
import type { Journey } from '../sim/types.ts';

/** Colours of the sky and of the air at one moment. */
export interface Look { top: number[]; low: number[]; ambient: number[]; fog: number[]; stars: number[] }

const DAY: Look = { top: [0.24, 0.3, 0.37], low: [0.52, 0.53, 0.5], ambient: [0.78, 0.79, 0.78], fog: [0.42, 0.44, 0.44], stars: [0] };
const DUSK: Look = { top: [0.07, 0.065, 0.17], low: [0.6, 0.25, 0.15], ambient: [0.33, 0.27, 0.37], fog: [0.21, 0.13, 0.15], stars: [0.3] };
const NIGHT: Look = { top: [0.012, 0.017, 0.045], low: [0.05, 0.075, 0.15], ambient: [0.085, 0.105, 0.19], fog: [0.045, 0.06, 0.105], stars: [1] };

const mix = (a: Look, b: Look, t: number): Look => {
  const m = (k: keyof Look): number[] => a[k].map((v, i) => lerp(v, b[k][i], t));
  return { top: m('top'), low: m('low'), ambient: m('ambient'), fog: m('fog'), stars: m('stars') };
};
const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

export function lookOf(j: Journey): Look {
  if (j.phase === 'day') {
    const left = CFG.DAY - j.clock;
    if (left < 9) return mix(DUSK, NIGHT, ramp(left, 9, 0) * 0.75);
    if (left < 26) return mix(DAY, DUSK, ramp(left, 26, 9));
    return mix(DUSK, DAY, ramp(j.clock, 0, 9));
  }
  const left = CFG.NIGHT - j.clock;
  if (left < 9) return mix(NIGHT, DUSK, ramp(left, 9, 0));
  return mix(DUSK, NIGHT, 0.75 + 0.25 * ramp(j.clock, 0, 4));
}
