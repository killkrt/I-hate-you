import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, DT } from '../src/sim/config.ts';
import { lightRadius } from '../src/sim/cart.ts';
import { LOW_LOAD, LOW_TORCH } from '../src/sim/fire.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { isRaining } from '../src/sim/rain.ts';
import type { VillageId } from '../src/sim/campaign.ts';
import { JourneySave } from '../src/save.ts';
import { addFollower } from '../src/sim/followers.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { GameEvent, Input, Journey, ShadeKind, Side } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { Speakers } from '../src/sound/instruments.ts';
import { soundOf } from '../src/sound/places.ts';
import { CONTINUOUS_SOUNDS, MOST_AT_ONCE, rankOf, RANKS, Score, SCREEN_SOUNDS, SHORT_SOUNDS, SILENT_EVENTS, silence, WITHOUT_EVENT, type ChanceSound, type Cue, type Heard, type Listener, type Rank, type Tone } from '../src/sound/score.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { mostCrowded } from '../tools/sound/night.ts';
import { EVENTS, EVERY_EVENT, SHADE_KINDS } from '../tools/sound/stage.ts';
import { emptyJourney, FakeShelf, has, hold, testEachVillage } from './helpers.ts';

const SCREEN = 400; // world units from the left edge of the screen to the right one
const listenerAt = (x: number): Listener => ({ x, width: SCREEN });

/** Holds the given buttons for some seconds, with the screen centred on the Bearer, and returns every short sound that started. */
function listen(j: Journey, seconds: number, input: Partial<Input> = {}, score = new Score()): Cue[] {
  const cues: Cue[] = [];
  hold(j, seconds, input, () => cues.push(...score.read(j, j.events, listenerAt(j.bearer.x)).cues));
  return cues;
}
const names = (cues: Cue[]): string[] => cues.map((cue) => cue.sound);

testEachVillage('the wind is heard during a Journey', (village) => {
  const j = emptyJourney(village);
  assert.ok(new Score().read(j, [], listenerAt(j.bearer.x)).tones.wind.level > 0);
});

testEachVillage('Strike, Burst, Throw and a Throw landing are heard, each with a sound of its own', (village) => {
  const j = emptyJourney(village);
  spawnShade(j, 'brute', j.bearer.x + 120);
  assert.deepEqual(names(listen(j, DT, { strike: true })), ['strike']);
  assert.deepEqual(names(listen(j, DT, { burst: true })), ['burst']);
  assert.deepEqual(names(listen(j, 2, { throw: true })), ['throw', 'throwLands', 'shadeHit', 'torchFull'], 'and the Torch, refilled beside the Cart');
});

test('silence has nothing in it', () => {
  const nothing = silence();
  assert.deepEqual(nothing.cues, []);
  assert.deepEqual(Object.keys(nothing.tones).sort(), [...CONTINUOUS_SOUNDS].sort());
  for (const sound of CONTINUOUS_SOUNDS) assert.equal(nothing.tones[sound].level, 0, sound);
});

testEachVillage('with sounds and Music off nothing at all is heard of a Journey, and turning sounds on brings everything back', (village) => {
  const j = emptyJourney(village), again = emptyJourney(village), score = new Score();
  Object.assign(score.on, { sounds: false, music: false });
  hold(j, 120, { strike: true }, () => assert.deepEqual(score.read(j, j.events, listenerAt(j.bearer.x)), silence()));
  score.on.sounds = true;
  assert.ok(score.read(again, [], listenerAt(again.bearer.x)).tones.wind.level > 0);
  assert.deepEqual(names(listen(again, DT, { strike: true }, score)), ['strike']);
});

testEachVillage('on a screen only the wind of the Journey behind it is heard, more quietly than in the Journey, but always heard', (village) => {
  const j = emptyJourney(village), score = new Score();
  spawnShade(j, 'prowler', j.bearer.x + 20);
  hold(j, CFG.DAY + CFG.NIGHT + 20, {}, () => {
    const { cues, tones } = score.onScreen(j), { wind } = score.read(j, [], listenerAt(j.bearer.x)).tones;
    assert.deepEqual(cues, []);
    assert.ok(tones.wind.level >= 0.1 && tones.wind.level < wind.level, `${tones.wind.level} under a screen, ${wind.level} in the Journey`);
    assert.equal(tones.wind.body, wind.body, 'the same wind');
    for (const sound of CONTINUOUS_SOUNDS) if (sound !== 'wind') assert.equal(tones[sound].level, 0, sound);
  });
});

test('what the player does on a screen is answered from the centre, each thing with a sound of its own', () => {
  assert.deepEqual([...SCREEN_SOUNDS], ['menuMove', 'menuPress', 'menuBack', 'menuBuy', 'menuRefused']);
  for (const sound of SCREEN_SOUNDS) {
    const cues = new Score().answer(sound);
    assert.deepEqual(names(cues), [sound]);
    assert.equal(cues[0].side, 0);
    assert.ok(cues[0].loudness > 0);
  }
});

test('with sounds and Music off, screens are silent', () => {
  const score = new Score();
  Object.assign(score.on, { sounds: false, music: false });
  assert.deepEqual(score.onScreen(emptyJourney(VILLAGES.ashford)), silence());
  for (const sound of SCREEN_SOUNDS) assert.deepEqual(score.answer(sound), []);
});

/** The sound of a Strike that happens this far to the right of the centre of the screen. */
function strikeAt(village: Village, offset: number, score = new Score()): Cue | undefined {
  const j = emptyJourney(village);
  hold(j, DT, { strike: true }); // one step: the Strike is what just happened
  return score.read(j, j.events, listenerAt(j.bearer.x - offset)).cues[0];
}

testEachVillage('a Move is heard from the side of the screen where it happens', (village) => {
  const side = (offset: number): number => strikeAt(village, offset)!.side;
  assert.ok(side(-100) < 0, 'left is left');
  assert.ok(side(100) > 0, 'right is right');
  assert.equal(side(0), 0, 'the centre is the middle');
  assert.ok(side(150) > side(50), 'further right is further right');
  const edge = side(SCREEN / 2);
  assert.ok(edge > 0.5 && edge < 1, 'the edge of the screen is well to one side, but never in one ear only');
  assert.equal(side(-SCREEN / 2), -edge, 'left and right alike');
  assert.equal(side(SCREEN), edge, 'beyond the edge it moves no further to the side');
});

const loudness = (cue: Cue | undefined): number => cue?.loudness ?? 0; // what is not heard has none

testEachVillage('a Move is fainter the farther it is, and silent about one screen beyond the edge', (village) => {
  const at = (offset: number): number => loudness(strikeAt(village, offset));
  const edge = SCREEN / 2, offsets = [0, 100, edge, edge + 150, edge + 300];
  offsets.slice(1).forEach((offset, i) => assert.ok(at(offset) < at(offsets[i]), `${offset} is fainter than ${offsets[i]}`));
  assert.ok(at(edge) > 0.3, 'the edge of the screen is still clearly heard');
  assert.ok(at(edge + 300) > 0, 'well beyond the edge is faint, not silent');
  assert.equal(strikeAt(village, edge + SCREEN), undefined, 'one screen beyond the edge is silent');
  assert.equal(strikeAt(village, edge + 3 * SCREEN), undefined, 'and so is everything farther');
  for (const offset of [100, edge, edge + 300, edge + SCREEN]) assert.equal(at(-offset), at(offset), 'left and right alike');
  assert.ok(at(0) <= 1);
});

