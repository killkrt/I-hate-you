import { isTravelling, lightRadius } from './cart.ts';
import { CFG } from './config.ts';
import { burnTorch, gain, refillTorch, spend } from './fire.ts';
import { barricadeHp, torchSize } from './improvements.ts';
import { clamp } from './math.ts';
import { hurtShade } from './shades.ts';
import type { ActionTarget, Input, Journey, MoveKind, Shade, Side } from './types.ts';

const sideOf = (v: number, fallback: Side): Side => (v > 0 ? 1 : v < 0 ? -1 : fallback);

export function updateBearer(j: Journey, input: Input, dt: number): void {
  const b = j.bearer;
  for (const move of ['strike', 'burst', 'throw'] as const) {
    b.cooldown[move] = Math.max(0, b.cooldown[move] - dt);
    if (!input[move]) b.ready[move] = true;
  }
  b.mercy = Math.max(0, b.mercy - dt);

  if (b.fallen > 0) {
    b.moving = false;
    b.fallen -= dt;
    if (b.fallen <= 0) rise(j);
    j.target = null;
    j.work = { target: null, time: 0, spent: input.action };
    return;
  }

  b.moving = input.move !== 0;
  if (input.move) {
    b.face = input.move;
    b.x = clamp(b.x + input.move * CFG.BEARER_SPEED * dt, -60, j.road.length + 90);
  }

  if (input.strike && b.cooldown.strike === 0) strike(j);
  if (input.burst && b.ready.burst && b.cooldown.burst === 0) burst(j);
  if (input.throw && b.ready.throw && b.cooldown.throw === 0) throwFire(j);

  const away = Math.abs(b.x - j.cart.x);
  if (away < CFG.TORCH_REFILL_RANGE) refillTorch(j, Math.min(CFG.TORCH_REFILL * dt, torchSize(j) - b.torch));
  else if (away > lightRadius(j)) burnTorch(j, CFG.TORCH_DARK_DRAIN * dt, 'dark');

  gatherEmbers(j);
  useAction(j, input.action, dt);
}

/** Called once per step after everything that can burn the Torch. */
export function checkFall(j: Journey): void {
  const b = j.bearer;
  if (b.torch > 0 || b.fallen > 0) return;
  b.fallen = CFG.FALL_TIME;
  j.tally.falls++;
  j.events.push({ type: 'fall', x: b.x });
}

function rise(j: Journey): void {
  const b = j.bearer;
  // Never more than half of what is left: a Fall hurts, but does not end a Journey by itself.
  const cost = Math.min(CFG.FALL_COST, j.load / 4), torch = Math.min(CFG.FALL_TORCH, j.load / 4);
  j.load -= cost + torch;
  j.losses.falls += cost;
  j.events.push({ type: 'spend', x: j.cart.x, fire: cost });
  b.fallen = 0;
  b.x = j.cart.x;
  b.torch = torch;
  b.mercy = 1;
  j.events.push({ type: 'rise', x: b.x });
}

// ---------------------------------------------------------------- the three Moves

function pay(j: Journey, move: MoveKind, cost: number, cooldown: number): boolean {
  const b = j.bearer;
  b.ready[move] = false;
  b.cooldown[move] = cooldown;
  if (b.torch <= cost) { // a Move never puts the Torch out by itself
    j.events.push({ type: 'refused', reason: 'torch' });
    return false;
  }
  burnTorch(j, cost, 'moves');
  return true;
}

function strike(j: Journey): void {
  const M = CFG.STRIKE, b = j.bearer;
  if (!pay(j, 'strike', M.cost, M.cooldown)) return;
  j.events.push({ type: 'strike', x: b.x, face: b.face });
  j.shades
    .filter((s) => s.hp > 0 && (s.x - b.x) * b.face > -6 && (s.x - b.x) * b.face < M.range)
    .sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))
    .slice(0, M.targets)
    .forEach((s) => hurtShade(j, s, M.damage, b.face));
}

function burst(j: Journey): void {
  const M = CFG.BURST, b = j.bearer;
  if (!pay(j, 'burst', M.cost, M.cooldown)) return;
  j.events.push({ type: 'burst', x: b.x });
  for (const s of j.shades) {
    if (s.hp > 0 && Math.abs(s.x - b.x) < M.range) hurtShade(j, s, M.damage, sideOf(s.x - b.x, b.face), 2);
  }
}

/** The Shade a Throw would hit: a Thief running with loot first, then the nearest one ahead. */
export function throwTarget(j: Journey): Shade | null {
  const b = j.bearer;
  let best: Shade | null = null, bestScore = Infinity;
  for (const s of j.shades) {
    const ahead = (s.x - b.x) * b.face;
    if (s.hp <= 0 || ahead < 0 || ahead > CFG.THROW.range) continue;
    const score = ahead - (s.loot > 0 ? 1000 : 0);
    if (score < bestScore) { best = s; bestScore = score; }
  }
  return best;
}

function throwFire(j: Journey): void {
  const M = CFG.THROW, b = j.bearer, target = throwTarget(j);
  if (!target) { // nothing to hit: keep the Fire
    b.ready.throw = false;
    j.events.push({ type: 'refused', reason: 'target' });
    return;
  }
  if (!pay(j, 'throw', M.cost, M.cooldown)) return;
  j.thrown.push({ id: j.nextId++, from: b.x, x: b.x, target: target.id, to: target.x });
  j.events.push({ type: 'throw', x: b.x });
}

