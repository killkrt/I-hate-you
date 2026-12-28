import { CFG } from './config.ts';
import { rainOnLoad } from './fire.ts';
import { randomFrom } from './math.ts';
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

/** Whether the warning of a Rain began less than this many seconds ago. */
export const justWarned = (j: Journey, seconds: number): boolean =>
  j.rains.some((from) => { const since = j.time - (from - CFG.RAIN.WARNING); return since >= 0 && since < seconds; });

export function updateRain(j: Journey, dt: number): void {
  if (isRaining(j)) rainOnLoad(j, (CFG.RAIN.LOAD / CFG.RAIN.LASTS) * dt);
}
