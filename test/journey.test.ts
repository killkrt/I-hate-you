import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecast, lightRadius } from '../src/sim/cart.ts';
import { CFG } from '../src/sim/config.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { cartSpeedAt, groundAt } from '../src/sim/road.ts';
import { spawnShade } from '../src/sim/shades.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, has, hold } from './helpers.ts';

const ASHFORD = VILLAGES.ashford;

test('all Fire is accounted for: gathered = Load + Torch + losses', () => {
  for (const name of ['skilled', 'never spends', 'does nothing']) {
    for (let seed = 1; seed <= 4; seed++) {
      const j = createJourney(seed), bot = createBot(STYLES[name]);
      while (j.outcome === 'travelling' && j.time < 3600) step(j, bot(j));
      const lost = Object.values(j.losses).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(j.gathered - (j.load + j.bearer.torch + lost)) < 1e-6, `${name}, seed ${seed}`);
      assert.ok(j.load >= 0 && j.bearer.torch >= 0 && j.bearer.torch <= CFG.TORCH_MAX + 1e-6);
      assert.notEqual(j.outcome, 'travelling');
    }
  }
});

test('the same seed and the same input give the same Journey', () => {
  const play = () => {
    const j = createJourney(42), bot = createBot(STYLES.average);
    for (let i = 0; i < 60 * 240; i++) step(j, bot(j));
    return JSON.stringify(j);
  };
  assert.equal(play(), play());
});

test('the Road keeps its shape, what lies along it changes', () => {
  const a = createJourney(1), b = createJourney(2);
  assert.equal(a.road, b.road);
  assert.notDeepEqual(a.things, b.things);
});

test('Fire never drains by itself', () => {
  const j = emptyJourney();
  j.cart.camped = true; // so that the Bearer stays in the light
  hold(j, 60);
  assert.equal(j.load + j.bearer.torch, j.village.startLoad + CFG.TORCH_MAX);
});

test('a heavy Load slows the Cart, most of all uphill', () => {
  const flat = 0, climb = 540;
  const loss = (x: number) => 1 - cartSpeedAt(ASHFORD.road, x, 60) / cartSpeedAt(ASHFORD.road, x, 5);
  assert.ok(loss(flat) > 0.1);
  assert.ok(loss(climb) > loss(flat) + 0.05);
});

test('a heavier Load means at least as many Nights', () => {
  const nights = (load: number) => { const j = emptyJourney(); j.load = load; return forecast(j).nights; };
  assert.ok(nights(60) > nights(2));
});

test('the light reaches further from High ground than from a Hollow', () => {
  const at = (x: number) => { const j = emptyJourney(); j.cart.x = x; return lightRadius(j); };
  assert.equal(groundAt(ASHFORD.road, 1330), 'high');
  assert.equal(groundAt(ASHFORD.road, 1540), 'hollow');
  assert.ok(at(1330) > at(1540) + 30);
});

test('the Cart stands still at Night and moves on at dawn', () => {
  const j = emptyJourney();
  j.clock = CFG.DAY - 0.5;
  assert.ok(has(hold(j, 1), 'nightfall'));
  j.waveIn = Infinity;
  const x = j.cart.x;
  hold(j, 20);
  assert.equal(j.cart.x, x);
  j.clock = CFG.NIGHT - 0.5;
  spawnShade(j, 'prowler', x + 200);
  assert.ok(has(hold(j, 2), 'dawn'));
  assert.equal(j.shades.length, 0);
  assert.equal(j.day, 2);
  assert.ok(j.cart.x > x);
});

test('waves come from both sides', () => {
  const j = emptyJourney();
  j.phase = 'night';
  hold(j, 1);
  assert.ok(j.shades.some((s) => s.x < j.cart.x) && j.shades.some((s) => s.x > j.cart.x));
});

test('Ashford sets out with 20 Fire', () => {
  assert.equal(createJourney(1, ASHFORD).load, 20);
});

test('in Ashford one Brute comes on the third Night, and none on the others', () => {
  const sides = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const j = emptyJourney(seed), brutes = new Map<number, { night: number; clock: number }>();
    j.cart.camped = true;
    while (j.day <= 5) {
      j.load = 500; // enough to outlast every Night
      if (j.phase === 'day') j.clock = Math.max(j.clock, CFG.DAY - 1);
      step(j, NO_INPUT);
      for (const s of j.shades) {
        if (s.kind !== 'brute' || brutes.has(s.id)) continue;
        brutes.set(s.id, { night: j.day, clock: j.clock });
        sides.add(Math.sign(s.x - j.cart.x));
      }
    }
    const came = [...brutes.values()];
    assert.deepEqual(came.map((b) => b.night), [3], `seed ${seed}`);
    assert.ok(Math.abs(came[0].clock - 40) < 0.1);
  }
  assert.equal(sides.size, 2, 'it can come from either side');
});

test('the Journey is lost when Shades take the last Fire', () => {
  const j = emptyJourney();
  j.load = 2;
  j.bearer.x = 500;
  j.phase = 'night';
  j.waveIn = Infinity;
  spawnShade(j, 'prowler', j.cart.x + 10);
  assert.ok(has(hold(j, 6), 'lost'));
  assert.equal(j.outcome, 'lost');
});

test('the Journey succeeds when the Cart reaches the Village with any Fire', () => {
  const j = emptyJourney();
  j.cart.x = j.road.length - 5;
  j.load = 1;
  assert.ok(has(hold(j, 3), 'arrived'));
});

test('a Thief flees with its loot and drops it when killed', () => {
  const j = emptyJourney();
  j.phase = 'night';
  j.waveIn = Infinity;
  spawnShade(j, 'thief', j.cart.x - 14);
  hold(j, 0.7);
  const thief = j.shades[0];
  assert.equal(thief.loot, CFG.SHADES.thief.steal);
  assert.equal(thief.face, -1);
  const x = thief.x;
  hold(j, 0.5);
  assert.ok(thief.x < x);
  const load = j.load;
  j.bearer.x = thief.x + 40;
  hold(j, 0.05, { move: -1 });
  hold(j, 1, { throw: true });
  assert.equal(j.shades.length, 0);
  const ember = j.things.find((t) => t.kind === 'ember');
  assert.ok(ember && ember.kind === 'ember' && ember.fire === CFG.SHADES.thief.steal);
  assert.ok(j.load <= load);
});