/** An empty Journey in which the events made up for the tests can happen: the Follower they are about is there. */
function eventfulJourney(village: Village): Journey {
  const j = emptyJourney(village);
  addFollower(j, 'guard', 0);
  j.followers[0].id = EVERY_EVENT.followerHit.id;
  return j;
}

testEachVillage('every kind of event either starts a sound or is on the list of silent ones', (village) => {
  const j = eventfulJourney(village), silent: readonly string[] = SILENT_EVENTS;
  for (const event of Object.values(EVERY_EVENT)) {
    const sounds = new Score().read(j, [event], listenerAt(0)).cues.length > 0;
    assert.notEqual(sounds, silent.includes(event.type), `${event.type} ${sounds ? 'starts a sound and is listed as silent' : 'is neither heard nor listed as silent'}`);
  }
  assert.deepEqual([...silent].sort(), ['arrived', 'dawn', 'lost', 'nightfall', 'spend'], 'only what is silent on purpose');
});

testEachVillage('the lists of sounds name exactly what can be heard', (village) => {
  const j = eventfulJourney(village), started = EVENTS.flatMap((event) => names(new Score().read(j, [event], listenerAt(0)).cues));
  assert.deepEqual(new Set([...started, ...WITHOUT_EVENT]), new Set(SHORT_SOUNDS));
  for (const sound of WITHOUT_EVENT) assert.ok(!started.includes(sound), `no event starts ${sound}`);
  assert.deepEqual(Object.keys(new Score().read(j, [], listenerAt(0)).tones).sort(), [...CONTINUOUS_SOUNDS].sort());
});

testEachVillage('a Journey ends exactly the same whether or not the Score reads it at every step', (village) => {
  const play = (score: Score | null): Journey => {
    const j = createJourney(7, village), bot = createBot(STYLES.skilled);
    let heard = 0;
    for (let i = 0; i < 30 * 60 / DT && j.outcome === 'travelling'; i++) {
      step(j, bot(j));
      if (score) heard += score.read(j, j.events, listenerAt(j.bearer.x)).cues.length;
    }
    assert.notEqual(j.outcome, 'travelling', 'the Journey was played to its end');
    if (score) assert.ok(heard > 20, 'and there was plenty to hear');
    return j;
  };
  assert.deepEqual(play(new Score()), play(null));
});

testEachVillage('everything that happens in a whole Journey either starts a sound or is on the list of silent ones', (village) => {
  const j = createJourney(7, village), bot = createBot(STYLES.skilled);
  const silent: readonly string[] = SILENT_EVENTS, byItself: readonly string[] = WITHOUT_EVENT, seen = new Set<string>();
  while (j.outcome === 'travelling' && j.time < 30 * 60) {
    step(j, bot(j));
    for (const event of j.events) {
      const hit = event.type === 'followerHit' ? j.followers.find((f) => f.id === event.id) : undefined;
      if (event.type === 'followerHit' && !hit) { assert.ok(has(j.events, 'followerDies'), 'a Follower that is gone is heard dying instead'); continue; }
      const sounds = new Score().read(j, [event], listenerAt('x' in event ? event.x : hit?.x ?? j.cart.x)).cues.some((cue) => !byItself.includes(cue.sound)); // heard from where it happens, and alone, or in a crowd it could be dropped
      assert.notEqual(sounds, silent.includes(event.type), `${event.type} ${sounds ? 'starts a sound and is listed as silent' : 'is neither heard nor listed as silent'}`);
      seen.add(event.type);
    }
  }
  for (const kind of seen) assert.ok(kind in EVERY_EVENT, `${kind} is missing from the events the other tests know`);
  assert.ok(seen.size >= 15, `the Journey showed most kinds of event: ${[...seen].join(', ')}`);
});

testEachVillage('a Move never sounds quite the same twice, and the difference comes from a chance of the Score, not the Journey', (village) => {
  const j = emptyJourney(village), score = new Score();
  const pitches = listen(j, 4, { strike: true }, score).map((cue) => cue.pitch);
  assert.ok(pitches.length > 5 && new Set(pitches).size === pitches.length, 'every Strike has its own pitch');
  for (const pitch of pitches) assert.ok(pitch > 0.85 && pitch < 1.15, 'close to the usual one');

  const low = strikeAt(village, 0, new Score(() => 0))!.pitch, high = strikeAt(village, 0, new Score(() => 0.999))!.pitch;
  assert.ok(low < 1 && high > 1, 'the chance given to the Score is the one that decides');

  const before = structuredClone(j);
  score.read(j, [EVERY_EVENT.strike, EVERY_EVENT.burst, EVERY_EVENT.throw, EVERY_EVENT.throwLands], listenerAt(0));
  assert.deepEqual(j, before, 'the Journey and its seed are untouched');
});

// ---------------------------------------------------------------- the land

/** The wind at a moment of a Journey. */
const windAt = (village: Village, day: number, phase: Journey['phase'], clock: number): Tone => new Score().read({ ...emptyJourney(village), day, phase, clock }, [], listenerAt(0)).tones.wind;

testEachVillage('the wind of Night is fainter and darker than the wind of Day', (village) => {
  const day = windAt(village, 1, 'day', CFG.DAY / 2), night = windAt(village, 1, 'night', CFG.NIGHT / 2);
  assert.ok(night.level > 0 && night.level < day.level);
  assert.ok(night.body > day.body);
});

testEachVillage('at nightfall the wind drops and darkens, at dawn it opens up again, and it never jumps', (village) => {
  const day = windAt(village, 1, 'day', CFG.DAY / 2), night = windAt(village, 1, 'night', CFG.NIGHT / 2);
  const moments: Tone[] = [];
  for (const [d, phase, from, to] of [[1, 'day', 0, CFG.DAY], [1, 'night', 0, CFG.NIGHT], [2, 'day', 0, 60]] as const) for (let clock = from; clock < to; clock += 0.1) moments.push(windAt(village, d, phase, clock));
  moments.slice(1).forEach((wind, i) => { for (const part of ['level', 'body', 'broken'] as const) assert.ok(Math.abs(wind[part] - moments[i][part]) < 0.03, `${part}, ${((i + 1) / 10).toFixed(1)} s into the Journey`); });
  assert.deepEqual(moments[0], day, 'no dawn comes before the first Day');

  assert.ok(windAt(village, 1, 'day', CFG.DAY - 1).body > day.body, 'it darkens before Night falls');
  assert.ok(windAt(village, 1, 'night', 4).level < 0.5 * night.level, 'just after nightfall there is almost none');
  assert.ok(windAt(village, 2, 'day', 6).level > day.level, 'just after dawn there is more than for the rest of the Day');
  assert.deepEqual(windAt(village, 2, 'day', CFG.DAY / 2), day);
});

test('every Village has sound settings of its own', () => {
  for (const village of Object.values(VILLAGES)) assert.ok(soundOf(village), village.name);
  const all = Object.values(VILLAGES).map(soundOf);
  for (const part of ['day', 'night', 'byChance'] as const) assert.equal(new Set(all.map((place) => JSON.stringify(place[part]))).size, all.length, part);
});

const { WARNING, LASTS } = CFG.RAIN, WATER = VILLAGES.hollowmere, RAINY_VILLAGES = Object.values(VILLAGES).filter((village) => village.rains);

