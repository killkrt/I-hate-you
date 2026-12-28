import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../src/sim/config.ts';
import { LOW_TORCH } from '../src/sim/fire.ts';
import { addFollower } from '../src/sim/followers.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { GameEvent, Journey } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { makeMatter, SONGS } from '../src/sound/matter.ts';
import { soundOf } from '../src/sound/places.ts';
import { NO_MUSIC, Score, silence, type Heard, type Mood } from '../src/sound/score.ts';
import { emptyJourney, testEachVillage } from './helpers.ts';

// How the Music follows a Journey, as the Score says it. That a Journey ends the same
// whether or not the Score reads it is in sound.test.ts, for all that is heard.

const SCREEN = 400; // world units from the left edge of the screen to the right one
const moodOf = (j: Journey): Mood => new Score().read(j, [], { x: j.bearer.x, width: SCREEN }).music;

/** A Journey at this moment of its second Day or Night, with nobody around. */
function at(village: Village, phase: Journey['phase'], clock: number): Journey {
  return Object.assign(emptyJourney(village), { phase, clock, day: 2 });
}
const midnight = (village: Village): Journey => at(village, 'night', CFG.NIGHT / 2);
const midday = (village: Village): Journey => at(village, 'day', CFG.DAY / 2);

testEachVillage('without Shades there is no beat by Day, and one all Night that comes in through dusk and is gone soon after dawn', (village) => {
  for (let clock = 10; clock < CFG.DAY - 26; clock++) assert.equal(moodOf(at(village, 'day', clock)).beat, 0, `Day, ${clock} s`);
  for (let clock = 0; clock <= CFG.NIGHT; clock++) assert.ok(moodOf(at(village, 'night', clock)).beat > 0.3, `Night, ${clock} s`);
  let before = 0;
  for (let clock = CFG.DAY - 26; clock <= CFG.DAY; clock++) {
    const { beat } = moodOf(at(village, 'day', clock));
    assert.ok(beat >= before, `dusk, ${clock} s`);
    before = beat;
  }
  assert.ok(before > 0.3, 'it is there before Night falls');
});

testEachVillage('Shades met by Day bring a beat, softer than that of the Night', (village) => {
  const j = midday(village);
  for (let i = 0; i < 10; i++) spawnShade(j, 'brute', j.bearer.x + 20);
  const { beat } = moodOf(j);
  assert.ok(beat > 0 && beat < moodOf(midnight(village)).beat, String(beat));
});

testEachVillage('more Shades, or nearer ones, never make the Music calmer', (village) => {
  const j = midnight(village);
  let before = moodOf(j).threat;
  assert.equal(before, 0);
  for (const kind of ['prowler', 'thief', 'brute', 'lurker'] as const) for (const away of [500, -300, 150, -20]) {
    spawnShade(j, kind, j.bearer.x + away);
    const shade = j.shades.at(-1)!, far = moodOf(j).threat;
    assert.ok(far > before, `${kind} at ${away}`);
    shade.x = j.bearer.x + away / 2;
    before = moodOf(j).threat;
    assert.ok(before > far, `${kind} from ${away} to ${away / 2}`);
  }
  assert.ok(before <= 1);
});

testEachVillage('a Shade more than a screen beyond the edge, or a dead one, changes nothing', (village) => {
  const j = midnight(village), alone = moodOf(j);
  spawnShade(j, 'brute', j.bearer.x + SCREEN * 1.6);
  assert.deepEqual(moodOf(j), alone);
  spawnShade(j, 'brute', j.bearer.x + 20);
  j.shades.at(-1)!.hp = 0;
  assert.deepEqual(moodOf(j), alone);
});

testEachVillage('the Torch muffles the Music more as it burns down, not at all when full, wholly while the Bearer is fallen', (village) => {
  for (const [improvements, size] of [[[], CFG.TORCH_MAX], [['torch'], CFG.TORCH_LARGER]] as const) {
    const j = emptyJourney(village, 1, [...improvements]);
    j.bearer.torch = size;
    assert.equal(moodOf(j).muffle, 0);
    let before = 0;
    for (let torch = size; torch >= 0; torch -= 0.1) {
      j.bearer.torch = torch;
      const { muffle } = moodOf(j);
      assert.ok(muffle >= before && muffle - before < 0.1, `${before} to ${muffle} at ${torch}`);
      if (torch < LOW_TORCH) assert.ok(muffle > before, `below its warning, at ${torch}`);
      before = muffle;
    }
    assert.ok(before > 0.9);
    j.bearer.fallen = 1;
    j.bearer.torch = CFG.FALL_TORCH;
    assert.equal(moodOf(j).muffle, 1);
    j.bearer.fallen = 0;
    assert.ok(moodOf(j).muffle < 0.5, 'it opens again on rising');
  }
});

