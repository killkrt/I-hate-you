import assert from 'node:assert/strict';
import { isTravelling } from '../src/sim/cart.ts';
import { CFG, DT } from '../src/sim/config.ts';
import { addFollower } from '../src/sim/followers.ts';
import { step } from '../src/sim/journey.ts';
import type { ImprovementId } from '../src/sim/improvements.ts';
import type { FollowerKind, GameEvent, Journey } from '../src/sim/types.ts';
import type { Village } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, has, testEachVillage } from './helpers.ts';

/** Lets the average player play for some seconds and returns everything that happened. */
function watch(j: Journey, seconds: number): GameEvent[] {
  const bot = createBot(STYLES.average), events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) { step(j, bot(j)); events.push(...j.events); }
  return events;
}

testEachVillage('the scripted player hires one Lamplighter for each side, and no more', (village) => {
  const hires = (lamplighters: number, follower: FollowerKind): boolean => {
    const j = emptyJourney(village, 1, ['lamplighters']);
    for (let i = 0; i < lamplighters; i++) addFollower(j, 'lamplighter');
    j.things = [{ id: j.nextId++, kind: 'wanderer', x: j.bearer.x + 30, follower }];
    return has(watch(j, 5), 'hire');
  };
  assert.equal(hires(0, 'lamplighter'), true);
  assert.equal(hires(1, 'lamplighter'), true);
  assert.equal(hires(2, 'lamplighter'), false, 'two lights on one side do not add up');
  assert.equal(hires(2, 'guard'), true);
});

testEachVillage('the scripted player does not think itself poorer for what a larger Torch holds', (village) => {
  const builds = (improvements: ImprovementId[], load: number): boolean => {
    const j = emptyJourney(village, 1, improvements);
    j.phase = 'night';
    j.waveIn = Infinity;
    j.load = load;
    return has(watch(j, 15), 'build');
  };
  assert.equal(builds([], 13), false);
  assert.equal(builds(['torch'], 13), true);
});

/** The skilled player with its Cart under a Shelter this many seconds after a Rain began, early in the Day; what it does in so many seconds. */
function shelteredAt(village: Village, rains: number[], seconds: number): { j: Journey; events: GameEvent[] } {
  const road = { length: 750, points: [[0, 0]] as const, shelters: [400] }; // short and flat, so that waiting spoils no Night
  const j = emptyJourney({ ...village, road }), bot = createBot(STYLES.skilled), events: GameEvent[] = [];
  j.rains = rains;
  j.load = 30; // enough to build barricades, if it wanted to
  j.cart.x = j.bearer.x = 400;
  for (let i = 0; i < Math.round(seconds / DT); i++) { step(j, bot(j)); events.push(...j.events); }
  return { j, events };
}

testEachVillage('the skilled player waits under a Shelter for the end of a Rain, builds nothing and goes on', (village) => {
  const { j, events } = shelteredAt(village, [0], CFG.RAIN.LASTS + 5);
  assert.deepEqual(events.flatMap((e) => (e.type === 'camp' ? [e.made] : [])), [true, false]);
  assert.equal(has(events, 'build'), false);
  assert.ok(j.losses.rain < 0.3, `it lost ${j.losses.rain}`);
  assert.ok(isTravelling(j));
});

testEachVillage('the skilled player does not stop under a Shelter without a Rain', (village) => {
  assert.equal(has(shelteredAt(village, [], 10).events, 'camp'), false);
  assert.equal(has(shelteredAt(village, [200], 10).events, 'camp'), false);
});
