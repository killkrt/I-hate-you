import assert from 'node:assert/strict';
import { CFG } from '../src/sim/config.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { Village } from '../src/sim/villages.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

const far = (village: Village) => { const j = emptyJourney(village); j.bearer.x = 600; return j; };

testEachVillage('every Move is paid from the Torch, not from the Load', (village) => {
  for (const [move, cost] of [['strike', CFG.STRIKE.cost], ['burst', CFG.BURST.cost], ['throw', CFG.THROW.cost]] as const) {
    const j = far(village);
    spawnShade(j, 'brute', 660);
    hold(j, 1 / 60, { [move]: true });
    assert.ok(Math.abs(j.losses.moves - cost) < 1e-9, move);
    assert.equal(j.load, j.village.startLoad);
  }
});

testEachVillage('a Move the Torch cannot pay is refused and never makes the Bearer Fall', (village) => {
  const j = far(village);
  j.bearer.torch = 0.1;
  const events = hold(j, 0.1, { strike: true, burst: true });
  assert.ok(has(events, 'refused'));
  assert.equal(j.losses.moves, 0);
  assert.equal(j.tally.falls, 0);
});

testEachVillage('a Throw with nothing to hit keeps the Fire', (village) => {
  const j = far(village);
  assert.ok(has(hold(j, 0.1, { throw: true }), 'refused'));
  assert.equal(j.losses.moves, 0);
});

testEachVillage('Burst and Throw need a new press each time, Strike repeats', (village) => {
  const j = emptyJourney(village);
  assert.equal(hold(j, 4, { burst: true }).filter((e) => e.type === 'burst').length, 1);
  assert.ok(hold(j, 4, { strike: true }).filter((e) => e.type === 'strike').length > 5);
});

testEachVillage('the Torch burns outside the light and refills near the Cart from the Load', (village) => {
  const j = far(village);
  hold(j, 10);
  assert.ok(Math.abs(CFG.TORCH_MAX - j.bearer.torch - 10 * CFG.TORCH_DARK_DRAIN) < 1e-6);
  j.bearer.x = j.cart.x;
  hold(j, 2);
  assert.ok(Math.abs(j.bearer.torch - CFG.TORCH_MAX) < 1e-6);
  assert.ok(j.load < j.village.startLoad);
});

testEachVillage('refilling never takes the last Fire', (village) => {
  const j = emptyJourney(village);
  j.load = 1.5;
  j.bearer.torch = 1;
  j.bearer.x = j.cart.x;
  hold(j, 5);
  assert.ok(Math.abs(j.load - 1) < 1e-9);
});

testEachVillage('being struck burns the Torch, but not faster than the mercy window allows', (village) => {
  const j = far(village);
  for (let i = 0; i < 10; i++) spawnShade(j, 'prowler', 605);
  hold(j, 2);
  const blows = Math.round(j.losses.struck / CFG.SHADES.prowler.burn);
  assert.ok(blows >= 1 && blows <= Math.ceil(2 / CFG.STRUCK_MERCY), `${blows} blows`);
});

testEachVillage('a Bearer whose Torch goes out Falls and rises at the Cart, at a cost in Fire', (village) => {
  const j = far(village);
  j.bearer.torch = 0.01;
  assert.ok(has(hold(j, 1), 'fall'));
  assert.ok(has(hold(j, CFG.FALL_TIME), 'rise'));
  assert.ok(Math.abs(j.bearer.x - j.cart.x) < 12);
  assert.equal(j.losses.falls, CFG.FALL_COST);
  assert.ok(j.bearer.torch > 0);
});

testEachVillage('a Fall never ends the Journey by itself', (village) => {
  const j = far(village);
  j.load = 0.8;
  j.bearer.torch = 0.01;
  hold(j, 5);
  assert.equal(j.outcome, 'travelling');
  assert.ok(j.load >= 0.4 - 1e-9);
});