/** What is heard so many seconds after a Rain began to fall: less than 0 in its warning. */
const rainedOn = (since: number, more: Partial<Journey> = {}, village = WATER): Heard['tones'] => new Score().read({ ...emptyJourney(village), clock: CFG.DAY / 2, rains: [100], time: 100 + since, ...more }, [], listenerAt(0)).tones;

test('the Rain is heard while it falls, by Day and by Night, comes in and goes out little by little, and is silent in the warning', () => {
  for (const phase of ['day', 'night'] as const) {
    const rain = (since: number): number => rainedOn(since, { phase }).rain.level;
    for (let since = -WARNING - 5; since <= 0; since++) assert.equal(rain(since), 0, `${since} s`);
    for (let since = 0.1; since < LASTS; since += 0.5) assert.ok(rain(since) > 0, `${since} s`);
    assert.equal(rain(LASTS / 2), 1);
    assert.equal(rain(LASTS + 10), 0);
    for (let since = -1; since < LASTS + 10; since += DT) assert.ok(Math.abs(rain(since + DT) - rain(since)) < 0.02, `${since} s`);
  }
});

test('the Rain is never heard in Ashford, and in Hollowmere only when it falls there', () => {
  for (const seed of [1, 2, 3, 4, 5]) for (const village of Object.values(VILLAGES)) {
    const j = createJourney(seed, village), score = new Score();
    let heard = 0;
    for (j.time = 0; j.time < CFG.RAIN.SPREAD + 20; j.time++) {
      const level = score.read(j, [], listenerAt(0)).tones.rain.level;
      if (level > 0) heard++;
      if (isRaining(j) && !j.rains.includes(j.time)) assert.ok(level > 0);
    }
    assert.equal(heard > 0, j.rains.length > 0, `${village.name}, seed ${seed}`);
    if (village === VILLAGES.ashford) assert.equal(heard, 0);
  }
});

test('the wind rises all through the warning of a Rain, by Day and by Night, never jumps, and settles again after it', () => {
  for (const village of RAINY_VILLAGES) for (const phase of ['day', 'night'] as const) {
    const wind = (since: number): Tone => rainedOn(since, { phase }, village).wind, usual = wind(-WARNING - 1);
    for (let since = -WARNING; since < 0; since++) assert.ok(wind(since + 1).level > wind(since).level, `${phase}, ${since} s`);
    assert.ok(wind(-WARNING + 5).level > usual.level + (wind(0).level - usual.level) / 2, 'most of it at once, to be noticed');
    assert.ok(wind(0).broken > usual.broken, 'in gusts');
    assert.ok(wind(LASTS / 2).level < wind(0).level && wind(LASTS / 2).level > usual.level, 'under the Rain there is less of it');
    assert.deepEqual(wind(LASTS + 15), usual);
    for (let since = -WARNING - 1; since < LASTS + 15; since += DT) for (const part of ['level', 'body', 'broken'] as const) assert.ok(Math.abs(wind(since + DT)[part] - wind(since)[part]) < 0.01, `${phase}, ${part}, ${since} s`);
  }
});

test('on a screen the Rain is not heard', () => {
  assert.equal(new Score().onScreen({ ...emptyJourney(WATER), rains: [0], time: LASTS / 2 }).tones.rain.level, 0);
});

test('the most crowded Night is measured under a dry sky everywhere, and under the Rain and its warning where it can rain', () => {
  const rainAt = (village: VillageId): number[] => mostCrowded(village).map(({ heard }) => Math.max(...heard.map(({ tones }) => tones.rain.level)));
  assert.deepEqual(rainAt('ashford'), [0]);
  assert.deepEqual(rainAt('hollowmere'), [0, 1, 0]);
  assert.deepEqual(rainAt('cairnwick'), [0, 1, 0]);
  const [dry, , coming] = mostCrowded('hollowmere').map(({ heard }) => heard.at(-1)!.tones.wind.level);
  assert.ok(coming > dry);
});

/** When this sound is heard during this many seconds of a Journey in which nothing happens, and how. */
function byItself(sound: ChanceSound, village: Village, seconds: number, phase: Journey['phase'] = 'day'): Array<Cue & { at: number }> {
  const score = new Score(), j = { ...emptyJourney(village), phase }, found: Array<Cue & { at: number }> = [];
  for (j.time = DT; j.time < seconds; j.time += DT) for (const cue of score.read(j, [], listenerAt(0)).cues) if (cue.sound === sound) found.push({ ...cue, at: j.time });
  return found;
}

for (const [sound, rule] of [['creak', 'dead trees creak'], ['crow', 'crows are heard by Day']] as const) testEachVillage(`${rule} now and then, from both sides, never at regular intervals`, (village) => {
  const heard = byItself(sound, village, 3600), { every } = soundOf(village).byChance[sound];
  assert.ok(heard.every((cue) => cue.loudness > 0.2), 'near enough to be noticed');
  assert.ok(heard.every((cue) => Math.abs(cue.side) > 0.5), 'never from the middle, where the Cart usually is');
  assert.ok(heard.length > 0.7 * 3600 / every && heard.length < 1.4 * 3600 / every, `${heard.length} in an hour`);
  const waits = heard.slice(1).map((cue, i) => cue.at - heard[i].at);
  assert.ok(Math.min(...waits) > every / 4, 'one at a time');
  assert.ok(Math.max(...waits) > 2 * Math.min(...waits), 'some waits are much longer than others');
  const close = waits.slice(1).filter((wait, i) => Math.abs(wait - waits[i]) < every / 50).length;
  assert.ok(close < waits.length / 5, 'one wait says nothing of the next');
  assert.ok(heard.some((cue) => cue.side < 0) && heard.some((cue) => cue.side > 0));
  assert.ok(new Set(heard.map((cue) => cue.loudness)).size > 5 && new Set(heard.map((cue) => cue.pitch)).size > 5, 'from changing distances, and never quite the same');
  assert.notDeepEqual(byItself(sound, village, 600).map((cue) => cue.at), byItself(sound, village, 600).map((cue) => cue.at), 'nor are two Journeys alike');
});

testEachVillage('no crow is heard at Night, while the trees still creak', (village) => {
  assert.deepEqual(byItself('crow', village, 3600, 'night'), []);
  assert.ok(byItself('creak', village, 3600, 'night').length > 0);
});

testEachVillage('crows fall silent at nightfall and come back with the Day, and are rarer than the creaking trees, where there are trees', (village) => {
  const crows = { day: 0, night: 0 };
  for (let i = 0; i < 10; i++) { // two Days and the Night between them, ten times: chance alone could keep one Day silent
    const score = new Score(), j = emptyJourney(village);
    for (const phase of ['day', 'night', 'day'] as const) {
      j.phase = phase;
      for (j.clock = 0; j.clock < CFG[phase === 'day' ? 'DAY' : 'NIGHT']; j.clock += DT) {
        j.time += DT;
        crows[phase] += score.read(j, [], listenerAt(0)).cues.filter((cue) => cue.sound === 'crow').length;
      }
    }
  }
  assert.equal(crows.night, 0);
  assert.ok(crows.day >= 10 && crows.day <= 100, `${crows.day} in twenty Days: rare, but there`);
  if (village !== VILLAGES.cairnwick) assert.ok(soundOf(village).byChance.crow.every > soundOf(village).byChance.creak.every); // there is next to no wood there
});

