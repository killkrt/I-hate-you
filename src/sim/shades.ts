import { CFG } from './config.ts';
import { steal, strikeBearer } from './fire.ts';
import { inLamplight } from './light.ts';
import { clamp, lerp, nextRandom } from './math.ts';
import { slopeAt } from './road.ts';
import type { Journey, Shade, ShadeKind } from './types.ts';

export function random(j: Journey): number {
  const [seed, value] = nextRandom(j.seed);
  j.seed = seed;
  return value;
}

export function spawnShade(j: Journey, kind: ShadeKind, x: number): void {
  j.shades.push({
    id: j.nextId++, kind, x, hp: CFG.SHADES[kind].hp, cooldown: 0.5, loot: 0, face: x < j.cart.x ? 1 : -1,
  });
}

function dropEmber(j: Journey, x: number, fire: number): void {
  if (fire > 0) j.things.push({ id: j.nextId++, kind: 'ember', x, fire });
}

export function hurtShade(j: Journey, s: Shade, damage: number, dir: number, push = 1): void {
  if (s.hp <= 0) return;
  s.hp -= damage;
  s.x += (dir * 3 * push) / CFG.SHADES[s.kind].weight;
  j.events.push({ type: 'shadeHit', id: s.id, x: s.x });
  if (s.hp > 0) return;
  j.tally.shades++;
  j.events.push({ type: 'shadeDies', x: s.x, kind: s.kind });
  dropEmber(j, s.x, s.loot > 0 ? s.loot : random(j) < j.village.emberDrop ? 1 : 0);
}

/** At dawn every Shade burns away; whatever a Thief was carrying falls to the ground. */
export function burnShades(j: Journey): void {
  for (const s of j.shades) {
    j.events.push({ type: 'shadeBurns', x: s.x, kind: s.kind });
    dropEmber(j, s.x, s.loot);
  }
  j.shades = [];
}

/** A Shade walks in from beyond the light, on the given side of the Cart. */
function spawnFromDark(j: Journey, kind: ShadeKind, side: number): void {
  spawnShade(j, kind, j.cart.x + side * (CFG.SPAWN_MIN + random(j) * CFG.SPAWN_SPREAD));
}

export function updateWaves(j: Journey, dt: number): void {
  const lastWave = CFG.NIGHT - CFG.LAST_WAVE_BEFORE_DAWN;
  if (j.phase !== 'night' || j.clock > lastWave) return;
  j.waveIn -= dt;
  if (j.waveIn > 0) return;
  const { nights } = j.village, listed = nights.length, night = nights[Math.min(j.day, listed) - 1];
  j.waveIn = night.gap;
  const size = Math.round(lerp(night.from, night.to, j.clock / lastWave)) + Math.max(0, j.day - listed) * CFG.LATE_NIGHT_EXTRA;
  for (const side of [-1, 1]) {
    for (let i = 0; i < size; i++) {
      const r = random(j), kind = r < night.brute ? 'brute' : r < night.brute + night.thief ? 'thief' : 'prowler';
      spawnFromDark(j, kind, side);
    }
  }
}

export function updateLoneShades(j: Journey, dt: number): void {
  if (j.phase !== 'night') return;
  const steps = (seconds: number): number => Math.round(seconds / dt); // whole steps, so that it comes exactly once
  for (const lone of j.village.loneShades) {
    if (lone.night === j.day && steps(lone.at) === steps(j.clock)) spawnFromDark(j, lone.kind, random(j) < 0.5 ? -1 : 1);
  }
}

export function wakeLurkers(j: Journey): void {
  j.things = j.things.filter((t) => {
    if (t.kind !== 'lurker') return true;
    const seen = j.bearer.fallen <= 0 && Math.abs(t.x - j.bearer.x) < CFG.LURKER_WAKE_BEARER;
    if (!seen && Math.abs(t.x - j.cart.x) > CFG.LURKER_WAKE_CART) return true;
    spawnShade(j, 'lurker', t.x);
    j.events.push({ type: 'lurkerWakes', x: t.x });
    return false;
  });
}

interface Obstacle { x: number; hit: (damage: number, burn: number) => void }

/** The first thing standing between a Shade and the Cart, if it is close enough to touch. */
function obstacleFor(j: Journey, s: Shade, dir: number): Obstacle | null {
  let best: Obstacle | null = null, bestAhead = Infinity;
  const consider = (o: Obstacle): void => {
    const ahead = (o.x - s.x) * dir;
    if (ahead > -5 && ahead < 10 && ahead < bestAhead) { best = o; bestAhead = ahead; }
  };
  for (const b of j.barricades) {
    consider({ x: b.x, hit: (damage) => { b.hp -= damage; j.events.push({ type: b.hp > 0 ? 'barricadeHit' : 'barricadeBreaks', x: b.x }); } });
  }
  if (s.kind === 'thief') return best; // slips past everyone, only walls stop it
  for (const f of j.followers) {
    consider({ x: f.x, hit: (damage) => { f.hp -= damage; j.events.push({ type: 'followerHit', id: f.id }); } });
  }
  if (j.bearer.fallen <= 0) consider({ x: j.bearer.x, hit: (_, burn) => strikeBearer(j, burn) });
  return best;
}

export function updateShades(j: Journey, dt: number): void {
  for (const s of j.shades) {
    if (s.hp <= 0 || j.outcome !== 'travelling') continue;
    const kind = CFG.SHADES[s.kind], toCart = j.cart.x >= s.x ? 1 : -1;
    const speed = kind.speed * (inLamplight(j, s.x) ? CFG.LAMPLIGHT.slow : 1);
    const pace = (dir: number): number => speed * clamp(1 - slopeAt(j.road, s.x) * dir * CFG.SHADE_SLOPE, 0.5, 1.5);
    s.cooldown -= dt;

    if (s.loot > 0) {
      s.x += s.face * pace(s.face) * 1.15 * dt;
      if (Math.abs(s.x - j.cart.x) > CFG.ESCAPE_RANGE) s.hp = 0; // gone with the loot
      continue;
    }
    s.face = toCart;
    const obstacle = obstacleFor(j, s, toCart);
    if (obstacle) {
      if (s.cooldown <= 0) {
        s.cooldown = kind.rate;
        obstacle.hit(kind.damage, kind.burn);
      }
    } else if (Math.abs(j.cart.x - s.x) < CFG.STEAL_RANGE) {
      if (s.cooldown <= 0) {
        s.cooldown = kind.stealRate;
        const taken = steal(j, kind.steal);
        if (s.kind === 'thief') {
          s.loot = taken;
          s.face = toCart === 1 ? -1 : 1;
        }
      }
    } else {
      s.x += toCart * pace(toCart) * dt;
    }
  }
  j.shades = j.shades.filter((s) => s.hp > 0);
  j.barricades = j.barricades.filter((b) => b.hp > 0);
}
