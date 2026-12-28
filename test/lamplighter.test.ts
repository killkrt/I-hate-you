import assert from 'node:assert/strict';
import { CFG, DT } from '../src/sim/config.ts';
import type { ImprovementId } from '../src/sim/improvements.ts';
import { createJourney } from '../src/sim/journey.ts';
import { addFollower } from '../src/sim/followers.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { FollowerKind, Input, Journey, ShadeKind, Side } from '../src/sim/types.ts';
import type { Village } from '../src/sim/villages.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

/** The kinds of Wanderers that wait along the Road. */
const met = (village: Village, seed: number, improvements: ImprovementId[]): Set<FollowerKind> =>
  new Set(createJourney(seed, village, improvements).things.flatMap((t) => (t.kind === 'wanderer' ? [t.follower] : [])));

testEachVillage('Lamplighters are met on every Road once their Improvement is bought, and never before', (village) => {
  for (let seed = 1; seed <= 30; seed++) {
    assert.deepEqual([...met(village, seed, ['barricades', 'torch', 'companion'])].sort(), ['guard', 'slinger'], `seed ${seed}`);
    assert.deepEqual([...met(village, seed, ['lamplighters'])].sort(), ['guard', 'lamplighter', 'slinger'], `seed ${seed}`);
  }
});

testEachVillage('a Lamplighter can be the Companion only once its Improvement is bought', (village) => {
  const companion = (improvements: ImprovementId[]) => createJourney(1, village, improvements, 'lamplighter').followers.map((f) => f.kind);
  assert.deepEqual(companion(['lamplighters']), []);
  assert.deepEqual(companion(['companion']), ['guard'], 'the usual one comes instead');
  assert.deepEqual(companion(['companion', 'lamplighters']), ['lamplighter']);
});

/** A Night without waves, with this many Lamplighters in their places; the first stands on the right. */
function nightWith(village: Village, lamplighters: number): Journey {
  const j = emptyJourney(village);
  j.phase = 'night';
  j.waveIn = Infinity;
  j.clock = -1000; // a Night long enough
  j.load = 500;
  j.bearer.x = j.cart.x;
  for (let i = 0; i < lamplighters; i++) addFollower(j, 'lamplighter');
  return j;
}
const barricadeAt = (j: Journey, side: Side): number => j.cart.x + side * CFG.BARRICADE.distance;

testEachVillage('at Night a Lamplighter stands where the barricade of its side is, built or not', (village) => {
  const j = nightWith(village, 0);
  for (const from of [200, 210]) addFollower(j, 'lamplighter', j.cart.x + from);
  hold(j, 20);
  assert.deepEqual(j.followers.map((f) => f.x), [barricadeAt(j, 1), barricadeAt(j, -1)]);
  j.bearer.x = barricadeAt(j, 1);
  assert.ok(has(hold(j, 1, { action: true }), 'build'));
  assert.deepEqual(j.followers.map((f) => f.x), [barricadeAt(j, 1), barricadeAt(j, -1)]);
});

testEachVillage('when a Lamplighter dies the next one on its side takes its place at the barricade', (village) => {
  const j = nightWith(village, 3);
  assert.deepEqual(j.followers.map((f) => f.side), [1, -1, 1]);
  j.followers[0].hp = 0;
  hold(j, 2);
  assert.deepEqual(j.followers.map((f) => f.x), [barricadeAt(j, -1), barricadeAt(j, 1)]);
  addFollower(j, 'lamplighter');
  hold(j, 2);
  assert.equal(new Set(j.followers.map((f) => f.x)).size, 3, 'a new one stands behind, not in the same place');
});

testEachVillage('a Lamplighter does not fight', (village) => {
  const j = nightWith(village, 1);
  spawnShade(j, 'prowler', barricadeAt(j, 1) + 5);
  const events = hold(j, 5);
  assert.ok(has(events, 'followerHit') && !has(events, 'followerAttacks') && !has(events, 'shadeHit'));
});

testEachVillage('a barricade takes the blows for the Lamplighter beside it', (village) => {
  const j = nightWith(village, 1);
  j.barricades = [{ side: 1, x: barricadeAt(j, 1), hp: 20 }];
  spawnShade(j, 'prowler', barricadeAt(j, 1) + 30);
  const events = hold(j, 60), first = (type: string): number => events.findIndex((e) => e.type === type);
  assert.ok(first('barricadeBreaks') >= 0 && first('followerDies') >= 0);
  assert.ok(first('barricadeBreaks') < first('followerHit'));
});

/** How far a Shade walks in half a second, from a point just outside the barricade; with loot, it runs away. */
function pace(j: Journey, kind: ShadeKind, side: Side, loot = 0): number {
  const x = j.cart.x + side * 90;
  spawnShade(j, kind, x);
  const shade = j.shades.at(-1)!;
  if (loot) { shade.loot = loot; shade.face = side; }
  hold(j, 0.5);
  j.shades = [];
  return Math.abs(shade.x - x);
}