testEachVillage('nothing comes by itself while the Journey stands still, or because another one is read', (village) => {
  const score = new Score(() => 0), j = emptyJourney(village); // the shortest waits there can be
  for (let i = 0; i < 3600; i++) assert.deepEqual(score.read(j, [], listenerAt(0)).cues, []);
  for (const time of [500, 20, 900]) assert.deepEqual(score.read({ ...j, time }, [], listenerAt(0)).cues, []);
});

// ---------------------------------------------------------------- the two fires

/** How the Cart's fire and the Torch are heard now, from the Bearer or from somewhere else. */
const fires = (j: Journey, x = j.bearer.x): { cart: Tone; torch: Tone } => {
  const { cartFire: cart, torch } = new Score().read(j, [], listenerAt(x)).tones;
  return { cart, torch };
};

testEachVillage("the Cart's fire is fuller with more Load, broken below the warning Load, silent at zero", (village) => {
  const j = emptyJourney(village), at = (load: number): Tone => { j.load = load; return fires(j, j.cart.x).cart; };
  for (let load = 1; load <= 100; load++) {
    const less = at(load - 1), more = at(load);
    assert.ok(more.level >= less.level && more.body >= less.body, `never the reverse, at ${load}`);
    assert.equal(more.broken > 0, load < LOW_LOAD, `broken only below the warning, at ${load}`);
  }
  assert.ok(at(40).level > at(10).level && at(40).body > at(10).body);
  assert.ok(at(0.01).level > 0, 'heard to the last');
  assert.equal(at(0).level, 0);
});

testEachVillage("the Cart's fire comes from the side of the Cart and is fainter far from it", (village) => {
  const j = emptyJourney(village), from = (away: number): Tone => fires(j, j.cart.x + away).cart; // the listener is this far to the right of the Cart
  assert.ok(from(100).side < 0 && from(-100).side > 0);
  assert.equal(from(0).side, 0);
  for (const load of [1, 20, 60]) {
    j.load = load;
    const edge = lightRadius(j), beyond = [0, 50, 100, 200, 300].map((away) => from(edge + away));
    assert.equal(from(edge).level, from(0).level, 'wherever its light spares the Torch it is heard in full');
    beyond.slice(1).forEach((tone, i) => assert.ok(tone.level < beyond[i].level && tone.near < beyond[i].near, 'beyond, the farther the fainter and the duller'));
    assert.ok(beyond[1].level > 0.5 * beyond[0].level && beyond[4].level < 0.1 * beyond[0].level);
    assert.equal(from(edge + SCREEN).level, 0, 'until it is gone');
  }
});

testEachVillage('the Torch sputters when nearly out, is silent while the Bearer is fallen and is back after rising', (village) => {
  const j = emptyJourney(village);
  assert.ok(fires(j).torch.level > 0);
  assert.equal(fires(j).torch.broken, 0);
  j.bearer.torch = LOW_TORCH - 0.1;
  assert.ok(fires(j).torch.broken > 0 && fires(j).torch.level > 0);

  j.load = 40;
  j.bearer.x = j.cart.x + 1500; // far from every light
  j.bearer.torch = 0.001;
  assert.deepEqual(names(listen(j, DT)), ['fall']);
  let silent = 0;
  const cues: Cue[] = [];
  hold(j, 4, {}, () => {
    const heard = new Score().read(j, j.events, listenerAt(j.bearer.x));
    cues.push(...heard.cues);
    assert.equal(heard.tones.torch.level > 0, j.bearer.fallen <= 0);
    if (j.bearer.fallen > 0) silent++;
  });
  assert.ok(silent > 100);
  assert.ok(fires(j).torch.level > 0);
  assert.deepEqual(names(cues), ['rise'], 'the Fire it costs has no sound of its own');
});

testEachVillage('the Torch stands out over the fire of the Cart, and is louder still when it is about to go out', (village) => {
  const j = emptyJourney(village), beside = (torch: number): { cart: Tone; torch: Tone } => { j.bearer.torch = torch; return fires(j); };
  j.load = CFG.HEAVY_AT;
  j.bearer.x = j.cart.x;
  for (const torch of [CFG.TORCH_MAX, 4, LOW_TORCH, 1, 0.1]) assert.ok(beside(torch).torch.level > 1.5 * beside(torch).cart.level, `with ${torch} Fire`);
  assert.ok(beside(0.1).torch.level > beside(CFG.TORCH_MAX).torch.level);
});

testEachVillage('the Torch gets duller all the way as it burns down, and never slower nor fainter', (village) => {
  for (const improvements of [[], ['torch']] as const) {
    const j = emptyJourney(village, 1, [...improvements]), size = j.bearer.torch;
    const tones = Array.from({ length: 20 }, (_, i) => { j.bearer.torch = size * (1 - i / 20); return fires(j).torch; });
    assert.deepEqual([tones[0].pace, tones[0].body], [1, 1], 'full, it burns as it was recorded');
    tones.slice(1).forEach((tone, i) => assert.ok(tone.body < tones[i].body && tone.pace === 1 && tone.level >= tones[i].level));
    assert.ok(tones.at(-1)!.body < 0.1);
  }
});

/** When the Torch says something of itself while it goes from one amount of Fire to another, by itself and evenly. */
function torchSays(village: Village, from: number, to: number, seconds: number, away = 1500): Array<{ sound: string; at: number }> {
  const j = emptyJourney(village), score = new Score(), said: Array<{ sound: string; at: number }> = [];
  j.bearer.x = j.cart.x + away;
  for (let t = DT; t <= seconds; t += DT) {
    j.time = t;
    j.bearer.torch = from + (to - from) * t / seconds;
    for (const { sound } of score.read(j, [], listenerAt(j.bearer.x)).cues) if (sound === 'torchLow' || sound === 'torchFull') said.push({ sound, at: t });
  }
  return said;
}
testEachVillage('a low Torch gasps, faster and faster as it burns down, and never above its warning', (village) => {
  assert.deepEqual(torchSays(village, CFG.TORCH_MAX, LOW_TORCH + 0.01, 20), []);
  const gasps = torchSays(village, LOW_TORCH - 0.01, 0.05, 20).map(({ at }) => at), waits = gasps.slice(1).map((at, i) => at - gasps[i]);
  assert.ok(gasps[0] < 0.1, 'as soon as it is low');
  assert.ok(waits[0] > 2 * waits.at(-1)!);
  waits.slice(1).forEach((wait, i) => assert.ok(wait <= waits[i] + DT));
});

testEachVillage('a refill is heard while it lasts, rising, and so is its end, but not the end of a tiny one', (village) => {
  const j = emptyJourney(village), score = new Score(), heard: Heard[] = [];
  j.load = 30;
  j.bearer.x = j.cart.x;
  j.bearer.torch = 2;
  hold(j, 4, {}, () => heard.push(score.read(j, j.events, listenerAt(j.bearer.x))));
  const refills = heard.map(({ tones }) => tones.refill), rising = refills.filter((tone) => tone.level > 0);
  assert.ok(rising.length > 2.5 / DT && rising[0].level > 0.9, 'for as long as it takes');
  rising.slice(1).forEach((tone, i) => assert.ok(tone.body > rising[i].body));
  assert.equal(refills.at(-1)!.level, 0);
  assert.deepEqual(names(heard.flatMap(({ cues }) => cues)).filter((sound) => sound.startsWith('torch')), ['torchFull']);
  assert.ok(!names(listen(j, 2, {}, score)).includes('torchFull'), 'once');
  j.bearer.torch -= 0.3;
  assert.ok(!names(listen(j, 2, {}, score)).includes('torchFull'));
});