export function updateThrown(j: Journey, dt: number): void {
  const M = CFG.THROW;
  j.thrown = j.thrown.filter((f) => {
    const target = j.shades.find((s) => s.id === f.target && s.hp > 0);
    if (target) f.to = target.x;
    const left = f.to - f.x, step = M.speed * dt;
    if (Math.abs(left) > step) {
      f.x += Math.sign(left) * step;
      return true;
    }
    f.x = f.to;
    j.events.push({ type: 'throwLands', x: f.x });
    const dir = sideOf(f.to - f.from, 1);
    for (const s of j.shades) if (s.hp > 0 && Math.abs(s.x - f.x) <= M.splash) hurtShade(j, s, M.damage, dir);
    return false;
  });
}

// ---------------------------------------------------------------- the action button

function gatherEmbers(j: Journey): void {
  j.things = j.things.filter((t) => {
    if (t.kind !== 'ember' || Math.abs(t.x - j.bearer.x) > 8) return true;
    gain(j, t.fire, t.x);
    return false;
  });
}

/** The nearest thing the Bearer can act on. */
export function findTarget(j: Journey): ActionTarget | null {
  const b = j.bearer;
  let best: ActionTarget | null = null, bestDistance = Infinity;
  const consider = (t: ActionTarget, reach: number): void => {
    const d = Math.abs(t.x - b.x);
    if (d <= reach && d < bestDistance) { best = t; bestDistance = d; }
  };
  for (const t of j.things) {
    if (t.kind === 'wood') consider({ id: `t${t.id}`, kind: 'chop', x: t.x, cost: 0, time: CFG.CHOP_TIME }, CFG.REACH);
    if (t.kind === 'wanderer') {
      const cost = CFG.FOLLOWERS[t.follower].cost;
      consider({ id: `t${t.id}`, kind: 'hire', x: t.x, cost, time: CFG.HIRE_TIME, follower: t.follower }, CFG.REACH);
    }
  }
  if (!isTravelling(j)) {
    const B = CFG.BARRICADE;
    for (const side of [-1, 1] as const) {
      const x = j.cart.x + side * B.distance, built = j.barricades.find((q) => q.side === side);
      if (!built) consider({ id: `b${side}`, kind: 'build', x, cost: B.cost, time: CFG.BUILD_TIME }, CFG.REACH);
      else if (built.hp < barricadeHp(j)) consider({ id: `b${side}`, kind: 'repair', x, cost: B.repair, time: CFG.BUILD_TIME }, CFG.REACH);
    }
  }
  if (j.phase === 'day') {
    consider({ id: 'cart', kind: 'cart', x: j.cart.x, cost: j.cart.camped ? 0 : CFG.STOKE_COST, time: CFG.CAMP_HOLD }, CFG.CART_REACH);
  }
  return best;
}

function useAction(j: Journey, held: boolean, dt: number): void {
  const w = j.work, nearest = findTarget(j);
  j.target = nearest;

  if (!held) {
    if (w.target?.kind === 'cart' && !w.spent && w.time <= CFG.STOKE_TAP) stoke(j);
    j.work = { target: null, time: 0, spent: false };
    return;
  }
  if (w.spent) return; // one press, one thing

  if (!w.target) {
    // The Cart needs a fresh press, so that walking past it with the button down cannot make Camp.
    if (!nearest || (nearest.kind === 'cart' && w.time > 0)) { w.time = Math.max(w.time, dt); return; }
    w.target = nearest;
    w.time = 0;
  }
  // The first choice is kept while it stays in reach, even if something else gets nearer.
  const reach = w.target.kind === 'cart' ? CFG.CART_REACH : CFG.REACH;
  const x = w.target.kind === 'cart' ? j.cart.x : w.target.x;
  if (Math.abs(x - j.bearer.x) > reach + 4 || (w.target.kind === 'cart' && j.phase !== 'day')) {
    w.target = null;
    w.spent = true;
    return;
  }
  j.target = w.target;
  w.time += dt;
  if (w.time >= w.target.time) {
    w.spent = true;
    perform(j, w.target);
  }
}

function stoke(j: Journey): void {
  if (!isTravelling(j) || !spend(j, CFG.STOKE_COST, 'stoked', j.cart.x)) return;
  j.cart.stoke += CFG.STOKE_TIME;
  j.events.push({ type: 'stoke' });
}

function perform(j: Journey, t: ActionTarget): void {
  const take = (): void => { j.things = j.things.filter((q) => `t${q.id}` !== t.id); };
  switch (t.kind) {
    case 'cart':
      j.cart.camped = !j.cart.camped;
      if (!j.cart.camped) j.barricades = []; // left behind
      j.events.push({ type: 'camp', made: j.cart.camped });
      return;
    case 'chop':
      take();
      gain(j, CFG.WOOD_FIRE, t.x);
      return;
    case 'hire': {
      if (!spend(j, t.cost, 'hired', t.x)) return;
      take();
      hire(j, t);
      return;
    }
    case 'build':
      if (!spend(j, t.cost, 'built', t.x)) return;
      j.barricades.push({ side: t.x < j.cart.x ? -1 : 1, x: t.x, hp: barricadeHp(j) });
      j.events.push({ type: 'build', x: t.x });
      return;
    case 'repair': {
      const b = j.barricades.find((q) => `b${q.side}` === t.id);
      if (!b || !spend(j, t.cost, 'built', t.x)) return;
      b.hp = barricadeHp(j);
      j.events.push({ type: 'build', x: t.x });
    }
  }
}

function hire(j: Journey, t: ActionTarget): void {
  const kind = t.follower!;
  const on = (side: Side) => j.followers.filter((f) => f.kind === kind && f.side === side).length;
  const side: Side = on(-1) < on(1) ? -1 : 1;
  j.followers.push({
    id: j.nextId++, kind, x: t.x, hp: CFG.FOLLOWERS[kind].hp, side, rank: on(side), cooldown: 0, face: 1, moving: false, aiming: false,
  });
  j.events.push({ type: 'hire', x: t.x, follower: kind });
}
