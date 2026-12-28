import type { Chronicle, Journey } from './types.ts';

// What a Journey remembers of itself, to be told when it ends. No rule reads it.

export const EVERY = 2; // seconds between one note of the Load and the next

export const newChronicle = (load: number): Chronicle => ({
  load: [load], falls: [], followersLost: [], shades: { prowler: 0, thief: 0, brute: 0, lurker: 0, hurler: 0 },
});

/** Called once at the end of every step. */
export function keepChronicle(j: Journey): void {
  const c = j.chronicle;
  if (j.time >= c.load.length * EVERY) c.load.push(Math.round(j.load * 10) / 10); // rounded, because it is saved at every dawn
  for (const e of j.events) {
    if (e.type === 'fall') c.falls.push(j.time);
    if (e.type === 'followerDies') c.followersLost.push(j.time);
    if (e.type === 'shadeDies') c.shades[e.kind]++;
  }
}
