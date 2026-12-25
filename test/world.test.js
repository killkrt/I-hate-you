import test from 'node:test';
import assert from 'node:assert/strict';
import { World, MAX_HEIGHT, MIN_HEIGHT, SEA_LEVEL } from '../src/sim/world.js';
import { generateTerrain } from '../src/sim/terrainGen.js';
import { applyPower } from '../src/sim/powers.js';

test('same seed gives the same island, another seed a different one', () => {
  const a = new World(33);
  const b = new World(33);
  const c = new World(33);
  generateTerrain(a, 5);
  generateTerrain(b, 5);
  generateTerrain(c, 6);
  assert.deepEqual(a.heights, b.heights);
  assert.notDeepEqual(a.heights, c.heights);
});

test('the island has land in the middle and sea at the borders', () => {
  const w = new World(129);
  generateTerrain(w, 7);
  let land = 0;
  for (const h of w.heights) {
    assert.ok(h >= MIN_HEIGHT && h <= MAX_HEIGHT);
    if (h > SEA_LEVEL) land++;
  }
  assert.ok(land / w.heights.length > 0.15, 'enough land to build on');
  for (let i = 0; i < w.size; i++) {
    assert.ok(w.heightAt(i, 0) < SEA_LEVEL);
    assert.ok(w.heightAt(0, i) < SEA_LEVEL);
    assert.ok(w.heightAt(i, w.size - 1) < SEA_LEVEL);
    assert.ok(w.heightAt(w.size - 1, i) < SEA_LEVEL);
  }
});

test('the brush changes the centre fully, the edge not at all', () => {
  const w = new World(33);
  const rect = w.modifyHeight(16, 16, 4, 2);
  assert.equal(w.heightAt(16, 16), 2);
  assert.ok(w.heightAt(18, 16) > 0 && w.heightAt(18, 16) < 2);
  assert.equal(w.heightAt(20, 16), 0);
  assert.equal(w.heightAt(21, 16), 0);
  assert.deepEqual(rect, { x0: 12, z0: 12, x1: 20, z1: 20 });
});

test('heights stay within limits', () => {
  const w = new World(17);
  w.modifyHeight(8, 8, 3, 1000);
  assert.equal(w.heightAt(8, 8), MAX_HEIGHT);
  w.modifyHeight(8, 8, 3, -5000);
  assert.equal(w.heightAt(8, 8), MIN_HEIGHT);
});

test('a brush on the border is cut, a brush outside does nothing', () => {
  const w = new World(17);
  assert.deepEqual(w.modifyHeight(0, 0, 3, 1), { x0: 0, z0: 0, x1: 3, z1: 3 });
  assert.equal(w.heightAt(0, 0), 1);
  assert.equal(w.modifyHeight(-10, -10, 3, 1), null);
});

test('raise and dig powers move the land in opposite directions', () => {
  const w = new World(17);
  applyPower(w, 'raise', 8, 8, 3, 0.5);
  const raised = w.heightAt(8, 8);
  assert.ok(raised > 0);
  applyPower(w, 'lower', 8, 8, 3, 1);
  assert.ok(w.heightAt(8, 8) < 0);
  assert.throws(() => applyPower(w, 'nope', 8, 8, 3, 1));
});

test('sampleHeight interpolates between vertices and clamps outside the map', () => {
  const w = new World(3);
  w.heights[w.index(1, 0)] = 4;
  assert.equal(w.sampleHeight(0.5, 0), 2);
  assert.equal(w.sampleHeight(1, 0), 4);
  assert.equal(w.sampleHeight(1, 0.5), 2);
  assert.equal(w.sampleHeight(-5, -5), 0);
  assert.equal(w.sampleHeight(99, 99), 0);
});

test('slope is zero on flat land and positive on a hillside', () => {
  const w = new World(17);
  assert.equal(w.slopeAt(8, 8), 0);
  w.modifyHeight(8, 8, 4, 6);
  assert.ok(w.slopeAt(10, 8) > 0.5);
});
