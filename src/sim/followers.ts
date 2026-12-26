import { CFG } from './config.ts';
import { hurtShade } from './shades.ts';
import type { Follower, Journey, Shade } from './types.ts';

/** Where a Follower stands when there is nothing to fight. */
export const stationOf = (j: Journey, f: Follower): number =>
  j.cart.x + f.side * (CFG.FOLLOWERS[f.kind].station + f.rank * 7);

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
