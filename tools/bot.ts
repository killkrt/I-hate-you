import { cartSpeed, forecast, isTravelling, lightRadius } from '../src/sim/cart.ts';
import { CFG } from '../src/sim/config.ts';
import { throwTarget } from '../src/sim/bearer.ts';
import { inLamplight } from '../src/sim/light.ts';
import { isRaining, rainLeft } from '../src/sim/rain.ts';
import { groundAt, isSheltered, prominenceAt } from '../src/sim/road.ts';
import type { FollowerKind, Input, Journey, Shade } from '../src/sim/types.ts';

// A scripted player, used to measure the balance and to demo the game. It sees
// the whole state but decides only a few times per second, like a person does.

export interface Style {
  hires: boolean;
  builds: boolean;
  fights: boolean;
  picksCamp: boolean; // makes Camp early on High ground
  shelters: boolean; // waits for the end of a Rain that finds the Cart under a Shelter, unless that spoils the next Night
  scouts: boolean; // leaves the Cart by Day to gather
  reaction: number; // seconds between decisions
  slow: number; // seconds before it does something about a Hurler, or about a stone in the air
}
export const STYLES: Record<string, Style> = {
  skilled: { hires: true, builds: true, fights: true, picksCamp: true, shelters: true, scouts: true, reaction: 0.15, slow: 0.2 },
  average: { hires: true, builds: true, fights: true, picksCamp: false, shelters: false, scouts: true, reaction: 0.3, slow: 1 },
  'never spends': { hires: false, builds: false, fights: true, picksCamp: false, shelters: false, scouts: true, reaction: 0.3, slow: 1 },
  'never fights': { hires: true, builds: true, fights: false, picksCamp: true, shelters: false, scouts: true, reaction: 0.3, slow: 1 },
  'does nothing': { hires: false, builds: false, fights: false, picksCamp: false, shelters: false, scouts: false, reaction: 1, slow: Infinity },
};

const LAST_CALL = 3; // seconds before the Cart leaves a Shelter in which there is still time to reach it and make Camp

/** Whether waiting here for so many seconds leaves the next Night in a place no worse, and does not add one. */
function worthWaiting(j: Journey, seconds: number): boolean {
  const now = forecast(j), later = forecast({ ...j, clock: j.clock + seconds });
  const dusk = j.clock + seconds >= CFG.DAY ? j.cart.x : later.duskX;
  if (later.nights > now.nights) return false;
  if (dusk === null || now.duskX === null) return dusk === now.duskX;
  return prominenceAt(j.road, dusk) >= prominenceAt(j.road, now.duskX) - 6;
}

