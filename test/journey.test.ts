import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecast, lightRadius } from '../src/sim/cart.ts';
import { CFG } from '../src/sim/config.ts';
import { IMPROVEMENT_IDS } from '../src/sim/improvements.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { cartSpeedAt, groundAt, heightAt, prominenceAt, slopeAt, type Ground, type Road } from '../src/sim/road.ts';
import { spawnShade } from '../src/sim/shades.ts';
import { NO_INPUT, type ShadeKind } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

const { ashford: ASHFORD, hollowmere: HOLLOWMERE, cairnwick: CAIRNWICK } = VILLAGES;

/** Every tenth unit of a Road, up to the Village. */
const along = (road: Road): number[] => Array.from({ length: Math.floor(road.length / 10) }, (_, i) => i * 10);
/** The place of a Road where `measure` is largest. */
const most = (road: Road, measure: (x: number) => number): number => along(road).reduce((best, x) => (measure(x) > measure(best) ? x : best));
/** How much of a Road is of the given kind, from 0 to 1. */
const share = (road: Road, ground: Ground): number => along(road).filter((x) => groundAt(road, x) === ground).length / along(road).length;

interface Seen { kind: ShadeKind; night: number; clock: number; side: number }
/** Every Shade that comes out of the dark during the first Nights, to a Caravan that only waits. */
function shadesSeen(village: Village, seed: number, nights: number): Seen[] {
  const j = emptyJourney(village, seed), seen = new Map<number, Seen>();
  j.cart.camped = true;
  while (j.day <= nights) {
    j.load = 500; // enough to outlast every Night
    if (j.phase === 'day') j.clock = Math.max(j.clock, CFG.DAY - 1);
    step(j, NO_INPUT);
    for (const s of j.shades) {
      if (!seen.has(s.id)) seen.set(s.id, { kind: s.kind, night: j.day, clock: j.clock, side: Math.sign(s.x - j.cart.x) });
    }
  }
  return [...seen.values()];
}

testEachVillage('all Fire is accounted for: gathered = Load + Torch + losses', (village) => {
  for (const [improvements, torch] of [[[], 8], [IMPROVEMENT_IDS, 11]] as const) for (const name of ['skilled', 'never spends', 'does nothing']) {
    for (let seed = 1; seed <= 4; seed++) {
      const j = createJourney(seed, village, improvements), bot = createBot(STYLES[name]);
      while (j.outcome === 'travelling' && j.time < 3600) step(j, bot(j));
      const lost = Object.values(j.losses).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(j.gathered - (j.load + j.bearer.torch + lost)) < 1e-6, `${name}, seed ${seed}, ${improvements.length} Improvements`);
      assert.ok(j.load >= 0 && j.bearer.torch >= 0 && j.bearer.torch <= torch + 1e-6);
      assert.notEqual(j.outcome, 'travelling');
    }
  }
});

testEachVillage('the same seed and the same input give the same Journey', (village) => {
  const play = () => {
    const j = createJourney(42, village), bot = createBot(STYLES.average);
    for (let i = 0; i < 60 * 240; i++) step(j, bot(j));
    return JSON.stringify(j);
  };
  assert.equal(play(), play());
});

testEachVillage('the Road keeps its shape, what lies along it changes', (village) => {
  const a = createJourney(1, village), b = createJourney(2, village);
  assert.equal(a.road, b.road);
  assert.notDeepEqual(a.things, b.things);
});

testEachVillage('Fire never drains by itself, except under the Rain', (village) => {
  const j = emptyJourney(village); // where no Rain is due
  j.cart.camped = true; // so that the Bearer stays in the light
  hold(j, 60);
  assert.equal(j.load + j.bearer.torch, j.village.startLoad + CFG.TORCH_MAX);
});

testEachVillage('a heavy Load slows the Cart, most of all uphill', ({ road }) => {
  const flat = 0, climb = most(road, (x) => slopeAt(road, x));
  const loss = (x: number) => 1 - cartSpeedAt(road, x, 60) / cartSpeedAt(road, x, 5);
  assert.ok(loss(flat) > 0.1);
  assert.ok(loss(climb) > loss(flat) + 0.05);
});

testEachVillage('a heavier Load means at least as many Nights', (village) => {
  const nights = (load: number) => { const j = emptyJourney(village); j.load = load; return forecast(j).nights; };
  assert.ok(nights(60) > nights(2));
});

testEachVillage('the light reaches further from High ground than from a Hollow', (village) => {
  const { road } = village, top = most(road, (x) => prominenceAt(road, x)), bottom = most(road, (x) => -prominenceAt(road, x));
  const at = (x: number) => { const j = emptyJourney(village); j.cart.x = x; return lightRadius(j); };
  assert.equal(groundAt(road, top), 'high');
  assert.equal(groundAt(road, bottom), 'hollow');
  assert.ok(at(top) > at(bottom) + 30);
});

