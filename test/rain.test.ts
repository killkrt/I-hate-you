import atlas from '../src/art/atlas.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOf } from '../src/render/places.ts';
import { lightRadius } from '../src/sim/cart.ts';
import { CFG, DT } from '../src/sim/config.ts';
import { addFollower } from '../src/sim/followers.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { isRaining, justWarned } from '../src/sim/rain.ts';
import { groundAt } from '../src/sim/road.ts';
import type { Journey } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

const { MOST, LASTS, WARNING, LOAD, TORCH } = CFG.RAIN;
const SEEDS = Array.from({ length: 2000 }, (_, i) => i * 7919);
const near = (a: number, b: number, message?: string): void => assert.ok(Math.abs(a - b) < 0.01, `${message ?? ''} ${a} is not ${b}`);

/** A Journey in which it starts to rain at once, whatever the Village, and the Cart stands still. */
function rainyJourney(village: Village): Journey {
  const j = emptyJourney(village);
  j.rains = [0];
  j.cart.camped = true;
  return j;
}

test('it never rains in Ashford', () => {
  for (const seed of SEEDS) assert.deepEqual(createJourney(seed, VILLAGES.ashford).rains, []);
});

test('in Hollowmere it rains from none to three times, each as often as the others', () => {
  const times = [0, 0, 0, 0];
  for (const seed of SEEDS) times[createJourney(seed, VILLAGES.hollowmere).rains.length]++;
  assert.equal(times.length, MOST + 1);
  for (const n of times) assert.ok(Math.abs(n / SEEDS.length - 1 / (MOST + 1)) < 0.04, String(times));
});

test('in Cairnwick it rains when it would in Hollowmere', () => {
  for (const seed of SEEDS) assert.deepEqual(createJourney(seed, VILLAGES.cairnwick).rains, createJourney(seed, VILLAGES.hollowmere).rains);
});

test('no warning comes in the first seconds, a Rain ends before the warning of the next, and all fall within the usual length of a Journey', () => {
  const thirds = [0, 0, 0];
  for (const seed of SEEDS) {
    const { rains } = createJourney(seed, VILLAGES.hollowmere);
    rains.forEach((from, i) => {
      const dryFrom = i ? rains[i - 1] + LASTS : 10;
      assert.ok(from - WARNING >= dryFrom - 1e-6, `seed ${seed}: ${rains}`);
      assert.ok(from + LASTS <= CFG.RAIN.SPREAD + 1e-6, `seed ${seed}: ${rains}`);
      thirds[Math.floor((3 * from) / CFG.RAIN.SPREAD)]++;
    });
  }
  const all = thirds.reduce((a, b) => a + b);
  for (const n of thirds) assert.ok(n / all > 0.25, `spread over the whole Journey: ${thirds}`);
});

test('the same seed gives the same Rains, another one gives others', () => {
  const rains = (seed: number): number[] => createJourney(seed, VILLAGES.hollowmere).rains;
  for (const seed of SEEDS) assert.deepEqual(rains(seed), rains(seed));
  assert.ok(new Set(SEEDS.map((seed) => String(rains(seed)))).size > SEEDS.length / 2);
});

testEachVillage('the Rains change nothing of what lies along the Road, nor of the chance of the rest', (village) => {
  for (const seed of SEEDS.slice(0, 100)) {
    const wet = createJourney(seed, { ...village, rains: true }), dry = createJourney(seed, { ...village, rains: false });
    assert.deepEqual([wet.things, wet.seed, wet.nextId], [dry.things, dry.seed, dry.nextId]);
  }
});

testEachVillage('a whole Rain takes its Fire from the Load at a steady pace, and nothing before or after', (village) => {
  const j = rainyJourney(village), { load } = j, torch = j.bearer.torch;
  j.rains = [5];
  hold(j, 5 - 2 * DT);
  assert.equal(j.load, load);
  hold(j, LASTS / 2 + 2 * DT);
  near(j.load, load - LOAD / 2);
  hold(j, LASTS / 2 + 1);
  near(j.load, load - LOAD);
  near(j.losses.rain, LOAD);
  assert.equal(isRaining(j), false);
  assert.equal(j.bearer.torch, torch, 'beside the Cart the Torch is spared');
});

