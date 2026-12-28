import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVERY } from '../src/sim/chronicle.ts';
import { CFG } from '../src/sim/config.ts';
import { createJourney, deliveredFire, step } from '../src/sim/journey.ts';
import type { Journey } from '../src/sim/types.ts';
import { fateOfFire, loadOverTime, spansOf } from '../src/ui/chronicle.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, hold, testEachVillage } from './helpers.ts';

function played(j: Journey, style: string): Journey {
  const bot = createBot(STYLES[style]);
  while (j.outcome === 'travelling') step(j, bot(j));
  return j;
}

testEachVillage('what a finished Journey tells agrees with what happened, whether it arrived or was lost', (village) => {
  const outcomes = new Set<string>();
  for (const style of ['skilled', 'never fights']) for (let seed = 1; seed <= 4; seed++) {
    const j = played(createJourney(seed, village), style), { chronicle, tally } = j;
    outcomes.add(j.outcome);
    assert.equal(chronicle.falls.length, tally.falls);
    assert.equal(chronicle.followersLost.length, tally.followersLost);
    assert.equal(Object.values(chronicle.shades).reduce((a, b) => a + b, 0), tally.shades);

    const { total, parts } = fateOfFire(j);
    assert.equal(parts.reduce((sum, p) => sum + p.fire, 0), total, 'the parts add up to the whole');
    assert.equal(total, Math.round(j.gathered));
    assert.equal(parts.find((p) => p.fate === 'delivered')?.fire ?? 0, j.outcome === 'arrived' ? deliveredFire(j) : 0);
    assert.ok(parts.every((p) => Number.isInteger(p.fire) && p.fire > 0));

    const points = loadOverTime(j);
    assert.deepEqual(points.at(-1), [j.time, j.load]);
    assert.ok(points.every(([time], i) => i === 0 || time > points[i - 1][0]));
    const { nights, rains } = spansOf(j);
    assert.equal(nights.length, j.phase === 'night' ? j.day : j.day - 1);
    assert.ok([...nights, ...rains].every((s) => s.from < s.to && s.to <= j.time));
  }
  assert.ok(outcomes.size === 2, `only ${[...outcomes]}`);
});

test('the Load is noted at the start and at regular times', () => {
  const j = emptyJourney(VILLAGES.ashford);
  hold(j, EVERY * 5 + 0.5);
  assert.deepEqual(j.chronicle.load, Array(6).fill(VILLAGES.ashford.startLoad));
});

test('a Journey that ends during a Night or a Rain does not show the rest of it', () => {
  const j = emptyJourney(VILLAGES.hollowmere);
  Object.assign(j, { time: CFG.DAY + 10, rains: [CFG.DAY, CFG.DAY + 50] });
  assert.deepEqual(spansOf(j), { nights: [{ from: CFG.DAY, to: CFG.DAY + 10 }], rains: [{ from: CFG.DAY, to: CFG.DAY + 10 }] });
});
