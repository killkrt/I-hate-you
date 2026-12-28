import { VILLAGE_IDS, type VillageId } from '../../src/sim/campaign.ts';
import { CFG } from '../../src/sim/config.ts';
import { addFollower, FOLLOWER_KINDS } from '../../src/sim/followers.ts';
import { createJourney } from '../../src/sim/journey.ts';
import { spawnShade } from '../../src/sim/shades.ts';
import type { GameEvent, Journey, ShadeKind, Side } from '../../src/sim/types.ts';
import { VILLAGES } from '../../src/sim/villages.ts';
import { soundOf } from '../../src/sound/places.ts';
import { CONTINUOUS_SOUNDS, lastsFor, NO_MUSIC, Score, SHORT_SOUNDS, silence, WITHOUT_EVENT, type ContinuousSound, type Cue, type Heard, type Listener, type ShortSound } from '../../src/sound/score.ts';

// The stage of the sound test: a Journey set as the author asks, and read by the
// Score like any other. Nothing here decides what is heard: the sound test page and
// the measuring command only choose what the Score is shown. No browser code.

const SCREEN = 356; // world units from the left edge of the screen to the right one, as on a 16:9 screen
const EDGE = 0.5; // the edge of the screen, in screens from its centre

/** Every kind of Shade. */
export const SHADE_KINDS = Object.keys(CFG.SHADES) as ShadeKind[];

/** A sound of the game. A short one says the time it is expected to end within, in seconds; a continuous one has none. */
export type Sound = { name: ShortSound; lasts: number } | { name: ContinuousSound; lasts?: undefined };

/** Every sound the game has, from the Score's own lists: one added there is on the sound test page and among the measures. */
export const SOUNDS: readonly Sound[] = [...SHORT_SOUNDS.map((name) => ({ name, lasts: lastsFor(name) })), ...CONTINUOUS_SOUNDS.map((name) => ({ name }))];

/** What the author sets. */
export interface Setting {
  village: VillageId;
  night: boolean;
  clock?: number; // seconds into the Day or the Night: half way through, unless it is set
  rain?: number; // seconds since a Rain began to fall, less than 0 in its warning: no Rain unless it is set
  load: number;
  torch: number; // Fire in the Torch
  side: Side; // of the screen, where what is heard happens
  stoked: boolean;
  defence: number; // the share of the Defence that is left, from 0 to 1: it counts at Night only
  shades: number; // how many of each kind there are, on each side of the screen
  outcome: Journey['outcome'];
  distance: number; // how far from the centre of the screen that is, in screens: 0.5 is the edge
}

/** The most each of them can be set to on the sound test page. */
export const LARGEST = { load: CFG.HEAVY_AT, torch: CFG.TORCH_MAX, defence: 1, shades: 12, distance: 2 };

/** The end of the warning of a Rain, when the wind is at its hardest, and the middle of the Rain. */
export const RAINY = { warning: -1, falling: CFG.RAIN.LASTS / 2 };

/** The start of a Journey, under a dry sky, heard from where it happens. */
export function usualSetting(village: VillageId = 'ashford'): Setting {
  const { load, bearer } = createJourney(1, VILLAGES[village]);
  return { village, night: false, load, torch: bearer.torch, stoked: false, defence: 1, shades: 1, outcome: 'travelling', side: 1, distance: 0 };
}