testEachVillage('more Load is never colder', (village) => {
  const j = midday(village);
  let before = -1;
  for (j.load = 0; j.load <= CFG.HEAVY_AT + 20; j.load++) {
    const { warmth } = moodOf(j);
    assert.ok(j.load > CFG.HEAVY_AT ? warmth === 1 : warmth > before, `${j.load}`);
    before = warmth;
  }
});

/** How far the drums have fallen apart, as one Score says while it follows a Night. */
function following(j: Journey): () => number {
  const score = new Score();
  return () => score.read(j, [], { x: j.bearer.x, width: SCREEN }).music.crumble;
}
const barricade = (j: Journey): number => j.barricades.push({ side: 1, x: j.cart.x + CFG.BARRICADE.distance, hp: CFG.BARRICADE.hp });

testEachVillage('the drums fall apart as Followers and barricades give way, and do not recover when the dead are removed', (village) => {
  const j = midnight(village), crumble = following(j);
  j.followers = [];
  assert.equal(crumble(), 0, 'nobody, and nothing to lose');
  addFollower(j, 'guard');
  addFollower(j, 'slinger');
  barricade(j);
  assert.equal(crumble(), 0, 'whole');
  let before = 0;
  const worse = (what: string): void => { const now = crumble(); assert.ok(now > before && now <= 1, `${what}: ${before} to ${now}`); before = now; };
  j.followers[0].hp /= 2;
  worse('a Follower is hurt');
  j.followers[0].hp = -5;
  worse('a Follower dies');
  j.followers.shift();
  assert.equal(crumble(), before, 'the dead one is removed');
  j.barricades = [];
  worse('a barricade breaks');
  j.followers = [];
  worse('the last Follower dies');
  assert.equal(before, 1, 'all lost');
  assert.equal(crumble(), 1, 'and it stays so');
});

testEachVillage('hiring, building and repairing make the drums more solid', (village) => {
  const j = midnight(village), crumble = following(j);
  j.followers = [];
  addFollower(j, 'guard');
  barricade(j);
  crumble();
  j.followers = [];
  j.barricades[0].hp = 10;
  let before = crumble();
  for (const [what, act] of [['repairing', () => { j.barricades[0].hp = CFG.BARRICADE.hp; }], ['hiring', () => addFollower(j, 'slinger')], ['building', () => barricade(j)]] as const) {
    act();
    const now = crumble();
    assert.ok(now < before, `${what}: ${before} to ${now}`);
    before = now;
  }
});

testEachVillage('by Day the drums are solid, and every Night and every Journey starts anew', (village) => {
  const j = midnight(village), score = new Score(), crumble = (of: Journey): number => score.read(of, [], { x: of.bearer.x, width: SCREEN }).music.crumble;
  j.followers = [];
  addFollower(j, 'guard');
  addFollower(j, 'guard');
  crumble(j);
  j.followers.pop();
  assert.ok(crumble(j) > 0);
  const other = midnight(village);
  other.followers = [];
  addFollower(other, 'guard');
  assert.equal(crumble(other), 0, 'another Journey');
  j.phase = 'day';
  assert.equal(crumble(j), 0, 'Day');
  j.phase = 'night';
  assert.equal(crumble(j), 0, 'the next Night');
});

testEachVillage('what is lost with the Music off is heard when it is turned on', (village) => {
  const j = midnight(village), score = new Score(), crumble = (): number => score.read(j, [], { x: j.bearer.x, width: SCREEN }).music.crumble;
  j.followers = [];
  addFollower(j, 'guard');
  score.on.music = false;
  crumble();
  j.followers = [];
  crumble();
  score.on.music = true;
  assert.equal(crumble(), 1);
});

