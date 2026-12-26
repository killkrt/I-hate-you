import { deliveredFire } from './journey.ts';
import type { Journey } from './types.ts';
import { VILLAGES } from './villages.ts';

export type VillageId = keyof typeof VILLAGES;
/** The Villages that have a Road, in the order they are relit. */
export const VILLAGE_IDS = Object.keys(VILLAGES) as VillageId[];
/** Shown at the end of the chain, but there is no Road to it yet. */
const OUT_OF_REACH = 'Cairnwick';

/** What outlasts a Journey. */
export interface Campaign {
  best: Partial<Record<VillageId, number>>; // Delivered Fire; absent until the Village is relit
}

/** A Village as the Campaign sees it. */
export interface Destination {
  id: VillageId | null; // null when no Road leads there
  name: string;
  open: boolean;
  lit: boolean;
  best: number | undefined; // undefined until it is lit
}

export const createCampaign = (): Campaign => ({ best: {} });

/** The whole chain, in order. A Village opens when the one before it is relit, and never closes once lit itself. */
export function villagesOf(c: Campaign): Destination[] {
  const isLit = (id: VillageId): boolean => c.best[id] !== undefined;
  const chain: Destination[] = VILLAGE_IDS.map((id, i) => ({
    id, name: VILLAGES[id].name, open: i === 0 || isLit(VILLAGE_IDS[i - 1]) || isLit(id), lit: isLit(id), best: c.best[id],
  }));
  return [...chain, { id: null, name: OUT_OF_REACH, open: false, lit: false, best: undefined }];
}

/** Takes note of how a Journey ended: only an arrival counts, and only a better one replaces the last. */
export function recordJourney(c: Campaign, id: VillageId, j: Journey): void {
  if (j.outcome === 'arrived') c.best[id] = Math.max(c.best[id] ?? 0, deliveredFire(j));
}

/** Always computed from the results, never kept as an amount of its own. */
export const fireToSpend = (c: Campaign): number => Object.values(c.best).reduce((sum, fire) => sum + fire, 0);
