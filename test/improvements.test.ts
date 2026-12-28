import assert from 'node:assert/strict';
import { cartSpeed, forecast } from '../src/sim/cart.ts';
import { CFG, DT } from '../src/sim/config.ts';
import { FOLLOWER_KINDS } from '../src/sim/followers.ts';
import { IMPROVEMENT_IDS, type ImprovementId } from '../src/sim/improvements.ts';
import { createJourney } from '../src/sim/journey.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { FollowerKind, ShadeKind } from '../src/sim/types.ts';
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

/** A Road with a climb, a level stretch and a descent, all long. */
const hill = (village: Village): Village => ({ ...village, road: { length: 3000, points: [[0, 0], [1000, 200], [2000, 200], [3000, 0]], shelters: [] } });

testEachVillage('with Better wheels the Cart slows down less uphill, and only there', (village) => {
  const speeds = (x: number, load: number) => ([[], ['wheels']] as ImprovementId[][]).map((improvements) => {
    const j = emptyJourney(hill(village), 1, improvements);
    j.cart.x = x;
    j.load = load;
    return cartSpeed(j);
  });
  for (const load of [2, 20, 60]) {
    const [level] = speeds(1500, load), [usual, better] = speeds(500, load);
    assert.ok(better > usual * 1.05 && better < level, `${usual} uphill, ${better} with them, ${level} on level ground`);
    for (const x of [1500, 2500]) { const [without, with_] = speeds(x, load); assert.equal(with_, without); }
  }
});

testEachVillage('Better wheels take the Cart where the forecast says', (village) => {
  const j = emptyJourney(hill(village), 1, ['wheels']), { duskX } = forecast(j);
  j.bearer.x = -50; // away from the Cart, so that the Load stays as it is
  j.bearer.torch = 100; // and no Fall lightens it
  while (j.phase === 'day') hold(j, DT);
  assert.ok(duskX !== null && Math.abs(j.cart.x - duskX) < 1, `${j.cart.x}, not ${duskX}`);
});

testEachVillage('one Stronger Throw puts a Hurler down, at the cost of any Throw', (village) => {
  const thrown = (improvements: ImprovementId[], kind: ShadeKind) => {
    const j = emptyJourney({ ...village, loneShades: [] }, 1, improvements);
    j.phase = 'night';
    j.waveIn = Infinity;
    j.bearer.x = j.cart.x;
    j.bearer.face = 1;
    spawnShade(j, kind, j.cart.x + 130);
    hold(j, 1.2, { throw: true });
    return { left: j.shades.length, burnt: j.losses.moves };
  };
  assert.deepEqual(thrown([], 'hurler'), { left: 1, burnt: 0.8 });
  assert.deepEqual(thrown(['throw'], 'hurler'), { left: 0, burnt: 0.8 });
  assert.deepEqual(thrown(['throw'], 'brute'), { left: 1, burnt: 0.8 });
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
