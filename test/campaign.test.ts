import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buy, chooseCompanion, companionsOf, createCampaign, fireToSpend, improvementsOf, recordJourney, VILLAGE_IDS, villagesOf, type Campaign, type VillageId } from '../src/sim/campaign.ts';
import { createJourney } from '../src/sim/journey.ts';
import { IMPROVEMENT_IDS } from '../src/sim/improvements.ts';
import type { Journey } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { testEachVillage } from './helpers.ts';

/** Plays no Journey: only says how it ended, and with how much Fire on the Cart. */
function end(c: Campaign, id: VillageId, outcome: Journey['outcome'], load: number): void {
  recordJourney(c, id, { ...createJourney(1, VILLAGES[id]), outcome, load });
}
const idOf = (village: Village): VillageId => VILLAGE_IDS.find((id) => VILLAGES[id] === village)!;
const openVillages = (c: Campaign): string[] => villagesOf(c).filter((v) => v.open).map((v) => v.name);

test('a new Campaign shows three Villages and only Ashford is open', () => {
  const c = createCampaign();
  assert.deepEqual(villagesOf(c).map((v) => v.name), ['Ashford', 'Hollowmere', 'Cairnwick']);
  assert.deepEqual(openVillages(c), ['Ashford']);
});

test('relighting Ashford opens Hollowmere', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  assert.deepEqual(openVillages(c), ['Ashford', 'Hollowmere']);
});

test('a Village relit with less than one whole Fire is relit all the same', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 0.4);
  assert.deepEqual(openVillages(c), ['Ashford', 'Hollowmere']);
});

test('relighting Hollowmere opens Cairnwick, the last of the chain', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  end(c, 'hollowmere', 'arrived', 9);
  assert.deepEqual(openVillages(c), ['Ashford', 'Hollowmere', 'Cairnwick']);
  end(c, 'cairnwick', 'arrived', 7);
  assert.ok(villagesOf(c).every((v) => v.open && v.lit), 'no closed Village is left');
  assert.equal(villagesOf(c).length, VILLAGE_IDS.length);
});

testEachVillage('only a better result replaces the previous one', (village) => {
  const c = createCampaign(), id = idOf(village);
  end(c, id, 'arrived', 16.7);
  assert.equal(c.best[id], 16);
  end(c, id, 'arrived', 12);
  assert.equal(c.best[id], 16);
  end(c, id, 'arrived', 21);
  assert.equal(c.best[id], 21);
});

testEachVillage('a Journey that is lost or given up changes nothing', (village) => {
  const c = createCampaign(), id = idOf(village);
  end(c, id, 'lost', 0);
  end(c, id, 'travelling', 30);
  assert.deepEqual(c, createCampaign());
  end(c, id, 'arrived', 16);
  end(c, id, 'lost', 0);
  assert.equal(c.best[id], 16);
});

testEachVillage('a Village that is lit is open, whatever became of the one before', (village) => {
  const c = createCampaign();
  end(c, idOf(village), 'arrived', 9);
  const seen = villagesOf(c).find((v) => v.name === village.name)!;
  assert.equal(seen.lit, true);
  assert.equal(seen.open, true);
});

test('the Fire to spend is the best result of each Village, added up', () => {
  const c = createCampaign();
  assert.equal(fireToSpend(c), 0);
  end(c, 'ashford', 'arrived', 16);
  end(c, 'hollowmere', 'arrived', 9);
  end(c, 'ashford', 'arrived', 18); // only the difference is gained
  end(c, 'hollowmere', 'arrived', 4);
  assert.equal(fireToSpend(c), 27);
});

/** What the screen offers: [name, price, already owned, can be bought now]. */
const offers = (c: Campaign) => improvementsOf(c).map((i) => [i.name, i.price, i.owned, i.buyable]);

test('buying an Improvement lowers the Fire to spend by its price', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 20);
  assert.deepEqual(offers(c), [['Sturdier barricades', 6, false, true], ['Larger Torch', 4, false, true], ['Lamplighters', 6, false, true], ['Companion', 10, false, true]]);
  assert.equal(buy(c, 'torch'), true);
  assert.equal(fireToSpend(c), 16);
  assert.deepEqual(offers(c), [['Sturdier barricades', 6, false, true], ['Larger Torch', 4, true, false], ['Lamplighters', 6, false, true], ['Companion', 10, false, true]]);
});

