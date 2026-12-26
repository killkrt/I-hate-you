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
  lamplighters: { name: 'Lamplighters', effect: 'Meet people whose light slows Shades' },
  companion: { name: 'Companion', effect: 'Set out with a Follower you choose' },
} satisfies Record<string, Improvement>;

export type ImprovementId = keyof typeof IMPROVEMENTS;
export const IMPROVEMENT_IDS = Object.keys(IMPROVEMENTS) as ImprovementId[];

type Equipped = Pick<Journey, 'improvements'>;

/** The most Fire the Torch can hold in this Journey. */
export const torchSize = (j: Equipped): number => (j.improvements.includes('torch') ? CFG.TORCH_LARGER : CFG.TORCH_MAX);

/** The hit points of a barricade in this Journey, when it is new. */
export const barricadeHp = (j: Equipped): number => CFG.BARRICADE.hp * (j.improvements.includes('barricades') ? CFG.BARRICADE.sturdier : 1);

/** Whether a Companion sets out with the Bearer. */
export const hasCompanion = (j: Equipped): boolean => j.improvements.includes('companion');
