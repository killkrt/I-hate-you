import atlas from '../src/art/atlas.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { throwTarget } from '../src/sim/bearer.ts';
import { CFG, DT } from '../src/sim/config.ts';
import { addFollower } from '../src/sim/followers.ts';
import { IMPROVEMENT_IDS } from '../src/sim/improvements.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { GameEvent, Journey, Shade, Side } from '../src/sim/types.ts';
import type { Village } from '../src/sim/villages.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

const { distance, windup, flight, hits } = CFG.HURL, HURLER = CFG.SHADES.hurler;
const CYCLE = HURLER.rate + windup + flight; // from one stone that lands to the next, and a little more
const SIDES = [-1, 1] as const satisfies readonly Side[];

/** A Night without waves on level ground, and a Hurler already in its place on one side; the Bearer stands beyond the Cart, out of its way. */
function nightWith(village: Village, side: Side = 1): { j: Journey; hurler: Shade } {
  const j = emptyJourney({ ...village, loneShades: [], road: { length: 2000, points: [[0, 0]], shelters: [] } });
  j.phase = 'night';
  j.waveIn = Infinity;
  j.cart.x = 1000;
  j.bearer.x = j.cart.x - side * 30;
  spawnShade(j, 'hurler', j.cart.x + side * distance);
  return { j, hurler: j.shades[0] };
}
const barricade = (j: Journey, side: Side): void => { j.barricades.push({ side, x: j.cart.x + side * CFG.BARRICADE.distance, hp: CFG.BARRICADE.hp }); };
/** What the stones that came down landed on. */
const landedOn = (events: GameEvent[]): string[] => events.flatMap((event) => (event.type === 'stoneLands' ? [event.on] : []));
/** Waits, with the given buttons held, until a stone leaves its hand. */
function untilHurled(j: Journey): void {
  for (let i = 0; i < 60 * 10 && !j.stones.length; i++) hold(j, DT);
  assert.equal(j.stones.length, 1, 'a stone is in the air');
}

testEachVillage('a Hurler walks in from the dark and stops at its distance, beyond the Slingers', (village) => {
  for (const side of SIDES) {
    const { j, hurler } = nightWith(village, side);
    addFollower(j, 'slinger');
    addFollower(j, 'slinger');
    hurler.x = j.cart.x + side * CFG.SPAWN_MIN;
    hold(j, 12);
    const away = (hurler.x - j.cart.x) * side;
    assert.ok(away <= distance && away > distance - 1, `it stands ${away} away`);
    assert.equal(hurler.hp, HURLER.hp, 'no Slinger reaches it');
  }
});

testEachVillage('a Hurler aims at the first thing between itself and the Cart', (village) => {
  for (const side of SIDES) {
    const aimedAt = (prepare: (j: Journey) => void): string => {
      const { j } = nightWith(village, side);
      j.bearer.x = j.cart.x + side * 40;
      prepare(j);
      untilHurled(j);
      return j.stones[0].target;
    };
    const slinger = (j: Journey): void => { while (!j.followers.some((f) => f.side === side)) addFollower(j, 'slinger'); };
    assert.equal(aimedAt((j) => { slinger(j); barricade(j, side); }), `b${side}`);
    assert.equal(aimedAt(slinger), 'bearer');
    assert.match(aimedAt((j) => { slinger(j); j.bearer.x = j.cart.x; }), /^f\d+$/);
    assert.equal(aimedAt((j) => { barricade(j, side); j.bearer.x = j.cart.x + side * (CFG.BARRICADE.distance + 20); }), 'bearer', 'in front of the barricade');
  }
});

testEachVillage('a stone hits a Bearer who has not moved, burns the Torch and leaves the usual mercy', (village) => {
  const { j } = nightWith(village);
  j.bearer.x = j.cart.x + 50;
  untilHurled(j);
  const events = hold(j, flight + DT);
  assert.ok(has(events, 'struck'));
  assert.deepEqual(landedOn(events), ['person']);
  assert.ok(Math.abs(j.losses.struck - HURLER.burn) < 1e-9);
  assert.ok(j.bearer.mercy > 0);
});

testEachVillage('a stone misses a Bearer who has moved', (village) => {
  for (const move of SIDES) {
    const { j } = nightWith(village);
    j.bearer.x = j.cart.x + 50;
    untilHurled(j);
    const events = hold(j, 2 * hits / CFG.BEARER_SPEED, { move }).concat(hold(j, flight));
    assert.deepEqual(landedOn(events), ['ground']);
    assert.equal(has(events, 'struck'), false);
    assert.equal(j.losses.struck, 0);
  }
});

testEachVillage('a barricade covers the Bearer behind it, and takes the blows', (village) => {
  const { j } = nightWith(village);
  barricade(j, 1);
  j.bearer.x = j.cart.x + CFG.BARRICADE.distance - 4;
  const events = hold(j, 2 * CYCLE);
  assert.ok(has(events, 'barricadeHit'));
  assert.ok(landedOn(events).length > 0 && landedOn(events).every((what) => what === 'wood'));
  assert.equal(j.losses.struck, 0);
  assert.ok(j.barricades[0].hp <= CFG.BARRICADE.hp - HURLER.damage);
});

testEachVillage('stepping back behind a barricade is enough, however near the stone lands', (village) => {
  const { j } = nightWith(village), wall = j.cart.x + CFG.BARRICADE.distance;
  barricade(j, 1);
  j.bearer.x = wall + 2;
  untilHurled(j);
  assert.equal(j.stones[0].target, 'bearer');
  j.bearer.x = wall - 2;
  const events = hold(j, flight + DT);
  assert.equal(has(events, 'struck'), false);
  assert.deepEqual(landedOn(events), ['ground']);
});