testEachVillage('a Stoke is one sound, from the Cart', (village) => {
  const j = emptyJourney(village);
  j.load = 30;
  j.bearer.x = j.cart.x + 20;
  const score = new Score(), cues: Cue[] = [], events: GameEvent[] = [];
  const look = (): void => { events.push(...j.events); cues.push(...score.read(j, j.events, listenerAt(j.cart.x + 100)).cues); };
  hold(j, 0.1, { action: true }, look);
  hold(j, 0.1, {}, look);
  assert.ok(has(events, 'spend') && has(events, 'stoke'));
  assert.deepEqual(names(cues), ['stoke']);
  assert.ok(cues[0].side < 0);
});

testEachVillage('a theft is heard from its side even almost a screen beyond the edge, more clearly than anything else there', (village) => {
  const j = emptyJourney(village), away = SCREEN * 1.4; // the edge is at half a screen
  const at = (x: number): Cue[] => new Score().read(j, [EVERY_EVENT.steal, EVERY_EVENT.burst], listenerAt(x)).cues;
  const [theft, burst] = at(away);
  assert.equal(theft.sound, 'steal');
  assert.ok(theft.side < 0 && at(-away)[0].side > 0);
  assert.ok(theft.loudness > 0.2 && theft.loudness > 5 * burst.loudness);
});

testEachVillage('gathering an Ember is heard', (village) => {
  const j = emptyJourney(village);
  j.things = [{ id: 1, kind: 'ember', x: j.bearer.x, fire: 1 }];
  assert.deepEqual(names(listen(j, DT)), ['gather']);
});

testEachVillage("the Cart's fire flares at the arrival, and both fires go silent when the Fire is lost", (village) => {
  const j = emptyJourney(village);
  j.load = 100;
  const full = fires(j, j.cart.x).cart;
  j.load = 3;
  j.cart.x = village.road.length - 0.01;
  j.bearer.x = j.cart.x;
  assert.ok(has(hold(j, DT), 'arrived'));
  const flare = fires(j).cart;
  assert.ok(flare.level > full.level && flare.body === 1 && flare.broken === 0, 'whatever the Load');

  const k = emptyJourney(village);
  k.load = 0.5;
  spawnShade(k, 'thief', k.cart.x);
  assert.ok(has(hold(k, 3), 'lost'));
  assert.equal(fires(k).cart.level, 0);
  assert.equal(fires(k).torch.level, 0);
});

testEachVillage('a Journey resumed from a saved dawn gives the same continuous sounds as one never interrupted', (village) => {
  const j = createJourney(3, village), bot = createBot(STYLES.skilled);
  while (j.outcome === 'travelling' && !has(j.events, 'dawn')) step(j, bot(j));
  assert.equal(j.outcome, 'travelling', 'it reached a dawn');
  const shelf = new FakeShelf();
  new JourneySave(() => shelf).store(j);
  const resumed = new JourneySave(() => shelf).load()!;
  const one = new Score(), other = new Score();
  for (let i = 0; i < 60 / DT; i++) {
    assert.deepEqual(other.read(resumed, [], listenerAt(resumed.bearer.x)).tones, one.read(j, [], listenerAt(j.bearer.x)).tones);
    const input = { ...bot(j) };
    step(j, input);
    step(resumed, input);
  }
  assert.deepEqual(new Score().read(resumed, [], listenerAt(0)).tones.wind, windAt(village, 2, 'day', CFG.DAY / 2), 'and by then it is the wind of Day');
});

// ---------------------------------------------------------------- the Caravan

testEachVillage('the wheels are heard while the Cart travels, faster while Stoked, and are silent at Camp and at Night', (village) => {
  const j = emptyJourney(village), wheels = (now: Partial<Journey> = {}): Tone => new Score().read({ ...j, ...now }, [], listenerAt(j.cart.x + 100)).tones.wheels;
  assert.ok(wheels().level > 0 && wheels().side < 0, 'from the side of the Cart');
  assert.ok(wheels({ cart: { ...j.cart, stoke: 5 } }).pace > 1.2 * wheels().pace);
  assert.equal(wheels({ cart: { ...j.cart, camped: true } }).level, 0);
  assert.equal(wheels({ phase: 'night' }).level, 0);
  assert.equal(wheels({ outcome: 'arrived' }).level, 0);
});

testEachVillage('steps are heard only while the Bearer walks', (village) => {
  const j = emptyJourney(village), steps = (input: Partial<Input>): number => names(listen(j, 2, input, score)).filter((sound) => sound === 'step').length, score = new Score();
  assert.equal(steps({}), 0);
  const walking = steps({ move: 1 });
  assert.ok(walking >= 6 && walking <= 10, `${walking} in two seconds`);
  assert.equal(steps({}), 0);
  j.bearer.fallen = 3;
  assert.equal(steps({ move: 1 }), 0, 'nor while fallen');
});

testEachVillage('Fire spent on a Wanderer or on a barricade is one sound, that of what it was spent on', (village) => {
  const j = emptyJourney(village);
  j.load = 30;
  j.things = [{ id: 1, kind: 'wanderer', x: j.bearer.x, follower: 'guard' }];
  const seen: GameEvent[] = [], heard = (seconds: number): string[] => { const cues: Cue[] = []; hold(j, seconds, { action: true }, () => { seen.push(...j.events); cues.push(...new Score().read(j, j.events, listenerAt(j.bearer.x)).cues); }); return names(cues); };
  assert.deepEqual(heard(0.5), ['hire']);
  j.cart.camped = true;
  j.bearer.x = j.cart.x + CFG.BARRICADE.distance;
  hold(j, DT);
  assert.deepEqual(heard(1), ['build']);
  assert.equal(seen.filter((event) => event.type === 'spend').length, 2, 'Fire was spent both times');
});

testEachVillage('a refusal is heard from the centre, wherever the Bearer is', (village) => {
  const j = emptyJourney(village), [cue] = new Score().read(j, [EVERY_EVENT.refused], listenerAt(j.bearer.x + 150)).cues;
  assert.deepEqual([cue.sound, cue.side, cue.loudness], ['refused', 0, 1]);
});

testEachVillage('a Follower that is hit is heard from where it stands, and one that is killed is only heard dying', (village) => {
  const j = eventfulJourney(village), score = new Score();
  assert.ok(score.read(j, [EVERY_EVENT.followerHit], listenerAt(100)).cues[0].side < 0);
  j.followers = [];
  assert.deepEqual(names(score.read(j, [EVERY_EVENT.followerHit, EVERY_EVENT.followerDies], listenerAt(0)).cues), ['followerDies']);
});

// ---------------------------------------------------------------- the Shades

const KINDS = SHADE_KINDS;

/** How the Shades of a kind are heard on each side of the screen, whose centre is at 0. */
function shadesHeard(village: Village, kind: ShadeKind, at: number[]): Record<'left' | 'right', Tone> {
  const j = emptyJourney(village);
  for (const x of at) spawnShade(j, kind, x);
  const { tones } = new Score().read(j, [], listenerAt(0));
  for (const other of KINDS) if (other !== kind) assert.equal(tones[`${other}Left`].level + tones[`${other}Right`].level, 0, `there is no ${other}`);
  return { left: tones[`${kind}Left`], right: tones[`${kind}Right`] };
}