testEachVillage('the Rain goes on through nightfall and dawn', (village) => {
  for (const [phase, length] of [['day', CFG.DAY], ['night', CFG.NIGHT]] as const) {
    const j = rainyJourney(village), { load } = j;
    Object.assign(j, { phase, clock: length - LASTS / 2 });
    j.waveIn = Infinity;
    hold(j, LASTS, {}, (now) => { now.waveIn = Infinity; now.shades = []; });
    assert.notEqual(j.phase, phase);
    near(j.load, load - LOAD, phase);
  }
});

testEachVillage('the Rain leaves the last Fire on the Cart, and never adds any', (village) => {
  const j = rainyJourney(village);
  j.load = 1.5;
  hold(j, LASTS);
  assert.equal(j.load, 1);
  near(j.losses.rain, 0.5);
  assert.equal(j.outcome, 'travelling');
  const poor = rainyJourney(village);
  poor.load = 0.4; // what a theft can leave
  hold(poor, LASTS);
  assert.equal(poor.load, 0.4);
  assert.equal(poor.losses.rain, 0);
});

testEachVillage('outside the light the Rain makes the Torch burn down faster, and only the difference is its own loss', (village) => {
  const burnt = (rains: number[]): Journey => {
    const j = rainyJourney(village);
    j.rains = rains;
    j.bearer.x = j.cart.x + 400;
    hold(j, 10);
    return j;
  };
  const dry = burnt([]), wet = burnt([0]), usual = 10 * CFG.TORCH_DARK_DRAIN;
  near(CFG.TORCH_MAX - dry.bearer.torch, usual);
  near(CFG.TORCH_MAX - wet.bearer.torch, usual * TORCH);
  near(wet.losses.dark, usual);
  near(wet.losses.rain, usual * (TORCH - 1) + (LOAD * 10) / LASTS);
});

testEachVillage('under the Rain the light of the Cart and that of a Lamplighter still spare the Torch', (village) => {
  const j = rainyJourney(village);
  j.bearer.x = j.cart.x + lightRadius(j) - 10;
  j.bearer.torch = 5;
  hold(j, 5);
  assert.equal(j.bearer.torch, 5);

  const lamp = rainyJourney(village);
  Object.assign(lamp, { phase: 'night', waveIn: Infinity });
  addFollower(lamp, 'lamplighter');
  hold(lamp, 5); // it takes its place
  lamp.load = 1; // a short light
  const [{ x }] = lamp.followers, away = Math.sign(x - lamp.cart.x);
  lamp.bearer.x = Math.max(lightRadius(lamp) + 5, Math.abs(x - lamp.cart.x)) * away + lamp.cart.x;
  assert.ok(Math.abs(lamp.bearer.x - x) < CFG.LAMPLIGHT.reach, 'it stands in the light of the Lamplighter alone');
  lamp.bearer.torch = 5;
  hold(lamp, 5);
  assert.equal(lamp.bearer.torch, 5);
});

testEachVillage('the warning changes no rule', (village) => {
  const play = (rains: number[]): Journey => {
    const j = createJourney(3, village), bot = createBot(STYLES.average);
    j.rains = rains;
    while (j.time < WARNING - 1) step(j, bot(j));
    return { ...j, rains: [] };
  };
  assert.deepEqual(play([WARNING]), play([]));
});

test('the sign of a coming Rain is shown only in the first seconds of its warning', () => {
  const j = { ...emptyJourney(VILLAGES.hollowmere), rains: [100] }, shown = (time: number): boolean => justWarned({ ...j, time });
  assert.deepEqual([100 - WARNING - 0.1, 100 - WARNING, 100 - WARNING + 2.9, 100 - WARNING + 3, 100].map(shown), [false, true, true, false, false]);
});

