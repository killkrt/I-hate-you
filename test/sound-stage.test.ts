import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTINUOUS_SOUNDS, Score, SCREEN_SOUNDS, SHORT_SOUNDS, type Cue, type Heard, type Listener } from '../src/sound/score.ts';
import type { GameEvent, Journey } from '../src/sim/types.ts';
import { VILLAGE_IDS } from '../src/sim/campaign.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { hear, musicMoments, RAINY, THIRSTY, toMeasure, usualSetting, type Setting } from '../tools/sound/stage.ts';

test('every short sound of the Score can be started on its own', () => {
  for (const sound of SHORT_SOUNDS) {
    const heard = hear(new Score(), usualSetting(), { start: sound });
    assert.deepEqual(heard.cues.map((cue) => cue.sound), [sound]);
    for (const other of CONTINUOUS_SOUNDS) assert.equal(heard.tones[other].level, 0, `${other} is not switched on`);
  }
});

test('every continuous sound of the Score can be switched on alone, and off', () => {
  for (const sound of CONTINUOUS_SOUNDS) {
    const heard = hear(new Score(), { ...usualSetting(), torch: THIRSTY, rain: RAINY.falling }, { on: [sound] });
    assert.ok(heard.tones[sound].level > 0, `${sound} is heard`);
    for (const other of CONTINUOUS_SOUNDS) if (other !== sound) assert.equal(heard.tones[other].level, 0, `${other} is not`);
    assert.deepEqual(heard.cues, []);
  }
  const nothing = hear(new Score(), usualSetting(), {});
  for (const sound of CONTINUOUS_SOUNDS) assert.equal(nothing.tones[sound].level, 0);
});

test('a short sound starts over the continuous ones that are on', () => {
  const heard = hear(new Score(), usualSetting(), { start: 'burst', on: ['wind'] });
  assert.equal(heard.cues.length, 1);
  assert.ok(heard.tones.wind.level > 0);
});

test('the Music is heard only when it is switched on, and its drums fall apart as the Defence that was set gives way', () => {
  const crumble = (defence: number, night = true): number => hear(new Score(), { ...usualSetting(), night, defence }, { music: true }).music.crumble;
  assert.equal(hear(new Score(), usualSetting(), {}).music.level, 0);
  assert.equal(hear(new Score(), usualSetting(), { music: true }).music.level, 1);
  assert.equal(crumble(1), 0);
  assert.ok(crumble(0.5) > 0 && crumble(0.5) < crumble(0.2));
  assert.equal(crumble(0), 1);
  assert.equal(crumble(0, false), 0, 'not by Day');
});

/** The one short sound started with this setting, if it is heard at all. */
const strike = (setting: Partial<Setting>): Cue | undefined => hear(new Score(), { ...usualSetting(), ...setting }, { start: 'strike' }).cues[0];

test('side and distance say where a sound happens, and the Score places it there', () => {
  assert.equal(strike({ distance: 0 })!.side, 0, 'no distance is the centre of the screen');
  assert.ok(strike({ side: -1, distance: 0.3 })!.side < 0, 'left is left');
  assert.ok(strike({ side: 1, distance: 0.3 })!.side > 0, 'right is right');
  assert.ok(Math.abs(strike({ side: -1, distance: 0.3 })!.side + strike({ side: 1, distance: 0.3 })!.side) < 1e-9, 'as far on one side as on the other');
  assert.ok(strike({ side: 1, distance: 0.5 })!.side > strike({ side: 1, distance: 0.3 })!.side, 'farther to the right is heard farther to the right');
});

test('distance is counted in screens from the centre: the edge is half a screen away, and a screen beyond it is silent', () => {
  const loudness = [0, 0.25, 0.5, 1, 1.4].map((distance) => strike({ distance })!.loudness);
  loudness.slice(1).forEach((fainter, i) => assert.ok(fainter < loudness[i], 'farther is fainter'));
  assert.equal(strike({ distance: 1.5 }), undefined);
  assert.equal(strike({ side: -1, distance: 1.5 }), undefined);
});

/** What the Score is shown for a setting: the Journey, and where it is heard from. */
function shown(setting: Partial<Setting>): { journey: Journey; listener: Listener } {
  let seen: { journey: Journey; listener: Listener } | undefined;
  class Watching extends Score {
    override read(journey: Journey, events: readonly GameEvent[], listener: Listener): Heard {
      seen = { journey, listener };
      return super.read(journey, events, listener);
    }
  }
  hear(new Watching(), { ...usualSetting(), ...setting }, {});
  return seen!;
}

test('the Score is shown a Journey with the Load, the Fire in the Torch, the Village and the Day or Night that were set', () => {
  const usual = shown({}).journey;
  assert.deepEqual([usual.village, usual.phase, usual.load, usual.bearer.torch], [VILLAGES.ashford, 'day', VILLAGES.ashford.startLoad, 8], 'unless told otherwise: the start of a Journey to Ashford');

  assert.equal(shown({ load: 3 }).journey.load, 3);
  assert.equal(shown({ load: 0 }).journey.load, 0);
  assert.equal(shown({ torch: 0.5 }).journey.bearer.torch, 0.5);
  assert.equal(shown({ village: 'hollowmere' }).journey.village, VILLAGES.hollowmere);
  const night = shown({ night: true }).journey;
  assert.equal(night.phase, 'night');
  assert.ok(night.clock > 20 && usual.clock > 20, 'well into the Night, or the Day: far from dusk and dawn');
});