testEachVillage('more Shades of a kind on one side, or nearer ones, are louder on that side, and the other side does not change', (village) => {
  for (const kind of KINDS) for (const side of [-1, 1] as const satisfies readonly Side[]) {
    const [here, there] = side < 0 ? ['left', 'right'] as const : ['right', 'left'] as const;
    const one = shadesHeard(village, kind, [side * 150, -side * 100]), many = shadesHeard(village, kind, [150, 150, 160, 170].map((x) => side * x).concat(-side * 100)), near = shadesHeard(village, kind, [side * 50, -side * 100]);
    assert.ok(one[here].level > 0 && one[here].side * side > 0, 'heard, and from its side');
    assert.ok(many[here].level > 1.3 * one[here].level && many[here].body > one[here].body, 'more are louder and fuller');
    assert.ok(near[here].level > one[here].level, 'nearer is louder');
    assert.ok(many[here].level <= 1);
    assert.deepEqual([many[there], near[there]], [one[there], one[there]]);
  }
});

testEachVillage('many Shades far away are fainter and duller than one that is near', (village) => {
  for (const kind of KINDS) {
    const far = shadesHeard(village, kind, Array.from({ length: 6 }, (_, i) => SCREEN * 0.7 + 10 * i)).right, near = shadesHeard(village, kind, [20]).right;
    assert.ok(far.level > 0 && far.level < 0.6 * near.level, `${far.level} and ${near.level}`);
    assert.ok(far.near < 0.6 * near.near);
    assert.ok(far.body > near.body, 'yet they are heard to be many');
  }
});

testEachVillage('a kind with no Shade is silent, and all of them are once the Journey has ended', (village) => {
  for (const kind of KINDS) assert.deepEqual(Object.values(shadesHeard(village, kind, [])).map((tone) => tone.level), [0, 0]);
  const j = emptyJourney(village);
  spawnShade(j, 'brute', 10);
  assert.equal(new Score().read({ ...j, outcome: 'lost' }, [], listenerAt(0)).tones.bruteRight.level, 0);
});

testEachVillage('nothing is heard of a hidden Lurker until it wakes, and then its ambush', (village) => {
  const j = emptyJourney(village), x = j.bearer.x + CFG.LURKER_WAKE_BEARER + 60, at = listenerAt(j.bearer.x);
  j.cart.x = -500;
  const before = new Score(() => 0.5).read(j, [], at);
  j.things = [{ id: 1, kind: 'lurker', x }];
  assert.deepEqual(new Score(() => 0.5).read(j, [], at), before);
  const heard: Heard[] = [], score = new Score();
  while (j.things.length && heard.length < 600) hold(j, DT, { move: 1 }, () => heard.push(score.read(j, j.events, listenerAt(j.bearer.x))));
  const last = heard.pop()!;
  assert.ok(heard.length > 0 && heard.every(({ cues, tones }) => !names(cues).includes('ambush') && tones.lurkerRight.level === 0));
  assert.ok(names(last.cues).includes('ambush') && last.tones.lurkerRight.level > 0);
});

testEachVillage('a Shade that is hit, one that dies and one that burns sound different, and the blow that kills is only heard as the death', (village) => {
  const j = emptyJourney(village), sounds = (...events: GameEvent[]): string[] => names(new Score().read(j, events, listenerAt(0)).cues);
  const { shadeHit, shadeDies, shadeBurns } = EVERY_EVENT;
  assert.equal(new Set([shadeHit, shadeDies, shadeBurns].flatMap((event) => sounds(event))).size, 3);
  assert.deepEqual(sounds(shadeHit, shadeDies), ['shadeDies']);
  assert.deepEqual(sounds(shadeDies, shadeHit), ['shadeDies', 'shadeHit'], 'another one was hit');
});

testEachVillage('however many Shades burn at dawn, one is heard on each side: the nearest', (village) => {
  const j = emptyJourney(village), burns = [-150, -40, -90, 60, 20, 170].map((x): GameEvent => ({ ...EVERY_EVENT.shadeBurns, x }));
  const all = new Score().read(j, burns, listenerAt(0)).cues, alone = [-40, 20].map((x) => new Score().read(j, [{ ...EVERY_EVENT.shadeBurns, x }], listenerAt(0)).cues[0]);
  assert.deepEqual(all.map(({ side, loudness }) => [side, loudness]), alone.map(({ side, loudness }) => [side, loudness]));
});

testEachVillage('a stone is heard as it leaves the hand, from the side of the Hurler, and then as what it lands on', (village) => {
  const j = eventfulJourney(village), sounds = (...events: GameEvent[]): string[] => names(new Score().read(j, events, listenerAt(0)).cues);
  const { stoneFlies, barricadeHit, barricadeBreaks, followerHit, followerDies, struck } = EVERY_EVENT, on = (what: 'wood' | 'person' | 'ground'): GameEvent => ({ type: 'stoneLands', x: 0, on: what });
  for (const side of [-1, 1]) assert.ok(new Score().read(j, [{ ...stoneFlies, x: side * CFG.HURL.distance }], listenerAt(0)).cues[0].side * side > 0);
  assert.equal(new Set((['wood', 'person', 'ground'] as const).flatMap((what) => sounds(on(what)))).size, 3);
  assert.deepEqual(sounds(on('wood'), barricadeHit), ['stoneOnWood'], 'in place of the usual blow');
  assert.deepEqual(sounds(on('person'), followerHit), ['stoneOnPerson']);
  assert.deepEqual(sounds(on('wood'), barricadeBreaks), ['stoneOnWood', 'barricadeBreaks']);
  assert.deepEqual(sounds(on('person'), followerDies), ['stoneOnPerson', 'followerDies']);
  assert.deepEqual(sounds(on('person'), struck), ['stoneOnPerson', 'struck'], 'it cost Fire');
  assert.deepEqual(sounds(on('ground'), barricadeHit), ['stoneOnGround', 'barricadeHit'], 'a blow of someone else');
});

// ---------------------------------------------------------------- what stays audible

test('every sound has a rank, from what decides the Journey to the ambience', () => {
  for (const sound of [...SHORT_SOUNDS, ...CONTINUOUS_SOUNDS]) assert.ok(RANKS.includes(rankOf(sound)), sound);
  for (const [rank, sounds] of [
    [1, ['steal', 'torchLow', 'fall', 'torch']],
    [2, ['strike', 'burst', 'throw', 'throwLands']],
    [3, ['shadeHit', 'shadeDies', 'shadeBurns', 'ambush', 'prowlerLeft', 'thiefRight', 'bruteLeft', 'lurkerRight', 'hurlerLeft', 'stoneFlies', 'stoneOnWood']],
    [4, ['guardBlow', 'slingerShot', 'followerHit', 'followerDies', 'barricadeHit', 'barricadeBreaks']],
    [5, ['wind', 'rain', 'creak', 'crow', 'wheels', 'step']],
  ] as const) for (const sound of sounds) assert.equal(rankOf(sound), rank, sound);
});

/** Reads the Journey step by step, a little at a time, with these events in the first step. */
function readOn(score: Score, j: Journey, seconds: number, events: GameEvent[] = []): Heard[] {
  const heard: Heard[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    j.time += DT;
    heard.push(score.read(j, i ? [] : events, listenerAt(j.bearer.x)));
  }
  return heard;
}