test('a purchase that costs too much is refused, one that takes the last Fire is not', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 5);
  assert.equal(improvementsOf(c)[0].buyable, false);
  assert.equal(buy(c, 'barricades'), false);
  assert.deepEqual(c.improvements, []);
  assert.equal(fireToSpend(c), 5);
  end(c, 'ashford', 'arrived', 6);
  assert.equal(buy(c, 'barricades'), true);
  assert.equal(fireToSpend(c), 0);
});

test('an Improvement already owned cannot be bought again', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 40);
  buy(c, 'torch');
  assert.equal(buy(c, 'torch'), false);
  assert.deepEqual(c.improvements, ['torch']);
  assert.equal(fireToSpend(c), 36);
});

test('after a purchase a better result still adds just the difference', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  buy(c, 'torch');
  end(c, 'ashford', 'arrived', 19);
  assert.equal(fireToSpend(c), 15);
});

test('the Fire to spend is never below zero, even if the prices have gone up since', () => {
  const c = { ...createCampaign(), improvements: [...IMPROVEMENT_IDS] };
  assert.equal(fireToSpend(c), 0);
});

test('with the 22 Fire of an average player, either of the two later Improvements can be bought with two others, and even both with a third', () => {
  for (const wanted of [['wheels', 'companion', 'barricades'], ['throw', 'companion', 'torch'], ['wheels', 'throw', 'lamplighters']] as const) {
    const c = createCampaign();
    end(c, 'ashford', 'arrived', 15);
    end(c, 'hollowmere', 'arrived', 7);
    for (const id of wanted) assert.equal(buy(c, id), true, `${id} of ${wanted}`);
  }
});

test('Better wheels and Stronger Throw are neither shown nor sold until Hollowmere is relit', () => {
  const names = (c: Campaign) => improvementsOf(c).map((i) => i.name), first = ['Sturdier barricades', 'Larger Torch', 'Lamplighters', 'Companion'];
  const c = createCampaign();
  assert.deepEqual(names(c), first);
  end(c, 'ashford', 'arrived', 100);
  end(c, 'hollowmere', 'lost', 0);
  assert.deepEqual(names(c), first);
  for (const id of ['wheels', 'throw'] as const) assert.equal(buy(c, id), false);
  assert.deepEqual([c.improvements, fireToSpend(c)], [[], 100]);
  end(c, 'hollowmere', 'arrived', 0); // relit, however little Fire arrives
  assert.deepEqual(names(c), [...first, 'Better wheels', 'Stronger Throw']);
  for (const id of ['wheels', 'throw'] as const) assert.equal(buy(c, id), true);
  assert.deepEqual(c.improvements, ['wheels', 'throw']);
});

/** What the screen offers: [kind, chosen]. */
const companions = (c: Campaign) => companionsOf(c).map((o) => [o.kind, o.chosen]);

test('there is no Companion to choose until its Improvement is bought', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  assert.deepEqual(companions(c), []);
  assert.equal(chooseCompanion(c, 'slinger'), false);
  buy(c, 'companion');
  assert.deepEqual(companions(c), [['guard', true], ['slinger', false]]);
});

test('the Companion can be changed before every Journey, at no cost', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  buy(c, 'companion');
  assert.equal(chooseCompanion(c, 'slinger'), true);
  assert.deepEqual(companions(c), [['guard', false], ['slinger', true]]);
  assert.equal(chooseCompanion(c, 'guard'), true);
  assert.deepEqual(companions(c), [['guard', true], ['slinger', false]]);
  assert.equal(fireToSpend(c), 6);
});

test('a Lamplighter can be chosen as the Companion once its Improvement is bought', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  buy(c, 'companion');
  assert.equal(chooseCompanion(c, 'lamplighter'), false);
  assert.equal(c.companion, 'guard');
  buy(c, 'lamplighters');
  assert.equal(chooseCompanion(c, 'lamplighter'), true);
  assert.deepEqual(companions(c), [['guard', false], ['slinger', false], ['lamplighter', true]]);
});

test('every kind of Wanderer met along the Road can be chosen as a Companion', () => {
  const c = createCampaign();
  end(c, 'ashford', 'arrived', 16);
  buy(c, 'companion');
  buy(c, 'lamplighters');
  const met = new Set(createJourney(1, VILLAGES.ashford, c.improvements).things.flatMap((t) => (t.kind === 'wanderer' ? [t.follower] : [])));
  assert.deepEqual(companionsOf(c).map((o) => o.kind).sort(), [...met].sort());
});
