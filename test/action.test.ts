import assert from 'node:assert/strict';
import { CFG } from '../src/sim/config.ts';
import type { Village } from '../src/sim/villages.ts';
import { emptyJourney, has, hold, testEachVillage } from './helpers.ts';

const atCart = (village: Village) => { const j = emptyJourney(village); j.bearer.x = j.cart.x; return j; };

testEachVillage('a tap at the Cart Stokes it', (village) => {
  const j = atCart(village);
  hold(j, 0.15, { action: true });
  assert.ok(has(hold(j, 0.05), 'stoke'));
  assert.equal(j.losses.stoked, CFG.STOKE_COST);
  assert.equal(j.cart.camped, false);
});

testEachVillage('holding at the Cart makes Camp, once, without Stoking', (village) => {
  const j = atCart(village);
  const events = hold(j, 3, { action: true });
  assert.equal(events.filter((e) => e.type === 'camp').length, 1);
  assert.equal(j.cart.camped, true);
  hold(j, 0.1);
  assert.equal(j.losses.stoked, 0);
  hold(j, 1, { action: true });
  assert.equal(j.cart.camped, false);
});

testEachVillage('letting go halfway does nothing', (village) => {
  const j = atCart(village);
  hold(j, 0.55, { action: true });
  hold(j, 0.1);
  assert.equal(j.cart.camped, false);
  assert.equal(j.losses.stoked, 0);
});

testEachVillage('walking past the Cart with the button down does not make Camp', (village) => {
  const j = emptyJourney(village);
  j.bearer.x = j.cart.x - 80;
  assert.equal(has(hold(j, 1.5, { action: true, move: 1 }), 'camp'), false);
  assert.equal(has(hold(j, 1.5, { action: true }), 'camp'), false);
});

testEachVillage('the button acts on the nearest thing', (village) => {
  const j = atCart(village);
  j.things = [{ id: 901, kind: 'wanderer', x: j.bearer.x + 3, follower: 'guard' }];
  j.bearer.x += 4;
  hold(j, 0.5, { action: true });
  assert.equal(j.followers.length, 1);
  assert.equal(j.losses.hired, CFG.FOLLOWERS.guard.cost);
  assert.equal(j.losses.stoked, 0);
});

testEachVillage('one press does one thing', (village) => {
  const j = emptyJourney(village);
  j.bearer.x = 600;
  j.things = [{ id: 901, kind: 'wood', x: 600 }, { id: 902, kind: 'wood', x: 603 }];
  hold(j, 6, { action: true });
  assert.equal(j.things.length, 1);
  assert.equal(j.load, j.village.startLoad + CFG.WOOD_FIRE);
});

testEachVillage('hiring is refused when it would put the Fire out', (village) => {
  const j = emptyJourney(village);
  j.bearer.x = 600;
  j.load = CFG.FOLLOWERS.slinger.cost + 0.5;
  j.things = [{ id: 901, kind: 'wanderer', x: 600, follower: 'slinger' }];
  assert.ok(has(hold(j, 0.5, { action: true }), 'refused'));
  assert.equal(j.followers.length, 0);
  assert.equal(j.things.length, 1);
});

testEachVillage('a Follower keeps walking while it keeps pace with the Cart, and stops with it', (village) => {
  const j = emptyJourney(village);
  j.followers = [{ id: 1, kind: 'guard', x: j.cart.x - CFG.FOLLOWERS.guard.station, hp: 60, side: -1, rank: 0, cooldown: 0, face: 1, moving: false, aiming: false }];
  hold(j, 1);
  assert.equal(j.followers[0].moving, true);
  j.cart.camped = true;
  hold(j, 1);
  assert.equal(j.followers[0].moving, false);
});

testEachVillage('barricades can be built only in Camp, one per side', (village) => {
  const j = emptyJourney(village);
  j.bearer.x = j.cart.x + CFG.BARRICADE.distance;
  hold(j, 0.1);
  assert.equal(j.target, null);
  j.cart.camped = true;
  j.bearer.x = j.cart.x + CFG.BARRICADE.distance;
  hold(j, 1, { action: true });
  assert.equal(j.barricades.length, 1);
  hold(j, 0.1);
  hold(j, 1, { action: true });
  assert.equal(j.barricades.length, 1);
});

testEachVillage('new Followers fill both sides evenly', (village) => {
  const j = emptyJourney(village);
  for (let i = 0; i < 4; i++) {
    j.bearer.x = 600;
    j.things = [{ id: 900 + i, kind: 'wanderer', x: 600, follower: 'guard' }];
    hold(j, 0.4, { action: true });
    hold(j, 0.1);
  }
  assert.deepEqual(j.followers.map((f) => f.side).sort(), [-1, -1, 1, 1]);
});