testEachVillage('a stone hurts a Follower, and never a Shade', (village) => {
  const { j } = nightWith(village);
  addFollower(j, 'slinger');
  const [slinger] = j.followers;
  assert.equal(slinger.side, 1);
  untilHurled(j);
  spawnShade(j, 'brute', slinger.x);
  j.shades[1].cooldown = Infinity; // it only stands there
  slinger.cooldown = Infinity;
  assert.deepEqual(landedOn(hold(j, flight + DT)), ['person']);
  assert.equal(slinger.hp, CFG.FOLLOWERS.slinger.hp - HURLER.damage);
  assert.equal(j.shades[1].hp, CFG.SHADES.brute.hp);
});

testEachVillage('with nothing left to hit a Hurler walks in and steals, and hurls again if something comes between', (village) => {
  const { j, hurler } = nightWith(village);
  const events: GameEvent[] = hold(j, 4);
  assert.equal(j.stones.length, 0);
  const away = hurler.x - j.cart.x;
  assert.ok(away < distance - 20, 'it is on its way');
  j.bearer.x = j.cart.x + 20;
  untilHurled(j);
  assert.ok(Math.abs(hurler.x - j.cart.x - away) < 1, 'it stops where it is');
  j.bearer.x = j.cart.x - 30;
  events.push(...hold(j, 14));
  assert.ok(has(events, 'steal'));
  assert.ok(Math.abs(j.losses.stolen % HURLER.steal) < 1e-9);
  assert.equal(hurler.loot, 0, 'it does not flee');
});

testEachVillage('a Hurler never aims at someone who is behind it', (village) => {
  const { j, hurler } = nightWith(village);
  j.bearer.x = hurler.x + 15;
  hold(j, 5);
  assert.equal(j.stones.length, 0);
  assert.equal(j.losses.struck, 0);
});

testEachVillage('two Throws put a Hurler down, one does not', (village) => {
  const { j, hurler } = nightWith(village);
  j.bearer.face = 1;
  j.bearer.x = j.cart.x;
  hold(j, 1.5, { throw: true });
  assert.ok(hurler.hp > 0 && hurler.hp < HURLER.hp);
  hold(j, DT);
  hold(j, 1.5, { throw: true });
  assert.equal(j.shades.length, 0);
});

testEachVillage('a Throw goes to a Thief with loot, then to a Hurler, then to the nearest Shade', (village) => {
  const { j, hurler } = nightWith(village), { x } = j.bearer;
  j.bearer.face = 1;
  spawnShade(j, 'prowler', x + 30);
  spawnShade(j, 'thief', x + 40);
  const [, prowler, thief] = j.shades;
  assert.equal(throwTarget(j), hurler, 'an empty-handed Thief is like any other');
  thief.loot = 3;
  assert.equal(throwTarget(j), thief);
  thief.hp = 0;
  hurler.x = x + CFG.THROW.range + 1;
  assert.equal(throwTarget(j), prowler, 'the Hurler is out of range');
  hurler.x = x - 20;
  assert.equal(throwTarget(j), prowler, 'the Hurler is not ahead');
});

testEachVillage('the scripted player throws at a Hurler and moves away from its stones', (village) => {
  const { j } = nightWith(village);
  const bot = createBot(STYLES.skilled);
  let hurled = 0, thrown = 0;
  for (let i = 0; i < 60 * 60; i++) {
    if (!j.shades.length) spawnShade(j, 'hurler', j.cart.x + distance);
    j.load = 20;
    step(j, bot(j));
    hurled += +j.events.some((e) => e.type === 'stoneLands');
    thrown += +has(j.events, 'throw');
  }
  assert.ok(thrown > 10, `${thrown} Throws`);
  assert.ok(hurled > 0, 'some stones did come');
  assert.equal(j.losses.struck, 0);
});

testEachVillage('all Fire is accounted for with Hurlers too', (village) => {
  const dark: Village = { ...village, loneShades: [1, 2, 3].flatMap((night) => [10, 30, 60].map((at) => ({ kind: 'hurler' as const, night, at }))) };
  let struck = 0;
  for (const name of ['skilled', 'average', 'never fights', 'does nothing']) for (let seed = 1; seed <= 3; seed++) {
    const j = createJourney(seed, dark, IMPROVEMENT_IDS), bot = createBot(STYLES[name]);
    while (j.outcome === 'travelling' && j.time < 3600) step(j, bot(j));
    const lost = Object.values(j.losses).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(j.gathered - (j.load + j.bearer.torch + lost)) < 1e-6, `${name}, seed ${seed}`);
    assert.notEqual(j.outcome, 'travelling');
    struck += j.losses.struck;
  }
  assert.ok(struck > 0);
});

test('a Hurler standing is taller than any other Shade and thinner than a Brute, and its arm goes up behind it', () => {
  const { hurlerRaise0: standing, hurlerRaise8: raised, brute0, prowler0 } = atlas.sprites;
  const [, , wide, tall] = standing.rect;
  assert.ok(tall > brute0.rect[3] * 1.2 && tall > prowler0.rect[3] * 2);
  assert.ok(wide / tall < (brute0.rect[2] / brute0.rect[3]) * 0.75);
  const [x, y] = raised.points.hand;
  assert.ok(x < -10 && -y > tall * 1.2, `the hand is at ${x}, ${-y}`);
});