testEachVillage('Shades in the light of a Lamplighter move more slowly, a fleeing Thief included', (village) => {
  for (const [kind, loot] of [['prowler', 0], ['lurker', 0], ['thief', 0], ['brute', 0], ['thief', 3]] as const) {
    const free = pace(nightWith(village, 0), kind, 1, loot), slowed = pace(nightWith(village, 1), kind, 1, loot);
    assert.ok(free > 1, 'the Cart, whose light reaches here, slows nobody');
    assert.ok(slowed > 0 && slowed < 0.8 * free, `${kind}: ${slowed} instead of ${free}`);
  }
});

testEachVillage('a Lamplighter slows the Shades on its own side only', (village) => {
  const j = nightWith(village, 1);
  assert.equal(j.followers[0].side, 1);
  assert.equal(pace(j, 'prowler', -1), pace(nightWith(village, 0), 'prowler', -1));
});

testEachVillage('two lights on one side slow no more than one', (village) => {
  const two = nightWith(village, 3);
  assert.deepEqual(two.followers.map((f) => f.side), [1, -1, 1]);
  assert.equal(pace(two, 'prowler', 1), pace(nightWith(village, 1), 'prowler', 1));
});

/** What a Brute, just beyond the barricade on the right, loses to the first blow of whoever is there to hit it. */
function wound(j: Journey, input: Partial<Input> = {}): number {
  const { hp } = CFG.SHADES.brute;
  spawnShade(j, 'brute', barricadeAt(j, 1) + 20);
  const shade = j.shades.at(-1)!;
  for (let i = 0; i < 300 && shade.hp === hp; i++) hold(j, DT, input);
  return hp - shade.hp;
}

testEachVillage('Shades in the light of a Lamplighter are hurt more by every blow, whoever strikes it', (village) => {
  const { hurts } = CFG.LAMPLIGHT, near = (a: number, b: number, who: string): void => assert.ok(Math.abs(a - b) < 1e-9, `${who}: ${a} instead of ${b}`);
  assert.ok(hurts > 1);
  for (const [move, damage] of [['strike', CFG.STRIKE.damage], ['burst', CFG.BURST.damage], ['throw', CFG.THROW.damage]] as const) {
    const at = (j: Journey): Journey => { j.bearer.x = barricadeAt(j, 1); return j; };
    near(wound(at(nightWith(village, 0)), { [move]: true }), damage, `${move} in the dark`);
    near(wound(at(nightWith(village, 1)), { [move]: true }), damage * hurts, `${move} in the light`);
  }
  for (const kind of ['guard', 'slinger'] as const) {
    const beside = (j: Journey): Journey => { addFollower(j, kind, barricadeAt(j, 1)); j.followers.at(-1)!.side = 1; return j; };
    near(wound(beside(nightWith(village, 0))), CFG.FOLLOWERS[kind].damage, `${kind} in the dark`);
    near(wound(beside(nightWith(village, 1))), CFG.FOLLOWERS[kind].damage * hurts, `${kind} in the light`);
  }
});

testEachVillage('two lights on one side weaken Shades no more than one, and by Day none does', (village) => {
  const struck = (j: Journey): number => { j.bearer.x = barricadeAt(j, 1); return wound(j, { strike: true }); };
  assert.equal(struck(nightWith(village, 3)), struck(nightWith(village, 1)));
  const day = nightWith(village, 1);
  day.phase = 'day';
  day.cart.camped = true;
  assert.equal(struck(day), CFG.STRIKE.damage);
});

testEachVillage('by Day the light is out and slows nobody', (village) => {
  const day = (lamplighters: number): Journey => { const j = nightWith(village, lamplighters); j.phase = 'day'; j.cart.camped = true; return j; };
  assert.equal(pace(day(1), 'lurker', 1), pace(day(0), 'lurker', 1));
});

testEachVillage('the light goes out with the Lamplighter', (village) => {
  const j = nightWith(village, 1);
  j.followers[0].hp = 1;
  spawnShade(j, 'prowler', j.followers[0].x + 5);
  assert.ok(has(hold(j, 1), 'followerDies'));
  j.shades = [];
  assert.equal(pace(j, 'prowler', 1), pace(nightWith(village, 0), 'prowler', 1));
});

/** What the Torch loses in five seconds, standing at x. */
function burnt(j: Journey, x: number): number {
  j.load = 5; // a small light on the Cart
  j.bearer.x = x;
  j.bearer.torch = 5;
  hold(j, 5);
  return 5 - j.bearer.torch;
}

testEachVillage('the Torch does not burn down in the light of a Lamplighter, but does not refill there either', (village) => {
  const place = (j: Journey): number => barricadeAt(j, 1) + 40;
  const alone = nightWith(village, 0), beside = nightWith(village, 1), day = nightWith(village, 1);
  day.phase = 'day';
  day.cart.camped = true;
  assert.ok(burnt(alone, place(alone)) > 0.5, 'the light of the Cart does not reach here');
  assert.equal(burnt(beside, place(beside)), 0);
  assert.equal(beside.load, 5);
  assert.ok(burnt(day, place(day)) > 0.5, 'by Day the light is out');
  assert.ok(burnt(nightWith(village, 1), beside.cart.x + 200) > 0.5, 'nor does it reach everywhere');
});
