import { CFG } from './config.ts';
import { rainOnLoad } from './fire.ts';
import { randomFrom } from './math.ts';
import { isSheltered } from './road.ts';
import type { Journey } from './types.ts';
import type { Village } from './villages.ts';

// When it rains and what the Rain takes from the Load. What it takes from the Torch is in bearer.ts.

const OWN_CHANCE = 0x5ca1ab1e; // keeps the draws of the Rain apart from those that decide what lies along the Road

/** When each Rain of a Journey starts to fall, in seconds from its start. It depends only on the Village and on the seed. */
export function rainsOf(village: Village, seed: number): number[] {
  if (!village.rains) return [];
  const { MOST, LASTS, WARNING, FIRST_WARNING, SPREAD } = CFG.RAIN, random = randomFrom(seed ^ OWN_CHANCE);
  const count = Math.floor(random() * (MOST + 1)), each = WARNING + LASTS;
  // The time left over is shared out by chance before, between and after the Rains, so that they never overlap.
  const free = SPREAD - FIRST_WARNING - count * each;
  return Array.from({ length: count }, () => random() * free).sort((a, b) => a - b).map((wait, i) => FIRST_WARNING + wait + i * each + WARNING);
}

export const isRaining = (j: Journey): boolean => j.rains.some((from) => j.time >= from && j.time < from + CFG.RAIN.LASTS);

/** Whether the Rain falls on what is at x: under a Shelter it does not. The Cart and the Bearer are judged apart. */
export const rainsOn = (j: Journey, x: number): boolean => isRaining(j) && !isSheltered(j.road, x);

export const SIGN = 3; // seconds the sign of a coming Rain stays on the screen; no rule depends on it

/** Seconds until the Rain that is falling, or whose warning has begun, is over; 0 when there is none. */
export const rainLeft = (j: Journey): number =>
  Math.max(0, ...j.rains.map((from) => (j.time >= from - CFG.RAIN.WARNING ? from + CFG.RAIN.LASTS - j.time : 0)));

/** Whether the warning of a Rain has just begun. */
export const justWarned = (j: Journey): boolean =>
  j.rains.some((from) => { const since = j.time - (from - CFG.RAIN.WARNING); return since >= 0 && since < SIGN; });

export function updateRain(j: Journey, dt: number): void {
  if (rainsOn(j, j.cart.x)) rainOnLoad(j, (CFG.RAIN.LOAD / CFG.RAIN.LASTS) * dt);
}
