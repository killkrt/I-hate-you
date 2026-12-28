import { clamp } from '../sim/math.ts';

// How sounds are computed sample by sample, for the matter of the Songs. No browser code.

export type Samples = Float32Array<ArrayBuffer>;
export const TAU = Math.PI * 2;

export function draw(rate: number, seconds: number, at: (t: number, i: number) => number): Samples {
  const samples = new Float32Array(Math.ceil(seconds * rate));
  for (let i = 0; i < samples.length; i++) samples[i] = at(i / rate, i);
  return samples;
}

/** Lets through only what is around a frequency, above it or below it. */
export function pass(rate: number, frequency: number, q: number, kind: 'around' | 'above' | 'below'): (sample: number) => number {
  const g = Math.tan(Math.PI * clamp(frequency / rate, 0, 0.45)), k = 1 / q, a = 1 / (1 + g * (g + k));
  let one = 0, two = 0;
  return (sample) => {
    const rest = sample - two, band = a * one + g * a * rest, low = two + g * band;
    one = 2 * band - one;
    two = 2 * low - two;
    return kind === 'around' ? band * k : kind === 'below' ? low : sample - k * band - low;
  };
}
