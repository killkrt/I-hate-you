import { CFG } from './config.ts';
import type { ImprovementId } from './improvements.ts';
import { hurtShade } from './shades.ts';
import type { Follower, FollowerKind, Journey, Shade, Side } from './types.ts';

/** Every kind there is. Which of them the player can have depends on the Improvements: see `availableKinds`. */
export const FOLLOWER_KINDS = Object.keys(CFG.FOLLOWERS) as FollowerKind[];
/** Who sets out as the Companion until the player chooses. */
export const FIRST_COMPANION: FollowerKind = 'guard';
/** The kinds that are nowhere to be found until an Improvement is bought. */
export const KIND_NEEDS: Partial<Record<FollowerKind, ImprovementId>> = { lamplighter: 'lamplighters' };

/** Every kind the player can have: those met along the Road are also those a Companion can be. */
export const availableKinds = (j: Pick<Journey, 'improvements'>): FollowerKind[] =>
  FOLLOWER_KINDS.filter((kind) => { const needs = KIND_NEEDS[kind]; return !needs || j.improvements.includes(needs); });

/** Where a Follower stands when there is nothing to fight. */
export function stationOf(j: Journey, f: Follower): number {
  if (f.kind !== 'lamplighter') return j.cart.x + f.side * (CFG.FOLLOWERS[f.kind].station + f.rank * 7);
  // At the barricade, built or not; the others wait behind, and the next one steps up when the first dies.
  const before = j.followers.filter((o) => o.kind === f.kind && o.side === f.side && o.id < f.id).length;
  return j.cart.x + f.side * (CFG.BARRICADE.distance - before * 7);
}

/** Adds a Follower on the side that has fewer of its kind: at x, or already in its place. */
export function addFollower(j: Journey, kind: FollowerKind, x?: number): void {
  const on = (side: Side) => j.followers.filter((f) => f.kind === kind && f.side === side).length;
  const side: Side = on(-1) < on(1) ? -1 : 1;
  const f: Follower = {
    id: j.nextId++, kind, x: 0, hp: CFG.FOLLOWERS[kind].hp, side, rank: on(side), cooldown: 0, face: 1, moving: false, aiming: false,
  };
  f.x = x ?? stationOf(j, f);
  j.followers.push(f);
}

export function updateFollowers(j: Journey, dt: number): void {
  for (const f of j.followers) {
    if (f.hp <= 0) continue;
    const kind = CFG.FOLLOWERS[f.kind], station = stationOf(j, f);
    f.cooldown -= dt;

    let target: Shade | null = null, distance = Infinity;
    for (const s of j.shades) {
      if (s.hp <= 0) continue;
      const d = Math.abs(s.x - f.x);
      const inReach = f.kind === 'guard' ? Math.abs(s.x - station) < 34 : d < kind.range;
      if (inReach && d < distance) { target = s; distance = d; }
    }

    let goal = station;
    f.aiming = target !== null && distance <= kind.range;
    if (target) {
      const dir = target.x >= f.x ? 1 : -1;
      f.face = dir;
      if (f.kind === 'guard') goal = target.x - dir * 7;
      if (distance <= kind.range && f.cooldown <= 0) {
        f.cooldown = kind.rate;
        j.events.push({ type: 'followerAttacks', id: f.id, kind: f.kind, x: f.x, to: target.x });
        hurtShade(j, target, kind.damage, dir);
      }
    }
    const left = goal - f.x, step = kind.speed * dt;
    f.moving = Math.abs(left) > 1e-3; // also true when keeping pace with the Cart
    f.x += Math.abs(left) > step ? Math.sign(left) * step : left;
    if (!target) f.face = f.moving ? (left > 0 ? 1 : -1) : j.phase === 'night' ? f.side : 1;
  }
}

export function removeDeadFollowers(j: Journey): void {
  const alive = j.followers.filter((f) => f.hp > 0);
  if (alive.length === j.followers.length) return;
  for (const f of j.followers) if (f.hp <= 0) j.events.push({ type: 'followerDies', x: f.x });
  j.tally.followersLost += j.followers.length - alive.length;
  j.followers = alive;
}
