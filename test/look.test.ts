import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boltOf, dropsOf, farOf, lookOf, wetOf, windOf, type Look } from '../src/render/look.ts';
import { placeOf } from '../src/render/places.ts';
import { CFG } from '../src/sim/config.ts';
import { SIGN } from '../src/sim/rain.ts';
import { random } from '../src/sim/shades.ts';
import type { Journey } from '../src/sim/types.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { emptyJourney, testEachVillage } from './helpers.ts';

const DAYS = [1, 2, 3, 4]; // enough to see every sky, whatever the first one is
const brightness = (c: number[]): number => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2];
const at = (j: Journey, day: number, phase: Journey['phase'], clock: number): Look => lookOf({ ...j, day, phase, clock });

testEachVillage('Day is daylight, with no moon, under every sky', (village) => {
  const j = emptyJourney(village), night = at(j, 1, 'night', CFG.NIGHT / 2);
  for (const day of DAYS) {
    for (let clock = 10; clock < CFG.DAY - 26; clock += 5) {
      const look = at(j, day, 'day', clock);
      assert.equal(look.moon[0], 0);
      assert.ok(brightness(look.ambient) > 6 * brightness(night.ambient));
      assert.ok(brightness(look.low) > 10 * brightness(night.low));
    }
  }
});

testEachVillage('the light never jumps when Night falls or ends', (village) => {
  const j = emptyJourney(village);
  const same = (a: Look, b: Look): void => {
    for (const k of Object.keys(a) as (keyof Look)[]) a[k].forEach((v, i) => assert.ok(Math.abs(v - b[k][i]) < 0.02 * Math.max(1, v), `${k}: ${v} and ${b[k][i]}`));
  };
  same(at(j, 1, 'day', CFG.DAY), at(j, 1, 'night', 0));
  same(at(j, 1, 'night', CFG.NIGHT), at(j, 2, 'day', 0));
});

/** The same Journey this many seconds after a Rain has started to fall. */
const rained = (j: Journey, since: number): Journey => ({ ...j, rains: [1000], time: 1000 + since });

testEachVillage('a rainy Day is still daylight, with no moon and no sun', (village) => {
  const dry = emptyJourney(village), night = at(dry, 1, 'night', CFG.NIGHT / 2);
  for (const day of DAYS) for (const since of [0, 1, CFG.RAIN.LASTS / 2, CFG.RAIN.LASTS]) {
    const look = at(rained(dry, since), day, 'day', 40);
    assert.equal(look.moon[0], 0);
    assert.equal(look.disc[0], 0);
    assert.ok(brightness(look.ambient) > 6 * brightness(night.ambient));
    assert.ok(brightness(look.low) > 10 * brightness(night.low));
    assert.ok(brightness(look.low) < 0.9 * brightness(at(dry, day, 'day', 40).low), 'the sky has closed');
  }
});

testEachVillage('the sky closes and opens without a jump, and before and after a Rain it is as usual', (village) => {
  const { WARNING, LASTS } = CFG.RAIN, dry = emptyJourney(village), step = 1 / 60;
  for (const [day, phase, clock] of [[1, 'day', 40], [2, 'day', 40], [3, 'day', 40], [1, 'day', CFG.DAY - 5], [1, 'night', 50]] as const) {
    const look = (since: number): Look => at(rained(dry, since), day, phase, clock), usual = at(dry, day, phase, clock);
    assert.deepEqual(look(-WARNING - 1), usual);
    assert.deepEqual(look(LASTS + 60), usual);
    assert.ok(look(-WARNING / 2).top[0] < usual.top[0], 'the warning is seen in the sky');
    let before = look(-WARNING - 1);
    for (let since = -WARNING - 1; since < LASTS + 60; since += step) {
      const now = look(since);
      for (const k of Object.keys(now) as (keyof Look)[]) now[k].forEach((v, i) => assert.ok(Math.abs(v - before[k][i]) < 0.02, `${k} at ${since}`));
      before = now;
    }
  }
});

test('no drop falls in the warning, and all of them once the Rain takes Fire', () => {
  const j = emptyJourney(VILLAGES.hollowmere), { WARNING, LASTS } = CFG.RAIN, drops = (since: number): number => dropsOf(rained(j, since));
  assert.equal(dropsOf(j), 0);
  for (let since = -WARNING - 1; since <= 0; since += 0.25) assert.equal(drops(since), 0, String(since));
  for (let since = 1; since <= LASTS; since++) assert.equal(drops(since), 1);
  assert.equal(drops(LASTS + 5), 0);
});

