import { CFG } from './config.ts';
import type { Journey } from './types.ts';

export interface Improvement {
  name: string;
  effect: string; // as the player reads it
}

/** Everything Delivered Fire can buy, in the order it is offered. Prices are in config.ts. */
export const IMPROVEMENTS = {
  barricades: { name: 'Sturdier barricades', effect: 'Barricades take twice the blows' },
  torch: { name: 'Larger Torch', effect: `The Torch holds ${CFG.TORCH_LARGER} Fire, not ${CFG.TORCH_MAX}` },
  lamplighters: { name: 'Lamplighters', effect: 'Meet people whose light makes Shades slow and frail' },
  companion: { name: 'Companion', effect: 'Set out with a Follower you choose' },
  wheels: { name: 'Better wheels', effect: 'The Cart slows down less uphill' },
  throw: { name: 'Stronger Throw', effect: 'A Throw does more damage' },
} satisfies Record<string, Improvement>;

export type ImprovementId = keyof typeof IMPROVEMENTS;
export const IMPROVEMENT_IDS = Object.keys(IMPROVEMENTS) as ImprovementId[];

type Equipped = Pick<Journey, 'improvements'>;

/** The most Fire the Torch can hold in this Journey. */
export const torchSize = (j: Equipped): number => (j.improvements.includes('torch') ? CFG.TORCH_LARGER : CFG.TORCH_MAX);

/** The hit points of a barricade in this Journey, when it is new. */
export const barricadeHp = (j: Equipped): number => CFG.BARRICADE.hp * (j.improvements.includes('barricades') ? CFG.BARRICADE.sturdier : 1);

/** How much a climb slows the Cart in this Journey, compared with the usual. */
export const climbDrag = (j: Equipped): number => (j.improvements.includes('wheels') ? CFG.UP_BETTER : 1);

/** Whether the Bearer's Throws are the stronger ones in this Journey. */
export const throwsStronger = (j: Equipped): boolean => j.improvements.includes('throw');

/** The damage of a Throw in this Journey. */
export const throwDamage = (j: Equipped): number => (throwsStronger(j) ? CFG.THROW.stronger : CFG.THROW.damage);

/** Whether a Companion sets out with the Bearer. */
export const hasCompanion = (j: Equipped): boolean => j.improvements.includes('companion');
