import { lightRadius } from './cart.ts';
import { CFG } from './config.ts';
import type { Journey } from './types.ts';

// Where it is light. The light of the Cart and that of the Lamplighters both
// spare the Torch; only that of the Lamplighters slows the Shades and makes blows hurt them more.

/** Whether a Lamplighter's light reaches x. One is as good as many. It is lit at Night only. */
export const inLamplight = (j: Journey, x: number): boolean =>
  j.phase === 'night' && j.followers.some((f) => f.kind === 'lamplighter' && f.hp > 0 && Math.abs(f.x - x) < CFG.LAMPLIGHT.reach);

/** Whether the Torch is spared at x. */
export const inLight = (j: Journey, x: number): boolean => Math.abs(x - j.cart.x) <= lightRadius(j) || inLamplight(j, x);
