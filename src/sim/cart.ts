import { CFG } from './config.ts';
import { climbDrag } from './improvements.ts';
import { clamp } from './math.ts';
import { cartSpeedAt, prominenceAt } from './road.ts';
import type { Journey } from './types.ts';

export const isTravelling = (j: Journey): boolean => j.phase === 'day' && !j.cart.camped;

/** Distance from the Cart within which the Torch does not burn down. A Lamplighter's light spares it too: see `inLight`. */
export function lightRadius(j: Journey): number {
  const hill = clamp(prominenceAt(j.road, j.cart.x) * CFG.LIGHT_HILL, -25, 31);
  return CFG.LIGHT_BASE + Math.min(j.load, CFG.HEAVY_AT) * CFG.LIGHT_PER_FIRE + hill;
}

export const cartSpeed = (j: Journey): number =>
  cartSpeedAt(j.road, j.cart.x, j.load, climbDrag(j)) + (j.cart.stoke > 0 ? CFG.STOKE_BOOST : 0);

export interface Forecast {
  duskX: number | null; // where today's Night will catch the Cart; null if it arrives before
  nights: number; // Nights still to survive before the Village
}

/** What happens if the Load stays as it is and nothing else is decided. */
export function forecast(j: Journey): Forecast {
  let x = j.cart.x, clock = j.clock, stoke = j.cart.stoke, nights = 0;
  let duskX: number | null = null;
  if (!isTravelling(j)) {
    duskX = x;
    nights = 1;
    clock = 0;
  }
  for (let i = 0; i < 4000 && x < j.road.length; i++) {
    x += cartSpeedAt(j.road, x, j.load, climbDrag(j)) + (stoke > 0 ? CFG.STOKE_BOOST : 0);
    stoke--;
    clock++;
    if (clock >= CFG.DAY && x < j.road.length) {
      duskX ??= x;
      nights++;
      clock = 0;
    }
  }
  return { duskX, nights };
}