export function createBot(style: Style): (j: Journey) => Input {
  let wait = 0, held: Input = decide();
  let pressed = 0; // how long the action button has been down
  let hurlerFor = 0; // how long a Hurler has been within range of a Throw
  function decide(j?: Journey): Input {
    const input = choose(j);
    if (j && j.bearer.fallen <= 0) dodge(j, input);
    return input;
  }
  /** Whatever it is doing, it leaves the place where a stone is about to land, and does not walk back into it. */
  function dodge(j: Journey, input: Input): void {
    const b = j.bearer, clear = CFG.HURL.hits + CFG.BEARER_SPEED * style.reaction; // by one decision more than it needs
    const stone = j.stones.find((s) => s.target === 'bearer' && s.time > style.slow && Math.abs(b.x - s.to) < clear);
    if (stone) input.move = Math.sign(b.x - stone.to || j.cart.x - b.x || 1) as Input['move'];
  }
  function choose(j?: Journey): Input {
    const input: Input = { move: 0, strike: false, burst: false, throw: false, action: false };
    if (!j || j.bearer.fallen > 0) return input;
    const b = j.bearer, cart = j.cart.x;
    const halfStep = (CFG.BEARER_SPEED * style.reaction) / 2; // aiming closer than this, it would walk back and forth forever
    const goTo = (x: number, near: number): boolean => {
      if (Math.abs(x - b.x) <= Math.max(near, halfStep)) return true;
      input.move = x > b.x ? 1 : -1;
      return false;
    };
    const spare = j.load + Math.max(0, b.torch - CFG.TORCH_MAX); // a larger Torch takes more from the Cart, but that Fire is not lost
    const worthHiring = (kind: FollowerKind): boolean =>
      style.hires && spare > CFG.FOLLOWERS[kind].cost + 9 && j.followers.length < 8 &&
      (kind !== 'lamplighter' || j.followers.filter((f) => f.kind === kind).length < 2); // one light on each side is all that helps
    const live = j.shades.filter((s) => s.hp > 0);
    const near = (s: Shade, d: number): boolean => Math.abs(s.x - b.x) < d;

    // 1. a Torch that is nearly out comes first
    if (b.torch < 1.8 && j.load > 3) { goTo(cart, 12); if (live.some((s) => near(s, 20)) && b.torch > 0.5 && style.fights) input.strike = true; return input; }

    // 2. a Hurler is out of reach of everything but a Throw
    const hurler = live.find((s) => s.kind === 'hurler' && near(s, CFG.THROW.range - 5));
    if (style.fights && hurler && hurlerFor > style.slow && b.torch > 3 && b.cooldown.throw === 0 && !live.some((s) => near(s, CFG.STRIKE.range))) {
      if (Math.sign(hurler.x - b.x) !== b.face) input.move = hurler.x > b.x ? 1 : -1;
      else input.throw = b.ready.throw; // let go of the button between one Throw and the next
      return input;
    }

    // 3. fight
    if (style.fights && live.length) {
      const safe = lightRadius(j) - 8; // chasing Shades into the dark burns the Torch
      const threats = live.filter((s) => Math.abs(s.x - cart) < safe || inLamplight(j, s.x) || (near(s, 60) && s.loot > 0));
      const worth = (s: Shade): number => Math.abs(s.x - cart) - (s.loot > 0 ? 200 : 0) + Math.abs(s.x - b.x) * 0.5;
      const target = threats.sort((p, q) => worth(p) - worth(q))[0];
      if (target) {
        const crowd = live.filter((s) => near(s, CFG.BURST.range - 6)).length;
        if (crowd >= 4 && b.torch > 3) input.burst = true;
        const d = target.x - b.x;
        if (Math.abs(d) > CFG.STRIKE.range - 4) {
          input.move = d > 0 ? 1 : -1;
          const aimed = throwTarget(j);
          if (aimed && b.torch > 4 && (aimed.loot > 0 || aimed.kind === 'brute')) input.throw = true;
        } else {
          if (Math.sign(d) !== b.face && Math.abs(d) > 1) input.move = d > 0 ? 1 : -1;
          input.strike = true;
        }
        return input;
      }
    }

    // 4. Camp early on High ground when Night would fall somewhere worse
    if (j.phase === 'day' && style.picksCamp && !j.cart.camped && CFG.DAY - j.clock < 32) {
      const dusk = forecast(j).duskX;
      const here = prominenceAt(j.road, cart);
      if (dusk !== null && groundAt(j.road, cart) === 'high' && prominenceAt(j.road, dusk) < here - 6) {
        if (goTo(cart, 6)) input.action = pressed < CFG.CAMP_HOLD + 0.2;
        return input;
      }
    }

    // 5. under a Shelter wait for the end of a Rain, then go on
    const left = rainLeft(j), waiting = style.shelters && j.phase === 'day' && j.cart.camped && isSheltered(j.road, cart);
    if (waiting && left === 0) {
      if (goTo(cart, 6)) input.action = pressed < CFG.CAMP_HOLD + 0.2;
      return input;
    }
    // no sooner than it must: until the Rain falls, every second of the Day is worth more on the Road
    const lastMoment = isRaining(j) || !isSheltered(j.road, cart + LAST_CALL * cartSpeed(j));
    if (style.shelters && isTravelling(j) && left > 0 && isSheltered(j.road, cart) && lastMoment && worthWaiting(j, left)) {
      if (goTo(cart, 6)) input.action = pressed < CFG.CAMP_HOLD + 0.2;
      return input;
    }

    // 6. spend and gather
    const barricade = [-1, 1].map((side) => cart + side * CFG.BARRICADE.distance);
    const forNight = !waiting || CFG.DAY - j.clock < left; // barricades are left behind when Camp is broken
    if (!isTravelling(j) && style.builds && forNight) {
      for (const x of barricade) {
        const built = j.barricades.find((q) => q.x === x);
        if ((!built && spare > 14) || (built && built.hp < 30 && spare > 8)) {
          if (goTo(x, 6)) input.action = pressed < CFG.BUILD_TIME + 0.2;
          return input;
        }
      }
    }
    if ((isTravelling(j) || waiting) && style.scouts) {
      const range = lightRadius(j) + (b.torch > 5 && !waiting ? 60 : 0);
      const wanted = j.things
        .filter((t) => Math.abs(t.x - cart) < range && t.kind !== 'lurker')
        .filter((t) => t.kind !== 'wanderer' || worthHiring(t.follower))
        .sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
      if (wanted) {
        if (goTo(wanted.x, wanted.kind === 'ember' ? 0 : 6) && wanted.kind !== 'ember') input.action = pressed < CFG.CHOP_TIME + 0.2;
        return input;
      }
    }
    goTo(cart + 14, 10);
    return input;
  }

  return (j) => {
    wait -= 1 / 60;
    hurlerFor = j.shades.some((s) => s.kind === 'hurler' && Math.abs(s.x - j.bearer.x) < CFG.THROW.range) ? hurlerFor + 1 / 60 : 0;
    if (wait <= 0) {
      wait = style.reaction;
      held = decide(j);
    }
    pressed = held.action ? pressed + 1 / 60 : 0;
    return held;
  };
}