/** A Night with many Shades all around, where a Guard and a barricade are being hit. */
function crowdedNight(village: Village): { j: Journey; fight: GameEvent[] } {
  const j = emptyJourney(village), { x } = j.bearer;
  j.phase = 'night';
  j.clock = CFG.NIGHT / 2;
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) spawnShade(j, i % 3 ? 'prowler' : 'thief', x + side * (15 + 10 * i));
  return { j, fight: [{ type: 'strike', x, face: 1 }, { type: 'shadeHit', id: 1, x: x + 20 }, { type: 'barricadeHit', x: x + 30 }, { type: 'followerAttacks', id: 1, kind: 'guard', x: x - 20, to: x - 30 }] };
}

testEachVillage('a theft keeps its loudness in a crowded Night, while everything else is turned down, the ambience above all', (village) => {
  const { j, fight } = crowdedNight(village), theft: GameEvent = { type: 'steal', x: j.cart.x, fire: 1 };
  const quiet = emptyJourney(village);
  const loud = (heard: Heard): number => heard.cues.find((cue) => cue.sound === 'steal')!.loudness * heard.shares[rankOf('steal')];
  const [alone] = readOn(new Score(), quiet, DT, [theft]), [crowded] = readOn(new Score(), j, DT, [...fight, theft]);
  assert.equal(loud(crowded), loud(alone));
  assert.ok(crowded.shares[rankOf('wind')] < 0.5);
  for (const rank of [2, 3, 4, 5] as const) assert.ok(crowded.shares[rank] < 1, `rank ${rank}`);
});

testEachVillage('each rank is turned down by the ranks above it and by none below', (village) => {
  const j = emptyJourney(village), { x } = j.bearer;
  const one: Record<Exclude<Rank, 5>, GameEvent> = { 1: { type: 'steal', x, fire: 1 }, 2: { type: 'strike', x, face: 1 }, 3: { type: 'shadeDies', x, kind: 'brute' }, 4: { type: 'barricadeHit', x } };
  for (const above of [1, 2, 3, 4] as const) {
    const [{ shares }] = readOn(new Score(), j, DT, [one[above]]);
    for (const rank of RANKS) assert.equal(shares[rank] < 1, rank > above, `rank ${rank} while rank ${above} plays`);
    assert.equal(shares.music < 1, above <= 2, `the Music while rank ${above} plays`);
  }
  assert.deepEqual(readOn(new Score(), j, DT)[0].shares, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, music: 1 }, 'alone, nothing is turned down');
  spawnShade(j, 'brute', x + 20);
  const [{ shares }] = readOn(new Score(), j, DT);
  for (const rank of RANKS) assert.equal(shares[rank] < 1, rank > 3, `rank ${rank} while a Shade moves near`);
});

testEachVillage('what was turned down comes back without a jump when the fight ends, and wholly', (village) => {
  const { j, fight } = crowdedNight(village), score = new Score();
  readOn(score, j, 1, fight);
  j.shades = [];
  const levels = readOn(score, j, 4).map(({ shares }) => shares[5]);
  levels.slice(1).forEach((level, i) => assert.ok(level >= levels[i] && level - levels[i] < 0.03, `from ${levels[i]} to ${level}`));
  assert.ok(levels[0] < 0.8 && levels.at(-1) === 1);
});

testEachVillage('beyond the limit of short sounds at once, the least important and then the farthest are dropped', (village) => {
  const j = emptyJourney(village), score = new Score(), { x } = j.bearer;
  const hits = Array.from({ length: MOST_AT_ONCE }, (_, i): GameEvent => ({ type: 'barricadeHit', x: x + 10 * (i + 1) }));
  const first = readOn(score, j, DT, hits)[0];
  assert.equal(first.cues.length, MOST_AT_ONCE);
  assert.deepEqual(first.dropped, []);
  const [far] = readOn(score, j, DT, [{ type: 'barricadeHit', x: x + 200 }]);
  assert.deepEqual([far.cues, far.dropped], [[], []], 'one still farther does not start');
  const [theft] = readOn(score, j, DT, [{ type: 'steal', x: x + 200, fire: 1 }]);
  assert.deepEqual(names(theft.cues), ['steal'], 'a theft does, however far');
  assert.deepEqual(theft.dropped, [first.cues.at(-1)], 'in place of the farthest');
  const [move] = readOn(score, j, DT, [{ type: 'strike', x, face: 1 }]);
  assert.deepEqual([names(move.cues), move.dropped], [['strike'], [first.cues.at(-2)]], 'and so does a Move');
  const later = readOn(score, j, 3).at(-1)!;
  assert.deepEqual(later.dropped, []);
  assert.equal(readOn(score, j, DT, hits)[0].cues.length, MOST_AT_ONCE, 'once they have ended there is room again');
});

testEachVillage('nothing is still turned down after a pause, in another Journey, or once the Journey has ended', (village) => {
  const theft = (j: Journey): GameEvent[] => [{ type: 'steal', x: j.cart.x, fire: 1 }], full = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, music: 1 };
  const j = emptyJourney(village), score = new Score();
  readOn(score, j, DT, theft(j));
  assert.deepEqual(score.onScreen(j).shares, full);
  assert.deepEqual(readOn(score, j, DT)[0].shares, full, 'after a pause, which cuts the short sounds');
  readOn(score, j, DT, theft(j));
  assert.deepEqual(readOn(score, emptyJourney(village), DT)[0].shares, full, 'in another Journey');
  readOn(score, j, DT, theft(j));
  j.outcome = 'arrived';
  assert.deepEqual(score.read(j, [], listenerAt(j.bearer.x)).shares, full, 'at the arrival');
});

// ---------------------------------------------------------------- the way to the speakers

type Flaw = 'cannot read a recording' | 'cannot be made' | 'fails while it is set up' | 'fails while it plays' | 'cannot place a sound left or right';

/** Just enough of a browser's Web Audio for the Instruments to play on. `log` says what reached it. */
function fakeAudio(flaw?: Flaw) {
  const log = { contexts: 0, started: 0, stopped: 0, sides: [] as { value: number }[], closed: false };
    const broken = (): never => { throw new Error('broken'); };
  const setting = () => ({ value: 0, setTargetAtTime: flaw === 'fails while it plays' ? broken : () => {} });
  const node = (more: object = {}) => ({ connect: (to: unknown) => to, gain: setting(), frequency: setting(), Q: setting(), playbackRate: setting(), ...more });
  const source = () => node({ start: () => { log.started++; }, stop: () => { log.stopped++; } });
  class Context {
    state = 'suspended';
    currentTime = 0;
    sampleRate = 8000;
    destination = node();
    constructor() {
      if (flaw === 'cannot be made') throw new Error('no audio device');
      log.contexts++;
    }
    createGain = node;
    createChannelMerger = node;
    createBiquadFilter = flaw === 'fails while it is set up' ? broken : node;
    createWaveShaper = node;
    createOscillator = source;
    createBufferSource = source;
    createBuffer = (_channels: number, length: number) => ({ duration: length / 8000, getChannelData: () => new Float32Array(length) });
    decodeAudioData = (): Promise<object> => (flaw === 'cannot read a recording' ? Promise.reject(new Error('unreadable')) : Promise.resolve({ duration: 1 }));
    createStereoPanner = flaw === 'cannot place a sound left or right' ? undefined : () => {
      const pan = setting();
      log.sides.push(pan);
      return node({ pan });
    };
    resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); }
    suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); }
    close(): Promise<void> { this.state = 'closed'; log.closed = true; return Promise.resolve(); }
  }
  return { Context, log };
}

