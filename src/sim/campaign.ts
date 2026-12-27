import { CFG } from './config.ts';
import { availableKinds, FIRST_COMPANION } from './followers.ts';
import { hasCompanion, IMPROVEMENT_IDS, IMPROVEMENTS, type Improvement, type ImprovementId } from './improvements.ts';
import { deliveredFire } from './journey.ts';
import type { FollowerKind, Journey } from './types.ts';
import { VILLAGES, type Village } from './villages.ts';

export type VillageId = keyof typeof VILLAGES;
/** The Villages that have a Road, in the order they are relit. */
export const VILLAGE_IDS = Object.keys(VILLAGES) as VillageId[];
export const villageIdOf = (village: Village): VillageId => VILLAGE_IDS.find((id) => VILLAGES[id] === village)!;
/** Shown at the end of the chain, but there is no Road to it yet. */
const OUT_OF_REACH = 'Cairnwick';

/** What outlasts a Journey. */
export interface Campaign {
  best: Partial<Record<VillageId, number>>; // Delivered Fire; absent until the Village is relit
  improvements: ImprovementId[]; // those owned; they count in every later Journey
  companion: FollowerKind; // the last one chosen; it counts only once its Improvement is owned
}

/** A Village as the Campaign sees it. */
export interface Destination {
  id: VillageId | null; // null when no Road leads there
  name: string;
  open: boolean;
  lit: boolean;
  best: number | undefined; // undefined until it is lit
}

/** A kind of Follower that can set out as the Companion. */
export interface CompanionChoice {
  kind: FollowerKind;
  chosen: boolean;
}

/** An Improvement as the Campaign offers it. */
export interface Offer extends Improvement {
  id: ImprovementId;
  price: number;
  owned: boolean;
  buyable: boolean; // not owned, and there is Fire enough
}

export const createCampaign = (): Campaign => ({ best: {}, improvements: [], companion: FIRST_COMPANION });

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

/** Always computed from results and purchases, never kept as an amount of its own. */
export function fireToSpend(c: Campaign): number {
  const earned = Object.values(c.best).reduce((sum, fire) => sum + fire, 0);
  const spent = c.improvements.reduce((sum, id) => sum + CFG.PRICES[id], 0);
  return Math.max(0, earned - spent); // prices may have gone up since something was bought
}

/** Everything that can be bought, owned or not. */
export function improvementsOf(c: Campaign): Offer[] {
  const fire = fireToSpend(c);
  return IMPROVEMENT_IDS.map((id) => {
    const price = CFG.PRICES[id], owned = c.improvements.includes(id);
    return { id, ...IMPROVEMENTS[id], price, owned, buyable: !owned && price <= fire };
  });
}

/** Buys an Improvement for good. Refused, with nothing changed, if it costs too much or is already owned. */
export function buy(c: Campaign, id: ImprovementId): boolean {
  if (!improvementsOf(c).some((offer) => offer.id === id && offer.buyable)) return false;
  c.improvements.push(id);
  return true;
}

/** Who can set out as the Companion; nobody until its Improvement is owned. */
export function companionsOf(c: Campaign): CompanionChoice[] {
  if (!hasCompanion(c)) return [];
  return availableKinds(c).map((kind) => ({ kind, chosen: kind === c.companion }));
}

/** Chooses the Companion of the next Journeys. Refused, with nothing changed, if it is not on offer. */
export function chooseCompanion(c: Campaign, kind: FollowerKind): boolean {
  if (!companionsOf(c).some((choice) => choice.kind === kind)) return false;
  c.companion = kind;
  return true;
}
