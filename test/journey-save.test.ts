import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CampaignSave, JourneySave } from '../src/save.ts';
import { createCampaign, type Campaign } from '../src/sim/campaign.ts';
import { CFG } from '../src/sim/config.ts';
import { IMPROVEMENT_IDS } from '../src/sim/improvements.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import type { Input, Journey } from '../src/sim/types.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { FakeShelf, has, testEachVillage } from './helpers.ts';

/** What the page finds when it is opened again. */
const reopened = (shelf: FakeShelf): Journey | null => new JourneySave(() => shelf).load();

testEachVillage('a Journey resumed from its start or from any dawn continues exactly like one never interrupted', (village) => {
  let dawns = 0, wet = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const j = createJourney(seed, village, IMPROVEMENT_IDS, 'lamplighter'), bot = createBot(STYLES.skilled);
    const inputs: Input[] = [], resumed: Array<{ from: number; journey: Journey }> = [];
    const closeAndReopen = (): void => {
      const shelf = new FakeShelf();
      new JourneySave(() => shelf).store(j);
      const journey = reopened(shelf);
      assert.ok(journey);
      assert.deepEqual(journey, j);
      resumed.push({ from: inputs.length, journey });
    };
    closeAndReopen();
    while (j.outcome === 'travelling') {
      const input = { ...bot(j) };
      inputs.push(input);
      step(j, input);
      if (j.outcome === 'travelling' && has(j.events, 'dawn')) { closeAndReopen(); dawns++; }
    }
    if (dawns && j.rains.some((from) => from > CFG.DAY + CFG.NIGHT && from < j.time)) wet++;
    for (const { from, journey } of resumed) {
      for (const input of inputs.slice(from)) step(journey, input);
      assert.deepEqual(journey, j, `seed ${seed}, resumed at step ${from}`);
    }
  }
  assert.ok(dawns >= 3, `only ${dawns} dawns were tried`);
  assert.equal(wet > 0, village.rains, 'where it rains, some Rain has to fall after a dawn');
});

test('without a Journey in progress there is nothing to resume', () => {
  assert.equal(reopened(new FakeShelf()), null);
});

test('after arriving or losing there is nothing to resume', () => {
  for (const outcome of ['arrived', 'lost'] as const) {
    const shelf = new FakeShelf(), save = new JourneySave(() => shelf), j = createJourney(1);
    save.store(j);
    j.outcome = outcome;
    save.store(j);
    assert.equal(reopened(shelf), null, outcome);
  }
});

test('a Journey that is given up cannot be resumed', () => {
  const shelf = new FakeShelf(), save = new JourneySave(() => shelf);
  save.store(createJourney(1));
  save.clear();
  assert.equal(reopened(shelf), null);
});

test('a new Journey takes the place of the one before', () => {
  const shelf = new FakeShelf(), save = new JourneySave(() => shelf), next = createJourney(2, VILLAGES.hollowmere);
  save.store(createJourney(1));
  save.store(next);
  assert.deepEqual(reopened(shelf), next);
});

/** A browser that holds both a Campaign and a Journey. */
function playedShelf(): { shelf: FakeShelf; campaign: Campaign; journeyKey: string } {
  const shelf = new FakeShelf(), campaign: Campaign = { ...createCampaign(), best: { ashford: 16 }, improvements: ['torch'] };
  new CampaignSave(() => shelf).store(campaign);
  const before = new Set(shelf.texts.keys());
  new JourneySave(() => shelf).store(createJourney(1, VILLAGES.hollowmere, campaign.improvements));
  const [journeyKey] = [...shelf.texts.keys()].filter((key) => !before.has(key));
  return { shelf, campaign, journeyKey };
}

test('a damaged Journey is dropped, and the Campaign is kept', () => {
  const whole = playedShelf(), text = whole.shelf.texts.get(whole.journeyKey)!;
  const damaged = ['', 'null', '7', '{}', '[]', '{"village":"atlantis"}', text.slice(0, -1), text.slice(0, text.length / 2), text.slice(1),
    text.replace('"load":20', '"load":90'), text.replace('"load":20', '"load":null'), text.replace('hollowmere', 'ashford'), text.replace('"things":', '"thongs":')];
  for (const bad of damaged) {
    assert.notEqual(bad, text);
    const { shelf, campaign, journeyKey } = playedShelf();
    shelf.texts.set(journeyKey, bad);
    assert.equal(reopened(shelf), null, bad.slice(0, 60));
    assert.deepEqual(new CampaignSave(() => shelf).load(), campaign);
  }
});

test('a Journey saved under different rules is dropped, and the Campaign is kept', () => {
  const { shelf, campaign } = playedShelf(), night = CFG.NIGHT, load = VILLAGES.hollowmere.startLoad;
  try {
    CFG.NIGHT = night + 1;
    assert.equal(reopened(shelf), null);
    CFG.NIGHT = night;
    VILLAGES.hollowmere.startLoad = load + 1;
    assert.equal(reopened(shelf), null);
    assert.deepEqual(new CampaignSave(() => shelf).load(), campaign);
  } finally {
    CFG.NIGHT = night;
    VILLAGES.hollowmere.startLoad = load;
  }
  assert.ok(reopened(shelf)); // the same rules again
});

test('a browser that gives no storage at all does not stop the Journey', () => {
  const save = new JourneySave(() => { throw new DOMException('no', 'SecurityError'); });
  save.store(createJourney(1));
  save.clear();
  assert.equal(save.load(), null);
});

test('a browser that refuses to save the Journey is noticed, and forgiven when it saves again', () => {
  const shelf = new FakeShelf(), save = new JourneySave(() => shelf), j = createJourney(1);
  save.store(j);
  assert.equal(save.refused, false);
  shelf.full = true;
  save.store(j);
  assert.equal(save.refused, true);
  shelf.full = false;
  save.store(j);
  assert.equal(save.refused, false);
});

test('when a dawn cannot be saved, the Journey can still be resumed from the one before', () => {
  const shelf = new FakeShelf(), save = new JourneySave(() => shelf), j = createJourney(1);
  save.store(j);
  shelf.full = true;
  save.store({ ...j, day: 2 });
  assert.deepEqual(reopened(shelf), j);
});