test('the Rain in the distance comes nearer through the whole warning, and is here when it falls', () => {
  const j = emptyJourney(VILLAGES.hollowmere), { WARNING, LASTS } = CFG.RAIN, far = (since: number): number => farOf(rained(j, since));
  assert.equal(farOf(j), 0);
  assert.equal(far(-WARNING), 0);
  for (let since = -WARNING + 2; since <= 0; since++) assert.ok(far(since) > far(since - 1), String(since));
  assert.equal(far(0), 1);
  assert.equal(far(LASTS + 10), 0);
});

test('lightning strikes every 5 seconds after the sign, and the last time as the Rain begins', () => {
  const j = emptyJourney(VILLAGES.hollowmere), { WARNING, LASTS } = CFG.RAIN, strikes: number[] = [];
  let before = 0;
  for (let i = -WARNING * 60 - 60; i < (LASTS + 20) * 60; i++) {
    const [power] = boltOf(rained(j, i / 60));
    if (power > 0 && before === 0) strikes.push(Math.round(i / 60));
    before = power;
  }
  assert.deepEqual(strikes, [-15, -10, -5, 0]);
  assert.ok(strikes[0] >= SIGN - WARNING);
  assert.deepEqual(boltOf(j), [0, 0]);
});

test('the wind rises at once in the warning, never jumps, and is gone after the Rain', () => {
  const j = emptyJourney(VILLAGES.hollowmere), { WARNING, LASTS } = CFG.RAIN, wind = (since: number): number => windOf(rained(j, since));
  assert.equal(windOf(j), 0);
  assert.equal(wind(-WARNING - 1), 0);
  for (let since = -WARNING + 4; since <= 0; since++) assert.equal(wind(since), 1);
  assert.ok(wind(LASTS / 2) > 0 && wind(LASTS / 2) < 1);
  assert.equal(wind(LASTS + 10), 0);
  for (let since = -WARNING - 1; since < LASTS + 10; since += 1 / 60) assert.ok(Math.abs(wind(since + 1 / 60) - wind(since)) < 0.02, String(since));
});

test('the Road is dry without Rain, soaked under it, and dries little by little', () => {
  const j = emptyJourney(VILLAGES.hollowmere), { WARNING, LASTS } = CFG.RAIN, wet = (since: number): number => wetOf(rained(j, since));
  assert.equal(wetOf(j), 0);
  assert.equal(wet(-WARNING - 1), 0);
  assert.equal(wet(LASTS / 2), 1);
  assert.ok(wet(LASTS + 10) > 0.5, 'still wet just after');
  assert.equal(wet(LASTS + 60), 0);
  for (let since = -WARNING - 1; since < LASTS + 60; since += 1 / 60) assert.ok(Math.abs(wet(since + 1 / 60) - wet(since)) < 0.02, String(since));
});

testEachVillage('the sky of a Day stays the same when the rules use chance', (village) => {
  for (let seed = 1; seed <= 10; seed++) {
    const j = emptyJourney(village, seed);
    for (const day of DAYS) {
      const before = at(j, day, 'day', 30);
      for (let draw = 1; draw <= 10; draw++) {
        random(j);
        assert.deepEqual(at(j, day, 'day', 30), before, `seed ${seed}, Day ${day}, draw ${draw}`);
      }
    }
  }
});

testEachVillage('Journeys start under different skies, and Days follow each other in the order of the place', (village) => {
  const near = (a: Look, b: Look): boolean => (Object.keys(a) as (keyof Look)[]).every((k) => a[k].every((v, i) => Math.abs(v - b[k][i]) < 1e-9));
  const { days } = placeOf(village), starts = new Set<number>();
  for (let seed = 1; seed <= 30; seed++) {
    const j = emptyJourney(village, seed), seen = days.map((_, i) => at(j, i + 1, 'day', 30));
    const start = days.findIndex((_, s) => seen.every((look, i) => near(look, days[(s + i) % days.length])));
    assert.notEqual(start, -1, `seed ${seed}`);
    starts.add(start);
  }
  assert.equal(starts.size, days.length);
});

test('each Village has a light of its own, by Day and at Night', () => {
  const all = Object.values(VILLAGES).map((v) => emptyJourney(v));
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) {
    assert.notDeepEqual(at(a, 1, 'night', 50), at(b, 1, 'night', 50));
    for (const one of DAYS) for (const other of DAYS) assert.notDeepEqual(at(a, one, 'day', 40), at(b, other, 'day', 40), `${a.village.name} and ${b.village.name}`);
  }
});
