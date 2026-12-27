import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/sim/config.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { spawnShade } from '../src/sim/shades.ts';
import { NO_INPUT, type GameEvent, type Input, type Journey } from '../src/sim/types.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { Speakers } from '../src/sound/instruments.ts';
import { CONTINUOUS_SOUNDS, Score, SHORT_SOUNDS, SILENT_EVENTS, type Cue, type Listener } from '../src/sound/score.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { emptyJourney, testEachVillage } from './helpers.ts';

const SCREEN = 400; // world units from the left edge of the screen to the right one
const listenerAt = (x: number): Listener => ({ x, width: SCREEN });

/** Holds the given buttons for some seconds, with the screen centred on the Bearer, and returns every short sound that started. */
function listen(j: Journey, seconds: number, input: Partial<Input> = {}, score = new Score()): Cue[] {
  const cues: Cue[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(j, { ...NO_INPUT, ...input });
    cues.push(...score.read(j, j.events, listenerAt(j.bearer.x)).cues);
  }
  return cues;
}
const names = (cues: Cue[]): string[] => cues.map((cue) => cue.sound);

test('the wind is heard during a Journey', () => {
  const j = emptyJourney(VILLAGES.ashford);
  assert.ok(new Score().read(j, [], listenerAt(j.bearer.x)).levels.wind > 0);
});

test('Strike, Burst, Throw and a Throw landing are heard, each with a sound of its own', () => {
  const j = emptyJourney(VILLAGES.ashford);
  spawnShade(j, 'brute', j.bearer.x + 120);
  assert.deepEqual(names(listen(j, DT, { strike: true })), ['strike']);
  assert.deepEqual(names(listen(j, DT, { burst: true })), ['burst']);
  assert.deepEqual(names(listen(j, 2, { throw: true })), ['throw', 'throwLands']);
});

/** The sound of a Strike that happens this far to the right of the centre of the screen. */
function strikeAt(offset: number, score = new Score()): Cue | undefined {
  const j = emptyJourney(VILLAGES.ashford);
  step(j, { ...NO_INPUT, strike: true });
  return score.read(j, j.events, listenerAt(j.bearer.x - offset)).cues[0];
}

test('a Move is heard from the side of the screen where it happens', () => {
  assert.ok(strikeAt(-100)!.side < 0, 'left is left');
  assert.ok(strikeAt(100)!.side > 0, 'right is right');
  assert.equal(strikeAt(0)!.side, 0, 'the centre is the middle');
  assert.ok(strikeAt(150)!.side > strikeAt(50)!.side, 'further right is further right');
  assert.equal(strikeAt(-SCREEN / 2)!.side, -1, 'the left edge is all the way left');
  assert.equal(strikeAt(SCREEN)!.side, 1, 'and nothing is further than all the way');
});

const loudness = (cue: Cue | undefined): number => cue?.loudness ?? 0; // what is not heard has none

test('a Move is fainter the farther it is, and silent about one screen beyond the edge', () => {
  const edge = SCREEN / 2, offsets = [0, 100, edge, edge + 150, edge + 300];
  offsets.slice(1).forEach((offset, i) => assert.ok(loudness(strikeAt(offset)) < loudness(strikeAt(offsets[i])), `${offset} is fainter than ${offsets[i]}`));
  assert.ok(loudness(strikeAt(edge)) > 0.3, 'the edge of the screen is still clearly heard');
  assert.ok(loudness(strikeAt(edge + 300)) > 0, 'well beyond the edge is faint, not silent');
  assert.equal(strikeAt(edge + SCREEN), undefined, 'one screen beyond the edge is silent');
  assert.equal(strikeAt(edge + 3 * SCREEN), undefined, 'and so is everything farther');
  for (const offset of [100, edge, edge + 300, edge + SCREEN]) assert.equal(loudness(strikeAt(-offset)), loudness(strikeAt(offset)), 'left and right alike');
  assert.ok(loudness(strikeAt(0)) <= 1);
});