/** The Journey the Score is shown, where it is heard from and where what is heard happens: the Bearer at the centre of the screen, the Cart and a Follower at that place, and Shades as far from the centre, on both sides. */
function stage(setting: Setting): { journey: Journey; listener: Listener; there: number } {
  const journey = createJourney(1, VILLAGES[setting.village]), there = journey.bearer.x + setting.side * setting.distance * SCREEN;
  journey.cart.x = there;
  journey.cart.stoke = setting.stoked ? CFG.STOKE_TIME : 0;
  addFollower(journey, 'guard', there);
  journey.followers[0].id = EVERY_EVENT.followerHit.id;
  for (const side of [-1, 1]) for (const kind of SHADE_KINDS) for (let i = 0; i < setting.shades; i++) spawnShade(journey, kind, journey.bearer.x + side * Math.max(1, setting.distance * SCREEN)); // never at the very centre, which is on no side
  journey.outcome = setting.outcome;
  journey.load = setting.outcome === 'lost' ? 0 : setting.load; // that is what losing means
  journey.bearer.torch = setting.torch;
  journey.phase = setting.night ? 'night' : 'day';
  journey.clock = setting.clock ?? (setting.night ? CFG.NIGHT : CFG.DAY) / 2; // far from dusk and dawn
  journey.rains = setting.rain === undefined ? [] : [journey.time - setting.rain]; // in Ashford too, where the game has none
  return { journey, listener: { x: journey.bearer.x, width: SCREEN }, there };
}

