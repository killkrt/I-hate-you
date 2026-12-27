import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookOf, type Look } from '../src/render/look.ts';
import { placeOf } from '../src/render/places.ts';
import { CFG } from '../src/sim/config.ts';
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
  const [a, h] = [VILLAGES.ashford, VILLAGES.hollowmere].map((v) => emptyJourney(v));
  assert.notDeepEqual(at(a, 1, 'night', 50), at(h, 1, 'night', 50));
  for (const one of DAYS) for (const other of DAYS) assert.notDeepEqual(at(a, one, 'day', 40), at(h, other, 'day', 40));
});