testEachVillage('every screen has the Music quiet, far and without drums, but the one where its volume is chosen has that of the Journey', (village) => {
  const j = midnight(village), score = new Score(), listener = { x: j.bearer.x, width: SCREEN };
  spawnShade(j, 'brute', j.bearer.x + 20);
  const { music } = score.read(j, [], listener);
  for (const behind of [j, midday(village), { ...j, outcome: 'arrived' as const }, { ...j, outcome: 'lost' as const, load: 0 }]) {
    const { level, beat, threat, muffle, warmth } = score.onScreen(behind).music;
    assert.ok(level > 0 && level < music.level && muffle > 0 && warmth > 0);
    assert.deepEqual([beat, threat], [0, 0]);
  }
  assert.deepEqual(score.onScreen(j, listener).music, music);
  score.on.music = false;
  assert.deepEqual(score.onScreen(j).music, NO_MUSIC);
});

testEachVillage('an ending has no beat: on arrival the Music opens, then fades; when the Fire is lost it sinks; both are gone in time', (village) => {
  const j = midnight(village), score = new Score(), moments = Array.from({ length: 21 }, (_, i) => i / 20);
  const during = (outcome: 'arrived' | 'lost'): Mood[] => moments.map((ended) => score.read({ ...j, outcome }, [], { x: j.bearer.x, width: SCREEN }, ended).music);
  const arrived = during('arrived'), lost = during('lost');
  for (const moods of [arrived, lost]) {
    assert.ok(moods.every(({ beat }) => beat === 0));
    assert.equal(moods[0].level, 1, 'it does not stop short');
    moods.slice(1).forEach(({ level }, i) => assert.ok(level <= moods[i].level));
    assert.equal(moods.at(-1)!.level, 0);
  }
  assert.ok(arrived.every(({ warmth, muffle }) => warmth === 1 && muffle === 0));
  assert.equal(arrived[5].level, 1, 'it opens before it fades');
  assert.ok(lost[10].muffle === 1 && lost[5].level < 1);
});

testEachVillage('Music off silences only the Music, sounds off only the sounds', (village) => {
  const j = midnight(village), listener = { x: j.bearer.x, width: SCREEN }, strike: GameEvent = { type: 'strike', x: j.bearer.x, face: 1 };
  const hear = (sounds: boolean, music: boolean): Heard => {
    const score = new Score(() => 0.5);
    Object.assign(score.on, { sounds, music });
    return score.read(j, [strike], listener);
  };
  const both = hear(true, true);
  assert.equal(both.cues.length, 1);
  assert.deepEqual(hear(true, false), { ...both, music: NO_MUSIC });
  assert.deepEqual(hear(false, true), { ...silence(), music: both.music });
  assert.deepEqual(hear(false, false), silence());
});

test('every Village has a Song of its own', () => {
  const songs = Object.values(VILLAGES).map((village) => soundOf(village).song);
  assert.equal(new Set(songs).size, songs.length);
});

testEachVillage('the Song of the Village is heard in its Journey, in its endings and on the screens over it', (village) => {
  const j = midnight(village), score = new Score(), listener = { x: j.bearer.x, width: SCREEN }, { song } = soundOf(village);
  for (const { music } of [score.read(j, [], listener), score.read({ ...j, outcome: 'arrived' }, [], listener, 0.1), score.read({ ...j, outcome: 'lost' }, [], listener, 0.1), score.onScreen(j), score.onScreen(j, listener)]) assert.equal(music.song, song);
});

for (const song of SONGS) test(`what ${song} is made of is made whole: no silence, no gap in the numbers, nothing above 1 in a blow`, () => {
  const matter = makeMatter(song, 8000); // fewer samples than in the game, to be quick
  const loudest = (samples: Float32Array): number => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  for (const [blow, takes] of Object.entries(matter.whole)) for (const take of takes) assert.ok(Math.abs(loudest(take) - 0.95) < 0.05, blow);
  for (const [blow, takes] of Object.entries(matter.broken)) for (const take of takes) assert.ok(take.every(Number.isFinite) && loudest(take) > 0.1 && loudest(take) <= 1, `${blow}, broken`);
  for (const [part, sides] of Object.entries({ hall: matter.hall, ...matter.textures })) {
    assert.equal(sides.length, 2, part);
    for (const side of sides) assert.ok(side.every(Number.isFinite) && loudest(side) > 0.01, part);
  }
});
