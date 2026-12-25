import { CFG } from './config.ts';
import { clamp } from './math.ts';

/** The fixed shape of a Road: the same on every attempt, so that it can be learned. */
export interface Road {
  name: string;
  length: number; // where the Village begins
  points: ReadonlyArray<readonly [x: number, height: number]>;
}

export const FIRST_ROAD: Road = {
  name: 'The First Village',
  length: 2400,
  points: [
    [130, 0], [300, 14], [430, 6], [620, 34], [800, 4], [980, 30], [1130, 12], [1330, 42],
    [1540, 2], [1700, 26], [1830, 14], [2040, 40], [2230, 8], [2350, 3],
  ],
};

export function heightAt(road: Road, x: number): number {
  const P = road.points;
  if (x <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) {
    if (x > P[i][0]) continue;
    const [ax, ah] = P[i - 1], [bx, bh] = P[i];
    return ah + (bh - ah) * (0.5 - 0.5 * Math.cos((Math.PI * (x - ax)) / (bx - ax)));
  }
  return P[P.length - 1][1];
}

/** Positive when the Road rises to the right. */
export const slopeAt = (road: Road, x: number): number => (heightAt(road, x + 3) - heightAt(road, x - 3)) / 6;

/** How far x stands above (High ground, positive) or below (Hollow, negative) its surroundings. */
export const prominenceAt = (road: Road, x: number): number =>
  heightAt(road, x) - (heightAt(road, x - CFG.HILL_SPAN) + heightAt(road, x + CFG.HILL_SPAN)) / 2;

export type Ground = 'high' | 'level' | 'hollow';
export function groundAt(road: Road, x: number): Ground {
  const p = prominenceAt(road, x);
  return p > 8 ? 'high' : p < -8 ? 'hollow' : 'level';
}

export function cartSpeedAt(road: Road, x: number, load: number): number {
  const weight = clamp(load / CFG.HEAVY_AT, 0, 1), s = slopeAt(road, x);
  const hill = s > 0 ? Math.max(CFG.MIN_CLIMB, 1 - s * (CFG.UP_BASE + CFG.UP_LOAD * weight)) : 1 - s * CFG.DOWN;
  return (CFG.CART_SPEED_LIGHT + (CFG.CART_SPEED_HEAVY - CFG.CART_SPEED_LIGHT) * weight) * hill;
}
