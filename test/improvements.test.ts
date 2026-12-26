import assert from 'node:assert/strict';
import { CFG } from '../src/sim/config.ts';
import { FOLLOWER_KINDS } from '../src/sim/followers.ts';
import { IMPROVEMENT_IDS, type ImprovementId } from '../src/sim/improvements.ts';
import { createJourney } from '../src/sim/journey.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { FollowerKind } from '../src/sim/types.ts';
import type { Village } from '../src/sim/villages.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

testEachVillage('the larger Torch holds 11 Fire instead of 8, and is full when the Journey starts', (village) => {
  assert.equal(createJourney(1, village).bearer.torch, 8);
  const j = emptyJourney(village, 1, ['torch']);
  assert.equal(j.bearer.torch, 11);
  j.bearer.torch = 2;
  j.cart.camped = true;
  j.bearer.x = j.cart.x;
  hold(j, 10);
  assert.ok(Math.abs(j.bearer.torch - 11) < 1e-6);
  assert.ok(Math.abs(j.load - (village.startLoad - 9)) < 1e-6, 'the rest comes from the Load');
});

/** A Night with a barricade just built on the right. */
function behindBarricade(village: Village, improvements: ImprovementId[]) {
  const j = emptyJourney(village, 1, improvements);
  j.phase = 'night';
  j.waveIn = Infinity;
  j.bearer.x = j.cart.x + CFG.BARRICADE.distance;
  hold(j, 1, { action: true });
  j.bearer.x = j.cart.x;
  return j;
}

testEachVillage('sturdier barricades take twice the blows', (village) => {
  const blows = (improvements: ImprovementId[]): number => {
    const j = behindBarricade(village, improvements);
    j.load = 500;
    j.clock = -1000; // a Night long enough
    spawnShade(j, 'prowler', j.barricades[0].x + 5);
    return hold(j, 60).filter((e) => e.type === 'barricadeHit' || e.type === 'barricadeBreaks').length;
  };
  assert.equal(blows([]), 22); // 110 hit points, 5 at a time
  assert.equal(blows(['barricades']), 44);
});

testEachVillage('a repair makes a sturdier barricade as good as new', (village) => {
  const j = behindBarricade(village, ['barricades']), [barricade] = j.barricades, whole = barricade.hp;
  barricade.hp = whole * 0.75; // more than an ordinary one has when new
  j.bearer.x = barricade.x;
  hold(j, 0.1);
  assert.ok(has(hold(j, 1, { action: true }), 'build'));
  assert.equal(barricade.hp, whole);
});

testEachVillage('Improvements are fixed when the Journey starts', (village) => {
  const owned: ImprovementId[] = [], j = emptyJourney(village, 1, owned);
  owned.push('torch');
  j.cart.camped = true;
  j.bearer.x = j.cart.x;
  hold(j, 5);
  assert.equal(j.bearer.torch, 8);
});

/** Who is with the Caravan at the very start. */
const settingOut = (village: Village, improvements: ImprovementId[], companion?: FollowerKind) =>
  createJourney(1, village, improvements, companion).followers.map((f) => f.kind);

testEachVillage('without the Companion Improvement every Journey starts alone, whoever was chosen', (village) => {
  assert.deepEqual(settingOut(village, []), []);
  assert.deepEqual(settingOut(village, ['barricades', 'torch'], 'slinger'), []);
});

testEachVillage('the Companion chosen is there from the first moment, and costs no Fire', (village) => {
  for (const kind of FOLLOWER_KINDS) {
    const j = createJourney(1, village, IMPROVEMENT_IDS, kind), alone = createJourney(1, village, IMPROVEMENT_IDS.filter((id) => id !== 'companion'));
    assert.deepEqual(j.followers.map((f) => f.kind), [kind]);
    assert.deepEqual([j.load, j.bearer.torch, j.gathered, j.losses], [alone.load, alone.bearer.torch, alone.gathered, alone.losses]);
    assert.deepEqual(j.things, alone.things, 'the Road offers the same as without it');
    const x = j.followers[0].x;
    hold(j, 0.1);
    assert.ok(Math.abs(j.followers[0].x - x) < 2, 'it is already in its place');
  }
});

testEachVillage('a Companion can die like any Follower', (village) => {
  const j = emptyJourney(village, 1, ['companion'], 'slinger');
  j.phase = 'night';
  j.waveIn = Infinity;
  j.load = 500;
  j.bearer.x = j.cart.x - 40;
  for (let i = 0; i < 3; i++) spawnShade(j, 'brute', j.followers[0].x + 5);
  assert.ok(has(hold(j, 20), 'followerDies'));
  assert.deepEqual(j.followers, []);
  assert.equal(j.tally.followersLost, 1);
});
