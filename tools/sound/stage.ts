import { VILLAGE_IDS, type VillageId } from '../../src/sim/campaign.ts';
import { CFG } from '../../src/sim/config.ts';
import { FOLLOWER_KINDS } from '../../src/sim/followers.ts';
import { createJourney } from '../../src/sim/journey.ts';
import type { GameEvent, Journey, ShadeKind, Side } from '../../src/sim/types.ts';
import { VILLAGES } from '../../src/sim/villages.ts';
import { lastsFor } from '../../src/sound/instruments.ts';
import { BY_CHANCE, CONTINUOUS_SOUNDS, Score, SHORT_SOUNDS, silence, type ContinuousSound, type Cue, type Heard, type Listener, type ShortSound } from '../../src/sound/score.ts';

// The stage of the sound test: a Journey set as the author asks, and read by the
// Score like any other. Nothing here decides what is heard: the sound test page and
// the measuring command only choose what the Score is shown. No browser code.

const SCREEN = 356; // world units from the left edge of the screen to the right one, as on a 16:9 screen
const EDGE = 0.5; // the edge of the screen, in screens from its centre

/** A sound of the game. A short one says the time it is expected to end within, in seconds; a continuous one has none. */
export type Sound = { name: ShortSound; lasts: number } | { name: ContinuousSound; lasts?: undefined };

/** Every sound the game has, from the Score's own lists: one added there is on the sound test page and among the measures. */
export const SOUNDS: readonly Sound[] = [...SHORT_SOUNDS.map((name) => ({ name, lasts: lastsFor(name) })), ...CONTINUOUS_SOUNDS.map((name) => ({ name }))];

/** What the author sets. */
export interface Setting {
  village: VillageId;
  night: boolean;
  load: number;
  torch: number; // Fire in the Torch
  side: Side; // of the screen, where what is heard happens
  outcome: Journey['outcome'];
  distance: number; // how far from the centre of the screen that is, in screens: 0.5 is the edge
}

/** The most each of them can be set to on the sound test page. */
export const LARGEST = { load: CFG.HEAVY_AT, torch: CFG.TORCH_MAX, distance: 2 };

/** The start of a Journey, heard from where it happens. */
export function usualSetting(village: VillageId = 'ashford'): Setting {
  const { load, bearer } = createJourney(1, VILLAGES[village]);
  return { village, night: false, load, torch: bearer.torch, outcome: 'travelling', side: 1, distance: 0 };
}

/** The Journey the Score is shown, where it is heard from and where what is heard happens: the Bearer at the centre of the screen, the Cart at that place. */
function stage(setting: Setting): { journey: Journey; listener: Listener; there: number } {
  const journey = createJourney(1, VILLAGES[setting.village]), there = journey.bearer.x + setting.side * setting.distance * SCREEN;
  journey.cart.x = there;
  journey.outcome = setting.outcome;
  journey.load = setting.outcome === 'lost' ? 0 : setting.load; // that is what losing means
  journey.bearer.torch = setting.torch;
  journey.phase = setting.night ? 'night' : 'day';
  journey.clock = (setting.night ? CFG.NIGHT : CFG.DAY) / 2; // far from dusk and dawn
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
const EVENTS: readonly GameEvent[] = [
  ...Object.values(EVERY_EVENT),
  ...(['load', 'target'] as const).map((reason): GameEvent => ({ type: 'refused', reason })),
  ...(Object.keys(CFG.SHADES) as ShadeKind[]).flatMap((kind): GameEvent[] => [{ type: 'shadeDies', x: 0, kind }, { type: 'shadeBurns', x: 0, kind }]),
  ...FOLLOWER_KINDS.flatMap((kind): GameEvent[] => [{ type: 'followerAttacks', id: 1, kind, x: 0, to: 10 }, { type: 'hire', x: 0, follower: kind }]),
  { type: 'camp', made: false },
];

/** What the Score says is heard when one short sound starts, over the continuous sounds that are switched on. */
export function hear(score: Score, setting: Setting, play: { start?: ShortSound; on?: readonly ContinuousSound[] }): Heard {
  const { journey, listener, there } = stage(setting);
  const byItself = BY_CHANCE.find((sound) => sound === play.start); // no event starts it: it is asked for
  const events = play.start && !byItself ? eventsThatStart(play.start, score, journey).map((event) => ('x' in event ? { ...event, x: there } : event)) : [];
  const heard = score.read(journey, events, listener);
  const cues: Cue[] = byItself ? score.byChance(byItself, journey, there, listener) : heard.cues.filter((cue) => cue.sound === play.start);
  const tones = { ...heard.tones };
  for (const sound of CONTINUOUS_SOUNDS) if (!play.on?.includes(sound)) tones[sound] = silence().tones[sound];
  return { cues, tones };
}

/** The Score is asked which event starts a sound: one event at a time, heard from where it happens. */
function eventsThatStart(sound: ShortSound, score: Score, journey: Journey): GameEvent[] {
  const here = { ...journey, cart: { ...journey.cart, x: 0 } }; // some events happen at the Cart, and do not say so
  const event = EVENTS.find((event) => score.read(here, [event], { x: 0, width: SCREEN }).cues.some((cue) => cue.sound === sound));
  return event ? [event] : [];
}

const SMALL_LOAD = 4; // the end is close

/** A sound alone, as the Score describes it at the centre of the screen and, when the Score gives it a side, at the left edge and at the right edge.
 * One that follows the Load comes with a small one and with a large one too, and one that changes with the Village or the Night comes as it is in each of them. */
export type Measured = Sound & { centre: Heard; left?: Heard; right?: Heard; small?: Heard; large?: Heard; elsewhere: Heard[] };

/** What the measuring command makes: every sound alone, at the start of a Journey to Ashford. */
export function toMeasure(): Measured[] {
  const score = new Score(() => 0.5); // the usual pitch, and the same at every run
  return SOUNDS.map((sound) => {
    const as = (setting: Partial<Setting>): Heard => hear(score, { ...usualSetting(), ...setting }, sound.lasts === undefined ? { on: [sound.name] } : { start: sound.name });
    const left = as({ side: -1, distance: EDGE }), right = as({ side: 1, distance: EDGE }), small = as({ load: SMALL_LOAD }), large = as({ load: LARGEST.load });
    const same = (a: Heard, b: Heard): boolean => JSON.stringify(a) === JSON.stringify(b);
    const centre = as({}), elsewhere = VILLAGE_IDS.flatMap((village) => [false, true].map((night) => as({ village, night }))).filter((heard) => !same(heard, centre));
    return { ...sound, centre, elsewhere, ...(same(left, right) ? {} : { left, right }), ...(same(small, large) ? {} : { small, large }) };
  });
}
