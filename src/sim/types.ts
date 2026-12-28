import type { CFG } from './config.ts';
import type { ImprovementId } from './improvements.ts';
import type { Road } from './road.ts';
import type { Village } from './villages.ts';

export type Side = -1 | 1;
export type FollowerKind = keyof typeof CFG.FOLLOWERS;
export type ShadeKind = 'prowler' | 'thief' | 'brute' | 'lurker' | 'hurler';
export type MoveKind = 'strike' | 'burst' | 'throw';

/** What the player holds down right now. Identical for keyboard, touch and gamepad. */
export interface Input {
  move: -1 | 0 | 1;
  strike: boolean;
  burst: boolean;
  throw: boolean;
  action: boolean;
}
export const NO_INPUT: Input = { move: 0, strike: false, burst: false, throw: false, action: false };

/** Something lying along the Road. */
export type Thing =
  | { id: number; kind: 'ember'; x: number; fire: number }
  | { id: number; kind: 'wood'; x: number }
  | { id: number; kind: 'wanderer'; x: number; follower: FollowerKind }
  | { id: number; kind: 'lurker'; x: number };

export interface Follower {
  id: number;
  kind: FollowerKind;
  x: number;
  hp: number;
  side: Side;
  rank: number; // place in line on its side
  cooldown: number;
  face: Side;
  moving: boolean;
  aiming: boolean; // a Shade is within reach: the next blow is on its way
}

export interface Shade {
  id: number;
  kind: ShadeKind;
  x: number;
  hp: number;
  cooldown: number;
  loot: number; // Fire carried away; above zero the Shade is fleeing
  arm: number; // seconds a Hurler's arm has been going back; 0 when it is not
  face: Side;
}

export interface Barricade { side: Side; x: number; hp: number }

export interface ThrownFire { id: number; from: number; x: number; target: number; to: number }

/** What a stone is aimed at: `b1` or `b-1` for the barricade of a side, `f` and its id for a Follower. */
export type StoneTarget = 'bearer' | `b${Side}` | `f${number}`;
/** A stone in the air. It falls on the place its target had when it was hurled. */
export interface Stone { id: number; from: number; to: number; target: StoneTarget; time: number } // time: seconds in the air

export interface Bearer {
  x: number;
  face: Side;
  torch: number;
  fallen: number; // seconds left on the ground; 0 when standing
  mercy: number;
  moving: boolean;
  cooldown: Record<MoveKind, number>;
  ready: Record<MoveKind, boolean>; // the button was released since the Move was last used
}

export type ActionKind = 'hire' | 'chop' | 'build' | 'repair' | 'cart';
/** What the single action button would do now. */
export interface ActionTarget {
  id: string;
  kind: ActionKind;
  x: number;
  cost: number;
  time: number;
  follower?: FollowerKind;
}

/** Every way Fire is lost, so that each loss has a cause the player can name. */
export type LossCause = 'hired' | 'built' | 'stoked' | 'moves' | 'struck' | 'dark' | 'rain' | 'falls' | 'stolen';

/** Things that just happened, for whoever draws or plays sounds. */
export type GameEvent =
  | { type: 'gain'; x: number; fire: number }
  | { type: 'spend'; x: number; fire: number }
  | { type: 'steal'; x: number; fire: number }
  | { type: 'refused'; reason: 'load' | 'torch' | 'target' }
  | { type: 'strike'; x: number; face: Side }
  | { type: 'burst'; x: number }
  | { type: 'throw'; x: number }
  | { type: 'throwLands'; x: number }
  | { type: 'struck'; x: number }
  | { type: 'fall'; x: number }
  | { type: 'rise'; x: number }
  | { type: 'shadeHit'; id: number; x: number }
  | { type: 'shadeDies'; x: number; kind: ShadeKind }
  | { type: 'shadeBurns'; x: number; kind: ShadeKind }
  | { type: 'lurkerWakes'; x: number }
  | { type: 'stoneFlies'; x: number } // from where it was hurled
  | { type: 'stoneLands'; x: number; on: 'wood' | 'person' | 'ground' }
  | { type: 'followerHit'; id: number }
  | { type: 'followerAttacks'; id: number; kind: FollowerKind; x: number; to: number }
  | { type: 'followerDies'; x: number }
  | { type: 'barricadeHit'; x: number }
  | { type: 'barricadeBreaks'; x: number }
  | { type: 'hire'; x: number; follower: FollowerKind }
  | { type: 'build'; x: number }
  | { type: 'stoke' }
  | { type: 'camp'; made: boolean }
  | { type: 'nightfall'; night: number }
  | { type: 'dawn'; day: number }
  | { type: 'arrived' }
  | { type: 'lost' };

/** What a Journey remembers of itself, to be told when it ends. Times are on the clock of `time`. */
export interface Chronicle {
  load: number[]; // the Load at the start, then at every `EVERY` seconds
  falls: number[]; // when
  followersLost: number[]; // when
  shades: Record<ShadeKind, number>; // put down by the Caravan; those that dawn burnt are not counted
}

export interface Journey {
  village: Village;
  road: Road; // the Village's
  improvements: readonly ImprovementId[]; // those owned when it started
  startSeed: number; // the seed it was created with: it never changes, so whatever must stay the same for a whole Journey can depend on it
  seed: number; // the state of the random generator: it moves on at every draw
  nextId: number;
  time: number;
  outcome: 'travelling' | 'arrived' | 'lost';
  day: number;
  phase: 'day' | 'night';
  clock: number; // seconds into the current phase
  waveIn: number;
  rains: number[]; // when each Rain starts to fall, on the clock of `time`: settled when the Journey starts
  load: number;
  cart: { x: number; stoke: number; camped: boolean };
  bearer: Bearer;
  things: Thing[];
  followers: Follower[];
  shades: Shade[];
  barricades: Barricade[];
  thrown: ThrownFire[];
  stones: Stone[];
  target: ActionTarget | null; // what the action button points at
  work: { target: ActionTarget | null; time: number; spent: boolean }; // the action in progress
  events: GameEvent[]; // events of the last step only
  gathered: number;
  losses: Record<LossCause, number>;
  tally: { shades: number; falls: number; followersLost: number };
  chronicle: Chronicle;
}