test('the time of day can be set, and the Music is measured at moments that are what their names say', () => {
  assert.equal(shown({ night: true, clock: 6 }).journey.clock, 6);
  const moments = musicMoments('ashford'), mood = (name: string) => moments.find((moment) => moment.name === `pulse, ${name}`)!.heard.music;
  assert.equal(mood('quiet Day').beat, 0);
  assert.ok(mood('nightfall').beat > 0 && mood('nightfall').threat === 0);
  assert.ok(mood('first Shades').threat > 0 && mood('first Shades').threat < mood('holding').threat);
  assert.ok(mood('holding').crumble < 0.1 && mood('breaking').crumble > 0.7);
  assert.ok(mood('Torch low').muffle > 0.8);
  assert.ok(mood('last Fire').warmth < mood('rich Day').warmth);
  for (const { louderThan } of moments) assert.ok(louderThan === undefined || moments.some(({ name }) => name === louderThan));
});

test('the Bearer listens from the centre of the screen, and the Cart is where side and distance say', () => {
  for (const [side, distance] of [[1, 0], [-1, 0.5], [1, 0.5], [1, 1.2]] as const) {
    const { journey, listener } = shown({ side, distance });
    assert.equal(journey.bearer.x, listener.x);
    assert.ok(Math.abs((journey.cart.x - listener.x) / listener.width - side * distance) < 1e-9, `${distance} screens to the ${side < 0 ? 'left' : 'right'}`);
  }
});

test('what is measured is every sound of the Score, alone: short ones with the time they last, continuous ones without', () => {
  const measured = toMeasure();
  assert.deepEqual(measured.map((sound) => sound.name), [...SHORT_SOUNDS, ...CONTINUOUS_SOUNDS]);
  for (const sound of measured) {
    const short = (SHORT_SOUNDS as readonly string[]).includes(sound.name), { cues, tones } = sound.centre;
    assert.equal(sound.lasts !== undefined, short, sound.name);
    if (short) assert.ok(sound.lasts! > 0.05 && sound.lasts! < 5);
    assert.deepEqual(cues.map((cue) => cue.sound), short ? [sound.name] : []);
    for (const other of CONTINUOUS_SOUNDS) assert.equal(tones[other].level > 0, other === sound.name, `${other} while measuring ${sound.name}`);
  }
});

test('a short sound is measured at the centre of the screen at its loudest and usual pitch, and at both edges', () => {
  const nowhere: readonly string[] = ['refused', ...SCREEN_SOUNDS]; // always at the centre
  for (const sound of toMeasure().filter((sound) => sound.lasts !== undefined && !nowhere.includes(sound.name))) {
    const [centre, left, right] = [sound.centre, sound.left!, sound.right!].map((heard) => heard.cues[0]);
    assert.deepEqual([centre.side, centre.loudness, centre.pitch], [0, 1, 1], sound.name);
    assert.ok(left.side < -0.5 && right.side > 0.5, 'well to each side');
    assert.ok(left.loudness > 0.3 && right.loudness > 0.3, 'and still clearly heard');
  }
});

test('a sound the Score gives no side to is measured once, with no left or right, and the Shades of one side on that side only', () => {
  const sides = (name: string): boolean[] => { const { left, right } = toMeasure().find((sound) => sound.name === name)!; return [left !== undefined, right !== undefined]; };
  assert.deepEqual(sides('wind'), [false, false]);
  for (const sound of ['refused', ...SCREEN_SOUNDS]) assert.deepEqual(sides(sound), [false, false], sound);
  assert.deepEqual(sides('thiefLeft'), [true, false]);
  assert.deepEqual(sides('thiefRight'), [false, true]);
});

test('Village, Day or Night and the Rain change the wind, and it is measured as it is in each', () => {
  const wind = (setting: Partial<Setting>): string => JSON.stringify(hear(new Score(), { ...usualSetting(), ...setting }, { on: ['wind'] }).tones.wind);
  const all = VILLAGE_IDS.flatMap((village) => [false, true].map((night) => wind({ village, night })));
  all.push(...Object.values(RAINY).map((rain) => wind({ village: 'hollowmere', rain })));
  assert.equal(new Set(all).size, 8);
  const measured = toMeasure().find((sound) => sound.name === 'wind')!;
  assert.deepEqual(new Set([measured.centre, ...measured.elsewhere].map((heard) => JSON.stringify(heard.tones.wind))), new Set(all));
});

test('measuring twice asks for exactly the same sounds', () => {
  assert.deepEqual(toMeasure(), toMeasure());
});

test('every variant of an event is tried, so that a sound only one of them starts is found', () => {
  /** A Score in which only this event starts a sound. */
  const startedOnlyBy = (starts: (event: GameEvent) => boolean): Score => new (class extends Score {
    override read(journey: Journey, events: readonly GameEvent[], listener: Listener): Heard {
      return super.read(journey, events.filter(starts).map((event) => ({ type: 'strike', x: 'x' in event ? event.x : listener.x, face: 1 })), listener);
    }
  })();
  const only: Array<(event: GameEvent) => boolean> = [
    (e) => e.type === 'followerAttacks' && e.kind === 'slinger',
    (e) => e.type === 'hire' && e.follower === 'lamplighter',
    (e) => e.type === 'shadeDies' && e.kind === 'brute',
    (e) => e.type === 'shadeBurns' && e.kind === 'thief',
    (e) => e.type === 'camp' && !e.made,
    (e) => e.type === 'refused' && e.reason === 'load',
  ];
  for (const starts of only) assert.equal(hear(startedOnlyBy(starts), usualSetting(), { start: 'strike' }).cues.length, 1, String(starts));
});
