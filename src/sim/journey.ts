import { checkFall, updateBearer, updateThrown } from './bearer.ts';
import { cartSpeed, isTravelling } from './cart.ts';
import { keepChronicle, newChronicle } from './chronicle.ts';
import { CFG, DT } from './config.ts';
import { addFollower, availableKinds, FIRST_COMPANION, removeDeadFollowers, updateFollowers } from './followers.ts';
import { hasCompanion, torchSize, type ImprovementId } from './improvements.ts';
import { rainsOf, updateRain } from './rain.ts';
import { burnShades, random, updateLoneShades, updateShades, updateStones, updateWaves, wakeLurkers } from './shades.ts';
import type { FollowerKind, Input, Journey, Thing } from './types.ts';
import { VILLAGES, type Village } from './villages.ts';

/** The Companion comes only with its Improvement; without it the choice does not count. A kind the player cannot have is replaced by the usual one. */
export function createJourney(
  seed: number, village: Village = VILLAGES.ashford, improvements: readonly ImprovementId[] = [], companion: FollowerKind = FIRST_COMPANION,
): Journey {
  const torch = torchSize({ improvements });
  const j: Journey = {
    village, road: village.road, improvements: [...improvements], startSeed: seed, seed, nextId: 1, time: 0, outcome: 'travelling', day: 1, phase: 'day', clock: 0, waveIn: 0,
    rains: rainsOf(village, seed),
    load: village.startLoad,
    cart: { x: 56, stoke: 0, camped: false },
    bearer: {
      x: 88, face: 1, torch, fallen: 0, mercy: 0, moving: false,
      cooldown: { strike: 0, burst: 0, throw: 0 }, ready: { strike: true, burst: true, throw: true },
    },
    things: [], followers: [], shades: [], barricades: [], thrown: [], stones: [],
    target: null, work: { target: null, time: 0, spent: false },
    events: [],
    gathered: village.startLoad + torch,
    losses: { hired: 0, built: 0, stoked: 0, moves: 0, struck: 0, dark: 0, rain: 0, falls: 0, stolen: 0 },
    tally: { shades: 0, falls: 0, followersLost: 0 },
    chronicle: newChronicle(village.startLoad),
  };
  placeThings(j);
  if (hasCompanion(j)) addFollower(j, availableKinds(j).includes(companion) ? companion : FIRST_COMPANION);
  return j;
}

type NewThing = Thing extends infer T ? (T extends Thing ? Omit<T, 'id'> : never) : never;

/** The Road keeps its shape; what lies along it changes on every attempt. */
function placeThings(j: Journey): void {
  const end = j.road.length;
  const add = (thing: NewThing): void => { j.things.push({ ...thing, id: j.nextId++ } as Thing); };
  const along = (from: number, to: number, gap: number, spread: number, put: (x: number, i: number) => void): void => {
    for (let x = from, i = 0; x < to; x += gap + random(j) * spread, i++) put(x, i);
  };
  along(145, end - 80, 39, 53, (x) => add({ kind: 'ember', x, fire: 1 }));
  along(250, end - 110, 145, 117, (x) => add({ kind: 'wood', x }));
  const kinds = availableKinds(j);
  if (random(j) >= 0.5) kinds.reverse();
  along(195, end - 250, 222, 111, (x, i) => add({ kind: 'wanderer', x, follower: kinds[i % kinds.length] }));
  along(475, end - 140, 264, 180, (x) => add({ kind: 'lurker', x }));
}

/** Advances a Journey by one fixed step (DT seconds). */
export function step(j: Journey, input: Input): void {
  j.events = [];
  if (j.outcome !== 'travelling') return;
  advance(j, input);
  keepChronicle(j);
}

function advance(j: Journey, input: Input): void {
  j.time += DT;
  updateClock(j);

  if (isTravelling(j)) {
    j.cart.x += cartSpeed(j) * DT;
    j.cart.stoke = Math.max(0, j.cart.stoke - DT);
    if (j.cart.x >= j.road.length) {
      j.cart.x = j.road.length;
      j.outcome = 'arrived';
      j.events.push({ type: 'arrived' });
      return;
    }
  }
  updateRain(j, DT);
  updateBearer(j, input, DT);
  updateThrown(j, DT);
  wakeLurkers(j);
  updateWaves(j, DT);
  updateLoneShades(j, DT);
  updateFollowers(j, DT);
  updateStones(j, DT);
  updateShades(j, DT);
  removeDeadFollowers(j);
  checkFall(j);
}

function updateClock(j: Journey): void {
  j.clock += DT;
  if (j.phase === 'day' && j.clock >= CFG.DAY) {
    j.phase = 'night';
    j.clock = 0;
    j.waveIn = 4;
    j.events.push({ type: 'nightfall', night: j.day });
  } else if (j.phase === 'night' && j.clock >= CFG.NIGHT) {
    j.phase = 'day';
    j.clock = 0;
    j.day++;
    j.cart.camped = false;
    j.barricades = [];
    burnShades(j);
    for (const f of j.followers) f.hp = CFG.FOLLOWERS[f.kind].hp;
    j.events.push({ type: 'dawn', day: j.day });
  }
}

/** What the player has brought home. Whole Fires only. */
export const deliveredFire = (j: Journey): number => Math.floor(j.load + 1e-6);