/** One event of every kind the rules report, all at x = 0. A new kind does not pass the type check until it is added here. */
export const EVERY_EVENT: { [T in GameEvent['type']]: Extract<GameEvent, { type: T }> } = {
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
  stoneFlies: { type: 'stoneFlies', x: 0 },
  stoneLands: { type: 'stoneLands', x: 0, on: 'ground' },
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

/** The same events in every variant the rules can report, in case a sound is started by one of them only. */
export const EVENTS: readonly GameEvent[] = [
  ...Object.values(EVERY_EVENT),
  ...(['load', 'target'] as const).map((reason): GameEvent => ({ type: 'refused', reason })),
  ...(['wood', 'person'] as const).map((on): GameEvent => ({ type: 'stoneLands', x: 0, on })),
  ...SHADE_KINDS.flatMap((kind): GameEvent[] => [{ type: 'shadeDies', x: 0, kind }, { type: 'shadeBurns', x: 0, kind }]),
  ...FOLLOWER_KINDS.flatMap((kind): GameEvent[] => [{ type: 'followerAttacks', id: 1, kind, x: 0, to: 10 }, { type: 'hire', x: 0, follower: kind }]),
  { type: 'camp', made: false },
];

/** What the Score says is heard when one short sound starts, over the continuous sounds and the Music, if they are switched on. */
export function hear(score: Score, setting: Setting, play: { start?: ShortSound; on?: readonly ContinuousSound[]; music?: boolean }): Heard {
  const { journey, listener, there } = stage(setting);
  const byItself = WITHOUT_EVENT.find((sound) => sound === play.start); // no event starts it: it is asked for
  const events = play.start && !byItself ? eventsThatStart(play.start, score, journey).map((event) => ('x' in event ? { ...event, x: there } : event)) : [];
  if (setting.defence < 1) { // the Score has to see it whole before it gives way
    score.read(journey, [], listener);
    for (const follower of journey.followers) follower.hp *= setting.defence;
  }
  const heard = score.read(journey, events, listener);
  const cues: Cue[] = byItself ? score.withoutEvent(byItself, journey, there, listener) : heard.cues.filter((cue) => cue.sound === play.start);
  const tones = { ...heard.tones };
  for (const sound of CONTINUOUS_SOUNDS) if (!play.on?.includes(sound)) tones[sound] = silence().tones[sound];
  return { ...silence(), cues, tones, music: play.music ? heard.music : NO_MUSIC }; // nothing is turned down: each sound is judged at its own level
}

/** The Score is asked which event starts a sound: one event at a time, each in a Journey of its own, heard from where it happens. */
function eventsThatStart(sound: ShortSound, score: Score, journey: Journey): GameEvent[] {
  const here = { ...journey, cart: { ...journey.cart, x: 0 } }; // some events happen at the Cart, and do not say so
  const event = EVENTS.find((event) => score.read({ ...here }, [event], { x: 0, width: SCREEN }).cues.some((cue) => cue.sound === sound));
  return event ? [event] : [];
}

const SMALL_LOAD = 4; // the end is close
export const THIRSTY = 4; // Fire in a Torch that has room for more: a refill is heard only then

/** A sound alone, as the Score describes it at the centre of the screen and, when the Score gives it a side, at the left edge and at the right edge.
 * One that follows the Load comes with a small one and with a large one too, and one that changes with the Village, the Night, the Rain or the number of Shades comes as it is in each of them. */
export type Measured = Sound & { centre: Heard; left?: Heard; right?: Heard; small?: Heard; large?: Heard; elsewhere: Heard[] };

/** What the measuring command makes: every sound alone, at the start of a Journey to Ashford. */
export function toMeasure(): Measured[] {
  const score = new Score(() => 0.5); // the usual pitch, and the same at every run
  return SOUNDS.map((sound) => {
    const isHeard = (heard: Heard): boolean => (sound.lasts !== undefined ? heard.cues.length : heard.tones[sound.name].level) > 0; // some are silent on purpose, as the wheels and the crows are at Night
    const as = (setting: Partial<Setting>): Heard => hear(score, { ...usualSetting(), ...(sound.name === 'refill' ? { torch: THIRSTY } : sound.name === 'rain' ? { rain: RAINY.falling } : {}), ...setting }, sound.lasts === undefined ? { on: [sound.name] } : { start: sound.name });
    const left = as({ side: -1, distance: EDGE }), right = as({ side: 1, distance: EDGE }), small = as({ load: SMALL_LOAD }), large = as({ load: LARGEST.load });
    const same = (a: Heard, b: Heard): boolean => JSON.stringify(a) === JSON.stringify(b);
    const places = VILLAGE_IDS.flatMap((village) => [false, true].map((night) => ({ village, night }))), rains = Object.values(RAINY).map((rain) => ({ village: 'hollowmere' as const, rain }));
    const centre = as({}), elsewhere = [...places, ...rains].map(as).filter((heard) => !same(heard, centre) && isHeard(heard));
    const crowded = as({ shades: LARGEST.shades });
    if (!same(crowded, centre)) elsewhere.push(crowded);
    if (sound.name.endsWith('Left')) return { ...sound, centre, elsewhere, left }; // only ever heard on its own side
    if (sound.name.endsWith('Right')) return { ...sound, centre, elsewhere, right };
    return { ...sound, centre, elsewhere, ...(same(left, right) ? {} : { left, right }), ...(same(small, large) ? {} : { small, large }) };
  });
}

/** A moment of a Journey at which the Music is measured. */
export interface MusicMoment { name: string; heard: Heard; louderThan?: string; muffled?: boolean }

/** The moments the author chose the Music on, and what must be true of it there. */
export function musicMoments(village: VillageId): MusicMoment[] {
  const score = new Score(() => 0.5), { song } = soundOf(VILLAGES[village]), quiet = `${song}, quiet Day`;
  const at = (name: string, setting: Partial<Setting>, must: Pick<MusicMoment, 'louderThan' | 'muffled'> = {}): MusicMoment =>
    ({ name, heard: hear(score, { ...usualSetting(village), shades: 0, ...setting }, { music: true }), ...must });
  const battle = { night: true, shades: 2, distance: 0.65 }; // as strong as 14 Prowlers beside the Bearer
  return [
    at(quiet, { load: 19 }),
    at(`${song}, rich Day`, { load: LARGEST.load }),
    at(`${song}, nightfall`, { night: true, clock: 6, load: 25 }),
    at(`${song}, first Shades`, { night: true, clock: 20, shades: 1, distance: 1.14, torch: 7, load: 25 }),
    at(`${song}, holding`, { ...battle, torch: 6, load: 25, defence: 0.95 }, { louderThan: quiet }),
    at(`${song}, breaking`, { ...battle, torch: 5, load: 14, defence: 0.15 }, { louderThan: quiet }),
    at(`${song}, Torch low`, { ...battle, torch: 0.6, load: 14, defence: 0.5 }, { muffled: true }),
    at(`${song}, last Fire`, { night: true, clock: 75, shades: 1, distance: 0.9, torch: 3, load: 2, defence: 0.2 }),
    at(`${song}, dawn`, { night: true, clock: 99, torch: 5, load: 12, defence: 0.5 }),
  ];
}
