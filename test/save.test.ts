import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CampaignSave, SoundSave } from '../src/save.ts';
import { usualSettings, type SoundSettings } from '../src/sound/settings.ts';
import { createCampaign, villagesOf, type Campaign } from '../src/sim/campaign.ts';
import { FakeShelf } from './helpers.ts';

const KEY = 'i-hate-you.campaign'; // must never change, or players lose their Campaign

/** A browser's storage with this Campaign in it. */
function shelfWith(text: string | null): FakeShelf {
  const shelf = new FakeShelf();
  if (text !== null) shelf.texts.set(KEY, text);
  return shelf;
}

/** A Campaign with nothing in it but a result in Ashford. */
const lit = (fire: number): Campaign => ({ ...createCampaign(), best: { ashford: fire } });

test('best results are still there after closing the page', () => {
  const shelf = new FakeShelf();
  new CampaignSave(() => shelf).store(lit(16));
  const save = new CampaignSave(() => shelf);
  assert.deepEqual(save.load(), lit(16));
  assert.equal(save.refused, false);
});

test('a Campaign saved before there was a Road to Cairnwick is kept, and finds it open', () => {
  const saved = '{"best":{"ashford":16,"hollowmere":9},"improvements":["torch"],"companion":"guard"}';
  const campaign = new CampaignSave(() => shelfWith(saved)).load();
  assert.deepEqual(campaign, JSON.parse(saved));
  assert.deepEqual(villagesOf(campaign).map((v) => v.open), [true, true, true]);
});

test('Improvements are still there after closing the page', () => {
  const shelf = new FakeShelf(), campaign: Campaign = { ...lit(16), improvements: ['torch'] };
  new CampaignSave(() => shelf).store(campaign);
  assert.deepEqual(new CampaignSave(() => shelf).load(), campaign);
});

test('the last Companion chosen is still there after closing the page', () => {
  const shelf = new FakeShelf(), campaign: Campaign = { ...lit(16), improvements: ['companion'], companion: 'slinger' };
  new CampaignSave(() => shelf).store(campaign);
  assert.deepEqual(new CampaignSave(() => shelf).load(), campaign);
});

test('a Lamplighter is kept as the Companion only together with its Improvement', () => {
  const load = (improvements: string) => new CampaignSave(() => shelfWith(`{"improvements":${improvements},"companion":"lamplighter"}`)).load().companion;
  assert.equal(load('["lamplighters","companion"]'), 'lamplighter');
  assert.equal(load('["companion"]'), 'guard');
});

test('a missing or damaged Companion becomes the usual one, and the rest is kept', () => {
  for (const saved of ['', ',"companion":null', ',"companion":7', ',"companion":"dragon"', ',"companion":"toString"', ',"companion":["slinger"]']) {
    const save = new CampaignSave(() => shelfWith(`{"best":{"ashford":16},"improvements":["companion"]${saved}}`));
    assert.deepEqual(save.load(), { ...lit(16), improvements: ['companion'], companion: 'guard' }, saved);
  }
});

test('a damaged list of Improvements keeps those that make sense, once each', () => {
  for (const [saved, kept] of [
    ['null', []], ['7', []], ['"torch"', []], ['{"torch":true}', []],
    ['["torch","wings",3,null,"toString","torch"]', ['torch']],
  ] as Array<[string, string[]]>) {
    const save = new CampaignSave(() => shelfWith(`{"best":{"ashford":16},"improvements":${saved}}`));
    assert.deepEqual(save.load(), { ...lit(16), improvements: kept }, saved);
  }
});

test('without a save, or with a damaged one, a new Campaign starts', () => {
  for (const text of [null, '', '{"best":{"ashf', 'null', '7', '"x"', '[]', '{}', '{"best":null}', '{"best":[3]}', '{"best":"x"}']) {
    const save = new CampaignSave(() => shelfWith(text));
    assert.deepEqual(save.load(), createCampaign(), String(text));
    assert.equal(save.refused, false);
  }
});

test('a damaged result is dropped and the others are kept', () => {
  for (const bad of ['"9"', '-1', '2.5', '1e999', 'null', '{}']) {
    const save = new CampaignSave(() => shelfWith(`{"best":{"ashford":16,"hollowmere":${bad},"atlantis":5}}`));
    assert.deepEqual(save.load(), lit(16), bad);
  }
});

