import { CFG } from '../sim/config.ts';
import { clamp, lerp } from '../sim/math.ts';
import type { Journey } from '../sim/types.ts';

/** Colours of the sky and of the air at one moment, as amounts of light. */
export interface Look { top: number[]; low: number[]; ambient: number[]; fog: number[]; moon: number[]; stars: number[] }

// Even by Day the land is dark: the sun never gets through, only a pale disc does.
const DAY: Look = { top: [0.019, 0.022, 0.025], low: [0.062, 0.068, 0.073], ambient: [0.52, 0.54, 0.56], fog: [0.04, 0.044, 0.048], moon: [0.8], stars: [0] };
const DUSK: Look = { top: [0.012, 0.013, 0.018], low: [0.085, 0.05, 0.038], ambient: [0.32, 0.29, 0.3], fog: [0.036, 0.029, 0.029], moon: [0.5], stars: [0.2] };
const NIGHT: Look = { top: [0.005, 0.0066, 0.01], low: [0.017, 0.022, 0.031], ambient: [0.175, 0.21, 0.27], fog: [0.0125, 0.0165, 0.0235], moon: [0.6], stars: [0.8] };

const mix = (a: Look, b: Look, t: number): Look => {
  const m = (k: keyof Look): number[] => a[k].map((v, i) => lerp(v, b[k][i], t));
  return { top: m('top'), low: m('low'), ambient: m('ambient'), fog: m('fog'), moon: m('moon'), stars: m('stars') };
};
const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

export function lookOf(j: Journey): Look {
  if (j.phase === 'day') {
    const left = CFG.DAY - j.clock;
    if (left < 9) return mix(DUSK, NIGHT, ramp(left, 9, 0) * 0.75);
    if (left < 26) return mix(DAY, DUSK, ramp(left, 26, 9));
    return j.day === 1 ? DAY : mix(DUSK, DAY, ramp(j.clock, 0, 9));
  }
  const left = CFG.NIGHT - j.clock;
  if (left < 9) return mix(NIGHT, DUSK, ramp(left, 9, 0));
  return mix(DUSK, NIGHT, 0.75 + 0.25 * ramp(j.clock, 0, 4));
}