/** Runs something in a browser whose Web Audio is the given one, or in one without any. Every recording can be downloaded there. */
async function withAudio(Context: unknown, run: () => Promise<void>): Promise<void> {
  const browser = globalThis as { AudioContext?: unknown }, download = globalThis.fetch;
  assert.equal('AudioContext' in browser, false, 'Node itself gives no sound');
  if (Context) browser.AudioContext = Context;
  globalThis.fetch = () => Promise.resolve(new Response(new ArrayBuffer(8)));
  try { await run(); } finally { delete browser.AudioContext; globalThis.fetch = download; }
}

/** Lets the recordings be downloaded and read: here nothing really has to be waited for. */
const recordingsRead = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 20); });

/** A Strike at the left edge of the screen and one at the right edge, over the wind. */
function twoStrikes(): Heard {
  const j = emptyJourney(VILLAGES.ashford), strike = (x: number): GameEvent => ({ type: 'strike', x, face: 1 });
  return new Score().read(j, [strike(-SCREEN / 2), strike(SCREEN / 2)], listenerAt(0));
}

test('sound starts with the first press, not before, and each Move is placed on its side', async () => {
  const { Context, log } = fakeAudio();
  await withAudio(Context, async () => {
    const speakers = new Speakers();
    speakers.play(twoStrikes());
    assert.deepEqual([speakers.running, log.contexts, log.started], [false, 0, 0], 'nothing before a press');
    speakers.start();
    assert.equal(speakers.running, true);
    await recordingsRead();
    const before = log.started, placed = log.sides.length;
    speakers.play(twoStrikes());
    assert.equal(log.started, before + 2, 'both Strikes are played');
    const [left, right] = log.sides.slice(placed).map((side) => side.value);
    assert.ok(left < 0 && right > 0, 'one on the left, one on the right');
    speakers.start(); // a second press changes nothing
    assert.equal(log.contexts, 1);
  });
});

test('the sounds and the Music are each as loud as the player wants, even if that was decided before sound started', async () => {
  const { Context } = fakeAudio(), asked: number[] = [];
  await withAudio(class extends Context {
    createGain = () => ({ connect: (to: unknown) => to, gain: { value: 0, setTargetAtTime: (value: number) => { asked.push(value); } } }) as never;
  }, async () => {
    const speakers = new Speakers();
    speakers.mix({ sounds: 0.5, music: 1 });
    assert.equal(asked.length, 0);
    speakers.start();
    assert.deepEqual(asked.splice(0).slice(-2), [0.25, 1], 'squared, as the ear hears it');
    speakers.mix({ sounds: 1, music: 0.1 });
    assert.deepEqual(asked.map((value) => value.toFixed(2)), ['1.00', '0.01']);
  });
});

test('a phone in silent mode still plays the game, from the first press and only while the player wants to hear something', async () => {
  const { Context } = fakeAudio(), session = { type: 'auto' };
  Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
  try {
    await withAudio(Context, async () => {
      const speakers = new Speakers();
      speakers.want(true);
      assert.equal(session.type, 'auto', 'what other apps play goes on until the first press');
      speakers.start();
      assert.equal(session.type, 'playback');
      speakers.want(false);
      speakers.start(); // any other press
      assert.equal(session.type, 'auto');
      speakers.want(true);
      assert.equal(session.type, 'playback');
    });
  } finally { delete (navigator as { audioSession?: unknown }).audioSession; }
});

test('while the page is hidden sound stops, and it goes on afterwards only if it had started', async () => {
  const { Context, log } = fakeAudio();
  await withAudio(Context, async () => {
    const speakers = new Speakers();
    speakers.rest();
    speakers.wake();
    assert.equal(log.contexts, 0, 'coming back to the page is not a press');
    speakers.start();
    speakers.rest();
    assert.equal(speakers.running, false);
    speakers.wake();
    assert.equal(speakers.running, true);
    assert.equal(log.contexts, 1);
  });
});

test('where there is no sound to be had, nothing is heard and nothing breaks', async () => {
  await withAudio(null, async () => {
    const speakers = new Speakers();
    speakers.start();
    speakers.play(twoStrikes());
    speakers.start(); // a second press changes nothing
    assert.equal(speakers.running, false);
  });
});

for (const flaw of ['cannot be made', 'fails while it is set up', 'fails while it plays'] as const) {
  test(`where the browser's sound ${flaw}, the game goes on in silence`, async (t) => {
    const warned = t.mock.method(console, 'warn', () => {});
    const { Context, log } = fakeAudio(flaw);
    await withAudio(Context, async () => {
      const speakers = new Speakers();
      for (let press = 0; press < 3; press++) { // nothing is thrown, at the first press or later
        speakers.start();
        await recordingsRead();
        speakers.play(twoStrikes());
      }
      assert.equal(speakers.running, false);
      assert.equal(log.contexts, flaw === 'cannot be made' ? 0 : 1, 'it is not tried again at every press');
      assert.equal(log.closed, log.contexts > 0, 'what was opened is closed');
      assert.equal(warned.mock.callCount(), 1, 'the reason is said once');
    });
  });
}

test('where the browser cannot place a sound left or right, it is still heard', async () => {
  const { Context, log } = fakeAudio('cannot place a sound left or right');
  await withAudio(Context, async () => {
    const speakers = new Speakers();
    speakers.start();
    await recordingsRead();
    const before = log.started;
    speakers.play(twoStrikes());
    assert.equal(log.started, before + 2, 'both Strikes are played');
    assert.equal(speakers.running, true);
  });
});

test('a Move whose recording is not ready yet, or cannot be read, is not heard, and the other sounds go on', async () => {
  for (const flaw of [undefined, 'cannot read a recording'] as const) {
    const { Context, log } = fakeAudio(flaw);
    await withAudio(Context, async () => {
      const speakers = new Speakers();
      speakers.start();
      if (flaw) await recordingsRead(); // without a flaw, the Strikes come before the recordings
      const before = log.sides.length; // a short sound is placed when it is played
      speakers.play(twoStrikes());
      assert.equal(log.sides.length, before, 'no Strike is played');
      assert.equal(speakers.running, true, 'the wind is still there');
      await recordingsRead();
      assert.equal(log.sides.length, before, 'nor is it played late');
    });
  }
});

test('a short sound still going when the Journey stops being heard is cut, once, and later ones are heard', async () => {
  const { Context, log } = fakeAudio();
  await withAudio(Context, async () => {
    const speakers = new Speakers();
    speakers.cut(); // before any press there is nothing to cut
    speakers.start();
    await recordingsRead();
    speakers.play(twoStrikes());
    speakers.cut();
    speakers.cut();
    assert.equal(log.stopped, 2, 'both Strikes, and nothing that goes on');
    const before = log.started;
    speakers.play(twoStrikes());
    assert.equal(log.started, before + 2);
    assert.equal(speakers.running, true);
  });
});

test('a short sound that is dropped is stopped, and only that one', async () => {
  const { Context, log } = fakeAudio();
  await withAudio(Context, async () => {
    const speakers = new Speakers(), strikes = twoStrikes();
    speakers.start();
    await recordingsRead();
    speakers.play(strikes);
    speakers.play({ ...strikes, cues: [], dropped: [strikes.cues[0]] });
    speakers.play({ ...strikes, cues: [], dropped: [strikes.cues[0]] }); // already gone
    assert.equal(log.stopped, 1);
    assert.equal(speakers.running, true);
  });
});