test('a damaged save is left as it is until there is something to save', () => {
  const shelf = shelfWith('{"best":{"ashf');
  new CampaignSave(() => shelf).load();
  assert.equal(shelf.texts.get(KEY), '{"best":{"ashf');
});

test('a browser that refuses to save is noticed at once, and what was saved can still be read', () => {
  const shelf = shelfWith('{"best":{"ashford":16}}');
  shelf.full = true;
  const save = new CampaignSave(() => shelf);
  assert.deepEqual(save.load(), lit(16));
  assert.equal(save.refused, true);
});

test('a browser that gives no storage at all does not stop the game', () => {
  const save = new CampaignSave(() => { throw new DOMException('no', 'SecurityError'); });
  assert.deepEqual(save.load(), createCampaign());
  save.store(lit(16));
  assert.equal(save.refused, true);
});

test('a browser that starts to refuse later is noticed, and forgiven when it saves again', () => {
  const shelf = new FakeShelf(), save = new CampaignSave(() => shelf);
  save.load();
  shelf.full = true;
  save.store(lit(16));
  assert.equal(save.refused, true);
  shelf.full = false;
  save.store(lit(16));
  assert.equal(save.refused, false);
});

test('what another tab has saved in the meantime is not forgotten', () => {
  const shelf = new FakeShelf(), here = new CampaignSave(() => shelf), there = new CampaignSave(() => shelf);
  const campaign = here.load();
  there.store(lit(20));
  assert.deepEqual(here.latest(campaign), lit(20));
});

test('while the browser refuses to save, what this tab remembers is what counts', () => {
  const shelf = shelfWith('{"best":{"ashford":3}}'), save = new CampaignSave(() => shelf);
  save.load();
  shelf.full = true;
  save.store(lit(16));
  shelf.full = false;
  assert.deepEqual(save.latest(lit(16)), lit(16));
  save.store(lit(3));
  shelf.full = true; // it starts to refuse just now
  assert.deepEqual(save.latest(lit(16)), lit(16));
});

// ---------------------------------------------------------------- sounds and Music

const chosen: SoundSettings = { sounds: { on: false, volume: 0.3 }, music: { on: true, volume: 0.7 } };

test('sounds and Music are on, the sounds at half volume, until the player decides otherwise', () => {
  assert.deepEqual(usualSettings(), { sounds: { on: true, volume: 0.5 }, music: { on: true, volume: 1 } });
  assert.deepEqual(new SoundSave(() => new FakeShelf()).load(), usualSettings());
});

test('sounds and Music are still as the player left them after closing the page, and after erasing the Campaign', () => {
  const shelf = shelfWith('{"best":{"ashford":16}}');
  new SoundSave(() => shelf).store(chosen);
  assert.deepEqual(new SoundSave(() => shelf).load(), chosen);
  new CampaignSave(() => shelf).store(createCampaign()); // this is all that erasing does
  assert.deepEqual(new SoundSave(() => shelf).load(), chosen);
});

test('who had turned the sound off before there was a Music finds silence again', () => {
  const shelf = new FakeShelf();
  shelf.texts.set('i-hate-you.sound', 'off');
  const { sounds, music } = new SoundSave(() => shelf).load();
  assert.deepEqual([sounds.on, music.on], [false, false]);
  shelf.texts.set('i-hate-you.sound', 'on');
  assert.deepEqual(new SoundSave(() => shelf).load(), usualSettings());
});

test('where the browser refuses to keep the settings, or has damaged ones, what makes no sense is as usual', () => {
  const full = new FakeShelf(), damaged = new FakeShelf();
  full.full = true;
  for (const shelf of [() => full, (): never => { throw new DOMException('no', 'SecurityError'); }]) {
    new SoundSave(shelf).store(chosen);
    assert.deepEqual(new SoundSave(shelf).load(), usualSettings());
  }
  for (const text of ['perhaps', '3', 'null', '[]', '{"sounds":null,"music":{"on":"no","volume":7}}', '{"music":{"volume":0}}']) {
    damaged.texts.set('i-hate-you.sound', text);
    assert.deepEqual(new SoundSave(() => damaged).load(), usualSettings(), text);
  }
  damaged.texts.set('i-hate-you.sound', '{"sounds":{"on":false},"music":{"volume":0.4}}');
  assert.deepEqual(new SoundSave(() => damaged).load(), { sounds: { on: false, volume: 0.5 }, music: { on: true, volume: 0.4 } }, 'what makes sense is kept');
});