/** One event of every kind the rules report, all at x = 0. A new kind does not pass the type check until it is added here. */
const EVERY_EVENT: { [T in GameEvent['type']]: Extract<GameEvent, { type: T }> } = {
  gain: { type: 'gain', x: 0, fire: 1 },
  spend: { type: 'spend', x: 0, fire: 1 },
  steal: { type: 'steal', x: 0, fire: 1 },
  refused: { type: 'refused', reason: 'torch' },
  strike: { type: 'strike', x: 0, face: 1 },
  burst: { type: 'burst', x: 0 },
  throw: { type: 'throw', x: 0 },
  throwLands: { type: 'throwLands', x: 0 },
  struck: { type: 'struck', x: 0 },
  fall: { type: 'fall', x: 0 },
  rise: { type: 'rise', x: 0 },
  shadeHit: { type: 'shadeHit', id: 1, x: 0 },
  shadeDies: { type: 'shadeDies', x: 0, kind: 'prowler' },
  shadeBurns: { type: 'shadeBurns', x: 0, kind: 'prowler' },
  lurkerWakes: { type: 'lurkerWakes', x: 0 },
  followerHit: { type: 'followerHit', id: 1 },
  followerAttacks: { type: 'followerAttacks', id: 1, kind: 'guard', x: 0, to: 10 },
  followerDies: { type: 'followerDies', x: 0 },
  barricadeHit: { type: 'barricadeHit', x: 0 },
  barricadeBreaks: { type: 'barricadeBreaks', x: 0 },
  hire: { type: 'hire', x: 0, follower: 'guard' },
  build: { type: 'build', x: 0 },
  stoke: { type: 'stoke' },
  camp: { type: 'camp', made: true },
  nightfall: { type: 'nightfall', night: 1 },
  dawn: { type: 'dawn', day: 2 },
  arrived: { type: 'arrived' },
  lost: { type: 'lost' },
};

test('every kind of event either starts a sound or is on the list of silent ones', () => {
  const j = emptyJourney(VILLAGES.ashford), silent: readonly string[] = SILENT_EVENTS;
  for (const event of Object.values(EVERY_EVENT)) {
    const sounds = new Score().read(j, [event], listenerAt(0)).cues.length > 0;
    assert.notEqual(sounds, silent.includes(event.type), `${event.type} ${sounds ? 'starts a sound and is listed as silent' : 'is neither heard nor listed as silent'}`);
  }
  assert.equal(new Set(silent).size, silent.length, 'no event is listed twice');
});

test('the lists of sounds name exactly what can be heard', () => {
  const heard = new Score().read(emptyJourney(VILLAGES.ashford), Object.values(EVERY_EVENT), listenerAt(0));
  assert.deepEqual(new Set(names(heard.cues)), new Set(SHORT_SOUNDS));
  assert.deepEqual(Object.keys(heard.levels).sort(), [...CONTINUOUS_SOUNDS].sort());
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

test('a Move never sounds quite the same twice, and the difference comes from a chance of the Score, not the Journey', () => {
  const j = emptyJourney(VILLAGES.ashford), score = new Score();
  const pitches = listen(j, 4, { strike: true }, score).map((cue) => cue.pitch);
  assert.ok(pitches.length > 5 && new Set(pitches).size === pitches.length, 'every Strike has its own pitch');
  for (const pitch of pitches) assert.ok(pitch > 0.85 && pitch < 1.15, 'close to the usual one');

  const low = strikeAt(0, new Score(() => 0))!.pitch, high = strikeAt(0, new Score(() => 0.999))!.pitch;
  assert.ok(low < 1 && high > 1, 'the chance given to the Score is the one that decides');

  const before = structuredClone(j);
  score.read(j, [EVERY_EVENT.strike, EVERY_EVENT.burst, EVERY_EVENT.throw, EVERY_EVENT.throwLands], listenerAt(0));
  assert.deepEqual(j, before, 'the Journey and its seed are untouched');
});

test('where there is no sound to be had, nothing is heard and nothing breaks', () => {
  assert.equal('AudioContext' in globalThis, false, 'Node gives no sound, like a browser without Web Audio');
  const speakers = new Speakers(), j = emptyJourney(VILLAGES.ashford);
  speakers.start();
  speakers.play(new Score().read(j, Object.values(EVERY_EVENT), listenerAt(0)));
  speakers.start(); // a second press changes nothing
  assert.equal(speakers.running, false);
});