testEachVillage('the Cart stands still at Night and moves on at dawn', (village) => {
  const j = emptyJourney(village);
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

testEachVillage('waves come from both sides', (village) => {
  const j = emptyJourney(village);
  j.phase = 'night';
  hold(j, 1);
  assert.ok(j.shades.some((s) => s.x < j.cart.x) && j.shades.some((s) => s.x > j.cart.x));
});

test('Ashford sets out with 19 Fire', () => {
  assert.equal(createJourney(1, ASHFORD).load, 19);
});

test('in Ashford one Brute comes on the third Night, and none on the others', () => {
  const sides = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const brutes = shadesSeen(ASHFORD, seed, 5).filter((s) => s.kind === 'brute');
    assert.deepEqual(brutes.map((b) => b.night), [3], `seed ${seed}`);
    assert.ok(Math.abs(brutes[0].clock - 40) < 0.1);
    sides.add(brutes[0].side);
  }
  assert.equal(sides.size, 2, 'it can come from either side');
});

test('all four kinds of Shades come to Hollowmere, and Brutes on every Night', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const came = shadesSeen(HOLLOWMERE, seed, 3);
    assert.deepEqual([...new Set(came.map((s) => s.kind))].sort(), ['brute', 'prowler', 'thief']);
    assert.deepEqual([...new Set(came.filter((s) => s.kind === 'brute').map((s) => s.night))].sort(), [1, 2, 3], `seed ${seed}`);
    assert.ok(createJourney(seed, HOLLOWMERE).things.some((t) => t.kind === 'lurker'), 'Lurkers wait along the Road');
  }
});

test('in Cairnwick a Hurler comes alone on the first Night, and in the waves of the others; elsewhere none comes', () => {
  let first = 0, later = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const hurlers = shadesSeen(CAIRNWICK, seed, 3).filter((s) => s.kind === 'hurler'), [alone, ...others] = hurlers;
    assert.equal(alone.night, 1, `seed ${seed}`);
    assert.ok(others.every((s) => s.night > 1), `seed ${seed}: only one on the first Night`);
    first++;
    later += others.length;
    for (const village of [ASHFORD, HOLLOWMERE]) assert.ok(shadesSeen(village, seed, 5).every((s) => s.kind !== 'hurler'), village.name);
  }
  assert.ok(later > 2 * first, `${later} in the later Nights`);
});

test("Cairnwick's Road climbs to a pass that is its only High ground, with level terraces on the way, two ledges beyond it and no deep Hollow", () => {
  const { road } = CAIRNWICK, places = along(road), top = most(road, (x) => heightAt(road, x)), high = places.filter((x) => groundAt(road, x) === 'high');
  assert.ok(Math.abs(heightAt(road, top) - 200) < 10);
  assert.ok(top > road.length / 2, 'the climb is the longer part');
  assert.ok(high.includes(top) && high.at(-1)! - high[0] === (high.length - 1) * 10, `one stretch around the top: ${high}`);
  assert.ok(Math.min(...places.map((x) => prominenceAt(road, x))) > -12);
  const flat = (x: number): boolean => Math.abs(slopeAt(road, x)) < 0.06;
  const terraces = places.filter((x) => x > 200 && x < high[0] && flat(x) && !flat(x - 10));
  assert.ok(terraces.length === 2 || terraces.length === 3, `terraces from ${terraces}`);
  const ledges = places.filter((x) => x > high.at(-1)! && x < road.length - 50 && flat(x) && !flat(x - 10));
  assert.equal(ledges.length, 2, `ledges from ${ledges}`);
  for (const at of road.shelters) for (let x = at - CFG.RAIN.SHELTER; x <= at + CFG.RAIN.SHELTER; x++) assert.ok(flat(x) && groundAt(road, x) === 'level', `the Shelter at ${at}`);
});

test("Hollowmere's Road has longer climbs, deeper Hollows and less High ground than Ashford's", () => {
  const deepest = (road: Road) => Math.max(...along(road).map((x) => -prominenceAt(road, x)));
  const longestClimb = (road: Road) => {
    let longest = 0, from = 0;
    for (const x of along(road)) {
      if (slopeAt(road, x) <= 0) from = x;
      longest = Math.max(longest, x - from);
    }
    return longest;
  };
  assert.ok(longestClimb(HOLLOWMERE.road) > 1.5 * longestClimb(ASHFORD.road));
  assert.ok(deepest(HOLLOWMERE.road) > deepest(ASHFORD.road));
  assert.ok(share(HOLLOWMERE.road, 'high') < share(ASHFORD.road, 'high') / 2);
  assert.ok(share(HOLLOWMERE.road, 'high') > 0, 'little, not none');
});

testEachVillage('the Journey is lost when Shades take the last Fire', (village) => {
  const j = emptyJourney(village);
  j.load = 2;
  j.bearer.x = 500;
  j.phase = 'night';
  j.waveIn = Infinity;
  spawnShade(j, 'prowler', j.cart.x + 10);
  assert.ok(has(hold(j, 6), 'lost'));
  assert.equal(j.outcome, 'lost');
});

testEachVillage('the Journey succeeds when the Cart reaches the Village with any Fire', (village) => {
  const j = emptyJourney(village);
  j.cart.x = j.road.length - 5;
  j.load = 1;
  assert.ok(has(hold(j, 3), 'arrived'));
});

testEachVillage('a Thief flees with its loot and drops it when killed', (village) => {
  const j = emptyJourney(village);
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
