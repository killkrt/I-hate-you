import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/sim/config.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { spawnShade } from '../src/sim/shades.ts';
import type { GameEvent, Input, Journey } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';
import { Speakers } from '../src/sound/instruments.ts';
import { CONTINUOUS_SOUNDS, Score, SHORT_SOUNDS, SILENT_EVENTS, silence, type Cue, type Heard, type Listener } from '../src/sound/score.ts';
import { createBot, STYLES } from '../tools/bot.ts';
import { EVERY_EVENT } from '../tools/sound/stage.ts';
import { emptyJourney, hold, testEachVillage } from './helpers.ts';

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
  assert.ok(new Score().read(j, [], listenerAt(j.bearer.x)).levels.wind > 0);
});

testEachVillage('Strike, Burst, Throw and a Throw landing are heard, each with a sound of its own', (village) => {
  const j = emptyJourney(village);
  spawnShade(j, 'brute', j.bearer.x + 120);
  assert.deepEqual(names(listen(j, DT, { strike: true })), ['strike']);
  assert.deepEqual(names(listen(j, DT, { burst: true })), ['burst']);
  assert.deepEqual(names(listen(j, 2, { throw: true })), ['throw', 'throwLands']);
});

test('silence, which is all there is on a screen or on pause, has nothing in it', () => {
  const nothing = silence();
  assert.deepEqual(nothing.cues, []);
  assert.deepEqual(Object.keys(nothing.levels).sort(), [...CONTINUOUS_SOUNDS].sort());
  for (const sound of CONTINUOUS_SOUNDS) assert.equal(nothing.levels[sound], 0, sound);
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

testEachVillage('every kind of event either starts a sound or is on the list of silent ones', (village) => {
  const j = emptyJourney(village), silent: readonly string[] = SILENT_EVENTS;
  for (const event of Object.values(EVERY_EVENT)) {
    const sounds = new Score().read(j, [event], listenerAt(0)).cues.length > 0;
    assert.notEqual(sounds, silent.includes(event.type), `${event.type} ${sounds ? 'starts a sound and is listed as silent' : 'is neither heard nor listed as silent'}`);
  }
  assert.equal(new Set(silent).size, silent.length, 'no event is listed twice');
});

testEachVillage('the lists of sounds name exactly what can be heard', (village) => {
  const heard = new Score().read(emptyJourney(village), Object.values(EVERY_EVENT), listenerAt(0));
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

testEachVillage('everything that happens in a whole Journey either starts a sound or is on the list of silent ones', (village) => {
  const j = createJourney(7, village), bot = createBot(STYLES.skilled), score = new Score();
  const silent: readonly string[] = SILENT_EVENTS, seen = new Set<string>();
  while (j.outcome === 'travelling' && j.time < 30 * 60) {
    step(j, bot(j));
    for (const event of j.events) {
      const sounds = score.read(j, [event], listenerAt('x' in event ? event.x : 0)).cues.length > 0; // heard from where it happens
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

// ---------------------------------------------------------------- the way to the speakers

type Flaw = 'cannot read a recording' | 'cannot be made' | 'fails while it is set up' | 'fails while it plays' | 'cannot place a sound left or right';

/** Just enough of a browser's Web Audio for the Instruments to play on. `log` says what reached it. */
function fakeAudio(flaw?: Flaw) {
  const log = { contexts: 0, started: 0, sides: [] as { value: number }[], closed: false };
  const setting = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (more: object = {}) => ({ connect: (to: unknown) => to, gain: setting(), frequency: setting(), Q: setting(), playbackRate: setting(), ...more });
  const source = () => node({ start: () => { log.started++; }, stop() {} });
  const broken = (): never => { throw new Error('broken'); };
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
    createBiquadFilter = flaw === 'fails while it is set up' ? broken : node;
    createWaveShaper = node;
    createOscillator = source;
    createBufferSource = source;
    createBuffer = (_channels: number, length: number) => ({ duration: length / 8000, getChannelData: () => new Float32Array(length) });
    decodeAudioData = (): Promise<object> => (flaw === 'cannot read a recording' ? Promise.reject(new Error('unreadable')) : Promise.resolve({ duration: 1 }));
    createStereoPanner = flaw === 'cannot place a sound left or right' ? undefined : flaw === 'fails while it plays' ? broken : () => {
      const pan = setting();
      log.sides.push(pan);
      return node({ pan });
    };
    resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); }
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
    const before = log.started;
    speakers.play(twoStrikes());
    assert.equal(log.started, before + 2, 'both Strikes are played');
    const [left, right] = log.sides.map((side) => side.value);
    assert.ok(left < 0 && right > 0, 'one on the left, one on the right');
    speakers.start(); // a second press changes nothing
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
      const before = log.started;
      speakers.play(twoStrikes());
      assert.equal(log.started, before, 'no Strike is played');
      assert.equal(speakers.running, true, 'the wind is still there');
      await recordingsRead();
      assert.equal(log.started, before, 'nor is it played late');
    });
  }
});