testEachVillage('Shelters stand only where it rains, three or four of them, and no part of one is on High ground', (village) => {
  const { shelters, length } = village.road, { SHELTER } = CFG.RAIN;
  assert.ok(village.rains ? shelters.length === 3 || shelters.length === 4 : shelters.length === 0, String(shelters));
  for (const at of shelters) {
    assert.ok(at - SHELTER > 0 && at + SHELTER < length);
    for (let x = at - SHELTER; x <= at + SHELTER; x++) assert.notEqual(groundAt(village.road, x), 'high', `${at}, at ${x}`);
  }
});

testEachVillage('a Shelter is seen where it rains, and is seen to end where the Rain begins to be felt', (village) => {
  const { shelter } = placeOf(village), { SHELTER } = CFG.RAIN;
  assert.equal(!!shelter, village.road.shelters.length > 0);
  if (!shelter) return;
  const [left, , width] = (atlas.sprites as Record<string, { rect: number[] }>)[shelter.far].rect;
  for (const edge of [-left, left + width]) assert.ok(Math.abs(edge - SHELTER) < 2.5, `${shelter.far} ends at ${edge}, the Shelter at ${SHELTER}: change its \`half\` in tools/art/land.py too`);
});

/** The Road of a Village with one Shelter, far enough along to be out of the way of everything else. */
const withShelter = (village: Village, at: number): Village => ({ ...village, road: { ...village.road, shelters: [at] } });

testEachVillage('under a Shelter the Cart loses nothing, while the Bearer outside gets wet', (village) => {
  const j = rainyJourney(withShelter(village, 400)), { load } = j;
  j.cart.x = 400;
  j.bearer.x = 800;
  hold(j, 10);
  assert.equal(j.load, load);
  near(j.losses.rain, 10 * CFG.TORCH_DARK_DRAIN * (TORCH - 1));
});

testEachVillage('under a Shelter outside the light the Torch burns down at the usual pace, while the Cart outside gets wet', (village) => {
  const j = rainyJourney(withShelter(village, 800)), { load } = j, { torch } = j.bearer;
  j.cart.x = 400;
  j.bearer.x = 800;
  hold(j, 10);
  near(torch - j.bearer.torch, 10 * CFG.TORCH_DARK_DRAIN);
  near(j.losses.rain, (LOAD * 10) / LASTS);
  near(j.load, load - (LOAD * 10) / LASTS);
});

testEachVillage('a Cart that passes under a Shelter without stopping is dry for that moment', (village) => {
  const j = rainyJourney(withShelter(village, 400)), under: number[] = [], outside: number[] = [];
  Object.assign(j.cart, { x: 360, camped: false });
  let { load } = j;
  hold(j, 15, {}, (now) => {
    (Math.abs(now.cart.x - 400) < CFG.RAIN.SHELTER ? under : outside).push(load - now.load);
    load = now.load;
  });
  assert.ok(under.length > 60 && outside.length > 60);
  assert.ok(under.every((lost) => lost === 0));
  assert.ok(outside.every((lost) => lost > 0));
});

testEachVillage('by Day a whole Rain is waited out in a Camp under a Shelter, which is then broken', (village) => {
  const j = rainyJourney(withShelter(village, 400)), { load } = j;
  Object.assign(j.cart, { x: 400, camped: false });
  j.bearer.x = 400;
  assert.ok(has(hold(j, CFG.CAMP_HOLD + 0.1, { action: true }), 'camp'));
  const { x } = j.cart;
  assert.ok(j.cart.camped);
  hold(j, LASTS);
  assert.equal(isRaining(j), false);
  assert.equal(j.load, load);
  assert.equal(j.cart.x, x);
  assert.ok(has(hold(j, CFG.CAMP_HOLD + 0.1, { action: true }), 'camp'));
  assert.equal(j.cart.camped, false);
  hold(j, 1);
  assert.ok(j.cart.x > x);
});
