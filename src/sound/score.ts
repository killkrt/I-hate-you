import { cartSpeed, isTravelling, lightRadius } from '../sim/cart.ts';
import { CFG } from '../sim/config.ts';
import { LOW_LOAD, LOW_TORCH } from '../sim/fire.ts';
import { torchSize } from '../sim/improvements.ts';
import { clamp, lerp } from '../sim/math.ts';
import type { GameEvent, Journey, ShadeKind, Side } from '../sim/types.ts';
import type { SongName } from './matter.ts';
import { soundOf, type Wind } from './places.ts';
import type { Channel } from './settings.ts';

// The Score decides what should be heard. It reads the Journey and never changes
// it, never calls a rule that does and never draws from the Journey's seed. No
// browser code here: how each sound is made is in instruments.ts.

/** Every sound that starts, plays once and ends. */
export const SHORT_SOUNDS = [
  'strike', 'burst', 'throw', 'throwLands', 'steal', 'gather', 'stoke', 'fall', 'rise',
  'torchLow', 'torchFull', 'step', 'struck', 'refused', 'hire', 'build', 'makeCamp', 'breakCamp',
  'guardBlow', 'slingerShot', 'followerHit', 'followerDies', 'barricadeHit', 'barricadeBreaks',
  'shadeHit', 'shadeDies', 'shadeBurns', 'ambush',
  'stoneFlies', 'stoneOnWood', 'stoneOnPerson', 'stoneOnGround',
  'creak', 'crow',
  'menuMove', 'menuPress', 'menuBack', 'menuBuy', 'menuRefused',
] as const;
export type ShortSound = (typeof SHORT_SOUNDS)[number];

/** The short sounds that come by themselves, now and then. How often is a setting of each Village. */
export const BY_CHANCE = ['creak', 'crow'] as const satisfies readonly ShortSound[];
export type ChanceSound = (typeof BY_CHANCE)[number];

/** Those of them never heard at Night: when the crows fall silent, the danger is near. */
const ONLY_BY_DAY: readonly ChanceSound[] = ['crow'];

/** The short sounds that answer the player on a screen: moving to another button, pressing one, going back, buying an Improvement, and not having the Fire for it. */
export const SCREEN_SOUNDS = ['menuMove', 'menuPress', 'menuBack', 'menuBuy', 'menuRefused'] as const satisfies readonly ShortSound[];
export type ScreenSound = (typeof SCREEN_SOUNDS)[number];

/** The short sounds no event starts: those that come by chance, the steps of the Bearer, what the Torch says of itself and the answers of the screens. */
export const WITHOUT_EVENT = [...BY_CHANCE, 'step', 'torchLow', 'torchFull', ...SCREEN_SOUNDS] as const satisfies readonly ShortSound[];
export type EventlessSound = (typeof WITHOUT_EVENT)[number];

/** Every sound that goes on for as long as its level is above zero. */
export const CONTINUOUS_SOUNDS = [
  'wind', 'rain', 'cartFire', 'torch', 'refill', 'wheels',
  'prowlerLeft', 'prowlerRight', 'thiefLeft', 'thiefRight', 'bruteLeft', 'bruteRight', 'lurkerLeft', 'lurkerRight', 'hurlerLeft', 'hurlerRight', // never one voice per Shade: one per kind and per side of the screen
] as const;
export type ContinuousSound = (typeof CONTINUOUS_SOUNDS)[number];

/** How important a sound is, from 1, what decides the Journey, to 5, the ambience. While a sound plays, those of the ranks below it are turned down. */
export const RANKS = [1, 2, 3, 4, 5] as const;
export type Rank = (typeof RANKS)[number];
/** What can be turned down as a whole: the sounds of a rank, or the Music. */
export type Part = Rank | 'music';

/** The rank of every short sound, and the seconds within which it ends. */
const SHORT: Record<ShortSound, { rank: Rank; lasts: number }> = {
  // what decides the Journey: the Torch going out and Fire being stolen
  steal: { rank: 1, lasts: 0.8 }, fall: { rank: 1, lasts: 1.45 }, torchLow: { rank: 1, lasts: 0.55 },
  // the Bearer's Moves, and what the Bearer has to know at once
  strike: { rank: 2, lasts: 0.5 }, burst: { rank: 2, lasts: 1.7 }, throw: { rank: 2, lasts: 0.55 }, throwLands: { rank: 2, lasts: 0.95 },
  rise: { rank: 2, lasts: 0.95 }, struck: { rank: 2, lasts: 0.4 }, refused: { rank: 2, lasts: 0.15 },
  // the Shades
  shadeHit: { rank: 3, lasts: 0.6 }, shadeDies: { rank: 3, lasts: 1.55 }, shadeBurns: { rank: 3, lasts: 0.5 }, ambush: { rank: 3, lasts: 1.2 },
  stoneFlies: { rank: 3, lasts: 1.35 }, stoneOnWood: { rank: 3, lasts: 0.6 }, stoneOnPerson: { rank: 3, lasts: 0.5 }, stoneOnGround: { rank: 3, lasts: 0.75 },
  // the Caravan: Followers, barricades, and what the Bearer does for it
  gather: { rank: 4, lasts: 0.35 }, stoke: { rank: 4, lasts: 2.1 }, torchFull: { rank: 4, lasts: 1.1 }, hire: { rank: 4, lasts: 0.85 },
  build: { rank: 4, lasts: 1.4 }, makeCamp: { rank: 4, lasts: 1.95 }, breakCamp: { rank: 4, lasts: 0.9 }, guardBlow: { rank: 4, lasts: 0.5 },
  slingerShot: { rank: 4, lasts: 0.4 }, followerHit: { rank: 4, lasts: 0.4 }, followerDies: { rank: 4, lasts: 1.65 }, barricadeHit: { rank: 4, lasts: 0.4 },
  barricadeBreaks: { rank: 4, lasts: 2.3 },
  // the ambience, and the screens, where nothing else is heard
  step: { rank: 5, lasts: 0.5 }, creak: { rank: 5, lasts: 3.2 }, crow: { rank: 5, lasts: 3.9 }, menuMove: { rank: 5, lasts: 0.2 },
  menuPress: { rank: 5, lasts: 0.3 }, menuBack: { rank: 5, lasts: 0.4 }, menuBuy: { rank: 5, lasts: 0.85 }, menuRefused: { rank: 5, lasts: 0.3 },
};

/** The rank of every continuous sound. Only the Shades turn others down for as long as they are heard: the rest is nearly always there, and nothing would ever be at its usual level. The Torch does so in its gasps, when it is low. */
const CONTINUOUS: Record<ContinuousSound, Rank> = {
  torch: 1,
  prowlerLeft: 3, prowlerRight: 3, thiefLeft: 3, thiefRight: 3, bruteLeft: 3, bruteRight: 3, lurkerLeft: 3, lurkerRight: 3, hurlerLeft: 3, hurlerRight: 3,
  refill: 4,
  wind: 5, rain: 5, cartFire: 5, wheels: 5,
};

export const rankOf = (sound: ShortSound | ContinuousSound): Rank => (sound in SHORT ? SHORT[sound as ShortSound].rank : CONTINUOUS[sound as ContinuousSound]);

/** How long a short sound lasts, in seconds. */
export const lastsFor = (sound: ShortSound): number => SHORT[sound].lasts;

type EventType = GameEvent['type'];

/** The short sound each event starts. */
const SOUND_OF: Partial<Record<EventType, ShortSound>> = {
  strike: 'strike', burst: 'burst', throw: 'throw', throwLands: 'throwLands',
  steal: 'steal', gain: 'gather', stoke: 'stoke', fall: 'fall', rise: 'rise',
  struck: 'struck', refused: 'refused', hire: 'hire', build: 'build',
  followerHit: 'followerHit', followerDies: 'followerDies', barricadeHit: 'barricadeHit', barricadeBreaks: 'barricadeBreaks',
  shadeHit: 'shadeHit', shadeDies: 'shadeDies', shadeBurns: 'shadeBurns', lurkerWakes: 'ambush', stoneFlies: 'stoneFlies',
};

/** What a stone lands on is heard, in place of the usual blow on it. */
const STONE_ON = { wood: 'stoneOnWood', person: 'stoneOnPerson', ground: 'stoneOnGround' } as const satisfies Record<string, ShortSound>;

/** The same, for the events that sound different from one time to the next. */
function soundFor(event: GameEvent): ShortSound | undefined {
  if (event.type === 'followerAttacks') return event.kind === 'slinger' ? 'slingerShot' : 'guardBlow';
  if (event.type === 'stoneLands') return STONE_ON[event.on];
  if (event.type === 'camp') return event.made ? 'makeCamp' : 'breakCamp';
  return SOUND_OF[event.type];
}

/** What can happen to many Shades in the same moment. */
const TO_MANY: readonly ShortSound[] = ['shadeHit', 'shadeDies', 'shadeBurns'];

/** Events that are silent on purpose, each for its reason. */
export const SILENT_EVENTS: readonly EventType[] = [
  'spend', // always comes with what the Fire was spent on: a hire, a barricade, a Stoke, a rise. Only that is heard
  'nightfall', 'dawn', // heard in the wind, which drops or opens up again
  'arrived', 'lost', // heard in the Cart's fire, which flares or dies
];

/** Who hears: the centre of the screen, and how wide the screen is, in world units. */
export interface Listener { x: number; width: number }

// ---- tuning
const EDGE_SIDE = 0.8; // how far to one side the edge of the screen is heard; 1 would be one ear only
const SILENT_BEYOND_EDGE = 1; // screens beyond the edge at which nothing is heard any more
const FALL_OFF = 1.5; // above 1, loudness drops faster near the listener than far away
const FALL_OFF_OF: Partial<Record<ShortSound, number>> = { steal: 0.5 }; // a theft is still clear well off the screen: the player has to run back
const ARRIVAL_FALL_OFF = 0.5; // the flare of an arrival carries as far as a theft does
const PITCH_SPREAD = 0.07; // how far above or below its usual pitch a short sound can be
const CART_FIRE = { least: 0.24, most: 0.48 }; // how loud the Cart's fire is with next to no Load and with a full one; only the flare of an arrival is at 1
const TORCH = { usual: 0.75, last: 1 }; // how loud the Torch is above its warning, and when it is about to go out: louder, not fainter, or nobody would notice
const HEARTH = { gone: 0.9, fallOff: 1.5 }; // screens beyond the edge of its light at which the Cart's fire is not heard any more, and how fast it fades on the way there
const GASPS = { first: 2.6, last: 0.7 }; // seconds from one gasp of the Torch to the next, as soon as it is below its warning and when it is about to go out
const THIRST = 0.8; // Fire that has to be missing from the Torch for the end of a refill to be heard: not after every Strike beside the Cart
const DUSK = 26, DAWN = 9; // seconds before nightfall in which the wind begins to darken, and seconds before and after dawn in which it opens up: as long as the sky takes
const NIGHTFALL = 4; // seconds the wind takes to be wholly that of the Night, once Night has fallen
const HUSH = { level: 0.25, after: 4, until: 14 }; // at nightfall the wind drops to this share of itself, then comes back
const SWELL = { level: 1.25, after: 6, until: 18 }; // at dawn it rises to this much of itself, then settles
const RAIN = { comesIn: 3, goesOut: 5 }; // seconds the Rain takes to be heard in full once it falls, and to fade once it has ended
/** The wind of a Rain: what it is at its hardest, and how it gets there. A share of it comes in the first seconds of the warning, to be noticed, and the rest until the Rain falls; then it gives way to the Rain, and settles after it. */
const GALE = { level: 1, body: 0.45, broken: 0.6, atOnce: 0.6, within: 4, underRain: 0.5, givesWay: 4, settles: 10 };
const LEAST_WAIT = 0.4; // what comes by itself waits between this share of its usual time and as much above it as this is below
const AROUND = { nearest: 0.35, farthest: 0.7 }; // screens from the centre at which what comes by itself happens: never in the middle, where it would seem to come from the Cart, nor too far to be noticed
const WHEELS = { least: 0.5, most: 0.8 }; // how loud the wheels are under next to no Load and under a full one
const STEP = 11.5; // world units from one step of the Bearer to the next: half of the walk that is drawn
const SHADE_FALL_OFF = 4; // Shades fade with distance much faster than the rest: many far away must not sound like one that is near
const ONE_SHADE = 0.35; // how loud a single Shade is at the centre of the screen; each one more adds as large a share of what is left up to 1
export const MOST_AT_ONCE = 8; // short sounds playing together: only the worst moments of a crowded Night have more
/** How much of each rank, and of the Music, is left while a sound of a rank above it plays at its loudest. */
const LEAVES: Record<Rank, Partial<Record<Part, number>>> = {
  1: { 2: 0.36, 3: 0.27, 4: 0.25, 5: 0.25, music: 0.35 },
  2: { 3: 0.55, 4: 0.5, 5: 0.5, music: 0.6 },
  3: { 4: 0.65, 5: 0.6 },
  4: { 5: 0.8 },
  5: {},
};
const BACK_IN = 1.5; // seconds a rank would take to come back from silence, once nothing holds it down
const UNDER_SCREENS = { share: 0.5, least: 0.1 }; // how much of the Journey's wind goes on under a screen, and the least of it: it is heard even if the Journey was paused in the hush of nightfall
const BREAKS_AT = 0.5; // how broken a fire is as soon as it falls below its warning; it is wholly so when nothing is left

const BEAT = { from: 0.3, full: 0.75, byDay: 0.75, shades: 2 }; // how dark it is when the beat of the Music begins to come in and when it is all there; how much of it Shades bring by Day, and how strong they must be for that
const THREAT = { many: 7.5, fallOff: 1 }; // the strength of the Shades nearby at which the Music is nearly two thirds of the way to its fullest, and how fast one counts less with distance
const MUFFLED = { atWarning: 0.35, belowShare: 0.6 }; // how muffled the Music is when the Torch reaches its warning, and the share of a full Torch below which it begins to be
const MUSIC_UNDER_SCREENS = { level: 0.25, warmth: 0.5, muffle: 0.35 }; // how quiet, how warm and how far away the Music is under a screen
const FAREWELL = { from: 0.3, gone: 0.8 }; // how much of an arrival has passed when the Music, wide open, begins to fade, and when it is gone
const SINKS = { muffled: 0.35, gone: 0.6 }; // the same for the loss of the Fire: when it is wholly muffled, and when it is gone
const CRUMBLE = 1.3; // above 1, the first blows the Defence takes are heard less than the last ones

/** One short sound to start. */
export interface Cue {
  sound: ShortSound;
  side: number; // from -1, the left ear only, to 1, the right ear only; 0 is the middle
  loudness: number; // above 0, up to 1 at the centre of the screen
  pitch: number; // around 1, the usual pitch: no two are quite the same
}

/** How a continuous sound is now. */
export interface Tone {
  level: number; // from 0, silent, to 1
  side: number; // as for a short sound
  body: number; // from 0, thin, to 1, full and deep
  broken: number; // from 0, steady, to 1, coming and going in gasps
  pace: number; // around 1, the usual one: how fast what is heard goes
  near: number; // from 0, so far that it is dull, to 1, close and clear
}

/** Which Song the Music is and how it is now: every number is from 0 to 1. */
export interface Mood {
  song: SongName | null; // the one of the Village; none when there is no Music
  level: number; // 0 when there is no Music
  night: number; // from the harmony of the Day to that of the Night
  beat: number; // from only atmosphere to a full beat
  threat: number; // how many blows there are, and how loud and bright what moves with them is
  warmth: number; // from one cold note to a full, warm chord
  muffle: number; // from open to almost nothing left
  crumble: number; // from solid drums to ones that fall apart
}

/** What should be heard now. */
export interface Heard {
  cues: Cue[];
  dropped: readonly Cue[]; // short sounds started before, to be stopped to make room
  tones: Record<ContinuousSound, Tone>;
  shares: Record<Part, number>; // how much of each rank and of the Music is heard, from 0 to 1: less while something more important plays
  music: Mood;
}

const ALL: Heard['shares'] = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, music: 1 }; // nothing is turned down

export const SILENT: Tone = { level: 0, side: 0, body: 0, broken: 0, pace: 1, near: 1 };

export const NO_MUSIC: Mood = { song: null, level: 0, night: 0, beat: 0, threat: 0, warmth: 0, muffle: 0, crumble: 0 };

/** Nothing to hear: for a hidden page and for when sounds and Music are off. */
export function silence(): Heard {
  return { cues: [], dropped: [], shares: ALL, music: NO_MUSIC, tones: Object.fromEntries(CONTINUOUS_SOUNDS.map((sound) => [sound, SILENT])) as Heard['tones'] };
}

/** A short sound that was started, and the seconds until it ends. */
interface Playing { cue: Cue; left: number }

export class Score {
  readonly on: Record<Channel, boolean> = { sounds: true, music: true }; // what the player wants to hear
  private readonly chance: () => number;
  private readonly waits: Partial<Record<ChanceSound, number>> = {}; // seconds of the Journey until each is heard again
  private time = 0; // of the Journey, when it was last read
  private bearerX = 0; // where the Bearer was then
  private walked = 0; // how far since the last step that was heard
  private gasp = 0; // seconds until the Torch gasps again, once it is low
  private journey: Journey | null = null; // the one last read
  private playing: Playing[] = []; // the short sounds started and not ended yet, from the oldest
  private shares = ALL;
  private defended: { journey: Journey; most: number } | null = null; // the Journey whose Defence was last read, and the most it had since nightfall
  private thirsty = false; // whether the Torch has been low enough for the end of its refill to be heard

  /** `chance` gives the variations between one sound and the next: a source of its own, never the Journey's seed. */
  constructor(chance: () => number = Math.random) { this.chance = chance; }

  /** `ended` is how much of its ending has passed, from 0 to 1, once a Journey is over: its own clock has stopped by then. */
  read(j: Journey, events: readonly GameEvent[], listener: Listener, ended = 0): Heard {
    const crumble = this.crumble(j), music = !this.on.music ? NO_MUSIC : j.outcome === 'travelling' ? mood(j, listener, crumble) : ending(j, ended); // the Defence is followed even with the Music off: it can be turned on in the middle of a Night
    if (!this.on.sounds) return { ...silence(), music };
    const started: Cue[] = [];
    events.forEach((event, i) => {
      const sound = soundFor(event), x = placeOf(event, j, listener);
      if (!sound || x === undefined) return;
      if (event.type === 'shadeHit' && events[i + 1]?.type === 'shadeDies') return; // the blow that kills it is heard as its death
      if (isBlowOf(events[i - 1], event)) return; // heard as the stone
      started.push(...this.cue(sound, x, listener));
    });
    if (j !== this.journey) this.forget();
    this.journey = j;
    const cues = oncePerSide(started), passed = j.time - this.time, walked = Math.abs(j.bearer.x - this.bearerX);
    this.time = j.time;
    this.bearerX = j.bearer.x;
    if (passed > 0 && passed < 1) { // otherwise it is another Journey, or the same moment again
      cues.push(...this.walk(walked, j, listener), ...this.tell(passed, j, listener));
      for (const sound of BY_CHANCE) cues.push(...this.wait(sound, passed, j, listener));
    }
    const tones: Heard['tones'] = {
      wind: wind(j), rain: rain(j), cartFire: cartFire(j, listener), torch: torch(j, listener), refill: refill(j, listener), wheels: wheels(j, listener),
      prowlerLeft: shades(j, 'prowler', -1, listener), prowlerRight: shades(j, 'prowler', 1, listener),
      thiefLeft: shades(j, 'thief', -1, listener), thiefRight: shades(j, 'thief', 1, listener),
      bruteLeft: shades(j, 'brute', -1, listener), bruteRight: shades(j, 'brute', 1, listener),
      lurkerLeft: shades(j, 'lurker', -1, listener), lurkerRight: shades(j, 'lurker', 1, listener),
      hurlerLeft: shades(j, 'hurler', -1, listener), hurlerRight: shades(j, 'hurler', 1, listener),
    };
    const { room, dropped } = this.makeRoom(cues, passed);
    this.shares = j.outcome === 'travelling' ? this.turnDown(tones, passed) : ALL; // an ending is heard whole
    return { cues: room, dropped, tones, shares: this.shares, music };
  }

  /** Lets the short sounds under way go on, and starts the new ones. Beyond the limit the least important are dropped, then the faintest, which are the farthest, then the oldest. */
  private makeRoom(started: readonly Cue[], passed: number): { room: Cue[]; dropped: Cue[] } {
    for (const sound of this.playing) sound.left -= passed;
    const before = this.playing.filter(({ left }) => left > 0), all = [...before, ...started.map((cue) => ({ cue, left: lastsFor(cue.sound) / cue.pitch }))];
    const leastFirst = [...all].sort(({ cue: a }, { cue: b }) => rankOf(b.sound) - rankOf(a.sound) || a.loudness - b.loudness);
    const out = new Set(leastFirst.slice(0, Math.max(0, all.length - MOST_AT_ONCE)).map(({ cue }) => cue));
    this.playing = all.filter(({ cue }) => !out.has(cue));
    return { room: started.filter((cue) => !out.has(cue)), dropped: before.map(({ cue }) => cue).filter((cue) => out.has(cue)) };
  }

  /** How much of each rank, and of the Music, is left by what plays above it. Each is turned down at once, and comes back little by little. */
  private turnDown(tones: Heard['tones'], passed: number): Heard['shares'] {
    const above = this.playing.map(({ cue }) => ({ rank: rankOf(cue.sound), weight: cue.loudness }));
    for (const sound of CONTINUOUS_SOUNDS) if (rankOf(sound) === 3) above.push({ rank: 3, weight: tones[sound].level }); // the Shades: see CONTINUOUS
    const share = (part: Part): number => {
      const left = Math.min(1, ...above.map((sound) => lerp(1, LEAVES[sound.rank][part] ?? 1, sound.rank === 1 ? 1 : sound.weight))); // the first rank counts in full from however far
      return Math.min(left, this.shares[part] + Math.max(0, passed) / BACK_IN);
    };
    return { 1: share(1), 2: share(2), 3: share(3), 4: share(4), 5: share(5), music: share('music') };
  }

  /** How much of the Defence has given way: what Followers and barricades have left, against the most they had together since nightfall. Those who die and what breaks are gone from the Journey, so the most has to be remembered. None by Day, nor with nothing to lose. */
  private crumble(j: Journey): number {
    if (j !== this.defended?.journey || j.phase === 'day') this.defended = { journey: j, most: 0 };
    if (j.phase === 'day') return 0;
    const left = [...j.followers, ...j.barricades].reduce((sum, { hp }) => sum + Math.max(0, hp), 0), most = this.defended.most = Math.max(this.defended.most, left);
    return most > 0 ? (1 - left / most) ** CRUMBLE : 0;
  }

  /** The short sounds of before are not heard any more: they were cut, or belong to another Journey. */
  private forget(): void {
    this.playing = [];
    this.shares = ALL;
  }


  /** What is heard on any screen, the pause included: nothing of the Journey behind it but its wind, quietly, and the Music as a distant atmosphere, without a beat. With a listener, the Music is that of the Journey: for the screen where the player chooses how loud it is. */
  onScreen(j: Journey, listener?: Listener): Heard {
    this.forget();
    const heard = silence();
    if (this.on.music) heard.music = listener ? mood(j, listener, this.crumble(j)) : { ...NO_MUSIC, ...MUSIC_UNDER_SCREENS, song: soundOf(j.village).song, night: darkness(j) };
    if (!this.on.sounds) return heard;
    const outside = wind(j);
    heard.tones.wind = { ...outside, level: Math.max(UNDER_SCREENS.least, UNDER_SCREENS.share * outside.level) };
    return heard;
  }

  /** What answers the player on a screen, always from the centre. */
  answer(sound: ScreenSound): Cue[] {
    return this.on.sounds ? [{ sound, side: 0, loudness: 1, pitch: this.vary(1) }] : [];
  }

  /** One of the sounds no event starts, heard now from this place, as it is in this Village: nothing at Night, if it is only heard by Day. */
  withoutEvent(sound: EventlessSound, j: Journey, x: number, listener: Listener): Cue[] {
    if (isOfScreens(sound)) return this.answer(sound);
    if (!isByChance(sound)) return this.cue(sound, x, listener);
    if (j.phase === 'night' && ONLY_BY_DAY.includes(sound)) return [];
    const { loudness, pitch } = soundOf(j.village).byChance[sound];
    return this.cue(sound, x, listener, loudness, pitch);
  }

  /** The steps of the Bearer, one every so much of the Road. The first comes half a step after setting out, as the legs start together. */
  private walk(far: number, j: Journey, listener: Listener): Cue[] {
    if (!j.bearer.moving || j.outcome !== 'travelling') { this.walked = STEP / 2; return []; }
    this.walked += far;
    if (this.walked < STEP) return [];
    this.walked %= STEP;
    return this.withoutEvent('step', j, j.bearer.x, listener);
  }

  /** What the Torch says of itself: it gasps when it is low, faster and faster, and catches when a refill has filled it. */
  private tell(passed: number, j: Journey, listener: Listener): Cue[] {
    const b = j.bearer, missing = torchSize(j) - b.torch;
    if (b.fallen > 0 || j.outcome !== 'travelling') { this.gasp = 0; this.thirsty = false; return []; }
    if (missing > THIRST) this.thirsty = true;
    if (this.thirsty && missing < 0.01) { this.thirsty = false; return this.withoutEvent('torchFull', j, b.x, listener); }
    this.gasp -= passed;
    if (b.torch >= LOW_TORCH) { this.gasp = 0; return []; } // the first one comes as soon as it is low
    if (this.gasp > 0 || isRefilling(j)) return [];
    this.gasp = lerp(GASPS.last, GASPS.first, b.torch / LOW_TORCH);
    return this.withoutEvent('torchLow', j, b.x, listener);
  }

  /** Lets time pass for a sound that comes by itself. When its moment comes it is heard from somewhere around, and the next moment is drawn. */
  private wait(sound: ChanceSound, passed: number, j: Journey, listener: Listener): Cue[] {
    const draw = (): number => soundOf(j.village).byChance[sound].every * (LEAST_WAIT + 2 * (1 - LEAST_WAIT) * this.chance());
    const left = (this.waits[sound] ?? draw()) - passed;
    this.waits[sound] = left > 0 ? left : draw();
    if (left > 0) return [];
    const where = this.chance() * 2 - 1, away = lerp(AROUND.nearest, AROUND.farthest, Math.abs(where)); // the sign is the side
    return this.withoutEvent(sound, j, listener.x + (where < 0 ? -away : away) * listener.width, listener);
  }

  /** A short sound to start at this place: none if it is too far to be heard. */
  private cue(sound: ShortSound, x: number, listener: Listener, loud = 1, usualPitch = 1): Cue[] {
    const loudness = loud * loudnessAt(x, listener, FALL_OFF_OF[sound]);
    return loudness > 0 ? [{ sound, side: sideAt(x, listener), loudness, pitch: this.vary(usualPitch) }] : [];
  }

  private vary(usualPitch: number): number { return usualPitch * (1 + (this.chance() * 2 - 1) * PITCH_SPREAD); }
}

/** What the Music follows: the time of day, the Shades nearby, the Torch, the Load and how much of the Defence has given way. A beat comes in through dusk, goes on all Night and is gone soon after dawn; Shades met by Day bring one too, softer. */
function mood(j: Journey, listener: Listener, crumble: number): Mood {
  const night = darkness(j), strength = j.shades.reduce((sum, s) => sum + (s.hp > 0 ? CFG.SHADES[s.kind].weight * loudnessAt(s.x, listener, THREAT.fallOff) : 0), 0);
  return {
    song: soundOf(j.village).song, level: 1, night, warmth: weight(j), muffle: muffled(j), crumble,
    beat: Math.max(ramp(night, BEAT.from, BEAT.full), BEAT.byDay * ramp(strength, 0, BEAT.shades)),
    threat: 1 - Math.exp(-strength / THREAT.many), // the first Shades change it most
  };
}

/** The Music once the Journey is over, without a beat. On arrival it opens wide, then fades; when the Fire is lost it sinks and is gone. */
function ending(j: Journey, ended: number): Mood {
  const { song } = soundOf(j.village);
  if (j.outcome === 'arrived') return { ...NO_MUSIC, song, level: 1 - ramp(ended, FAREWELL.from, FAREWELL.gone), warmth: 1 };
  return { ...NO_MUSIC, song, level: 1 - ramp(ended, 0, SINKS.gone), night: 1, muffle: ramp(ended, 0, SINKS.muffled) };
}

/** How much the Music is muffled by a Torch that burns down: a hint before its warning, then quickly, and wholly while the Bearer is fallen. */
function muffled(j: Journey): number {
  const { torch, fallen } = j.bearer;
  if (fallen > 0) return 1;
  if (torch < LOW_TORCH) return lerp(1, MUFFLED.atWarning, torch / LOW_TORCH);
  return MUFFLED.atWarning * (1 - ramp(torch, LOW_TORCH, torchSize(j) * MUFFLED.belowShare));
}

const isOfScreens = (sound: ShortSound): sound is ScreenSound => (SCREEN_SOUNDS as readonly ShortSound[]).includes(sound);
const isByChance = (sound: ShortSound): sound is ChanceSound => (BY_CHANCE as readonly ShortSound[]).includes(sound);

/** Whether an event is the blow of the stone that has just landed: the rules report the two one after the other. What it breaks and whom it burns are heard too. */
const isBlowOf = (before: GameEvent | undefined, event: GameEvent): boolean => before?.type === 'stoneLands' && before.on !== 'ground' && (event.type === 'barricadeHit' || event.type === 'followerHit');

/** Where an event is heard from. What has no place is heard from the centre. None for a hit that killed a Follower: they are gone, and heard dying. */
function placeOf(event: GameEvent, j: Journey, listener: Listener): number | undefined {
  if ('x' in event) return event.x;
  if (event.type === 'followerHit') return j.followers.find((f) => f.id === event.id)?.x;
  return event.type === 'stoke' || event.type === 'camp' ? j.cart.x : listener.x;
}

/** The same thing happening to many Shades at once, as when dawn burns them all, is heard once a side: the loudest. */
function oncePerSide(cues: readonly Cue[]): Cue[] {
  const loudest = new Map<string, Cue>(), group = ({ sound, side }: Cue): string => `${sound} ${side < 0}`;
  for (const cue of cues) if (cue.loudness > (loudest.get(group(cue))?.loudness ?? 0)) loudest.set(group(cue), cue);
  return cues.filter((cue) => !TO_MANY.includes(cue.sound) || loudest.get(group(cue)) === cue);
}

/** All around, so it has no side. Each Village has its own by Day and at Night. Nightfall is heard as it drops and darkens, dawn as it opens up again. A Rain that is coming makes it rise, whatever the time of day. */
function wind(j: Journey): Tone {
  const { day, night } = soundOf(j.village), dark = darkness(j), now = (part: keyof Wind): number => lerp(day[part], night[part], dark);
  const change = j.phase === 'night' ? HUSH : j.day > 1 ? SWELL : null; // no dawn comes before the first Day
  const share = change ? lerp(1, change.level, Math.min(ramp(j.clock, 0, change.after), 1 - ramp(j.clock, change.after, change.until))) : 1;
  const hard = gale(j);
  return { level: lerp(Math.min(1, now('level') * share), GALE.level, hard), side: 0, body: lerp(now('body'), GALE.body, hard), broken: lerp(now('broken'), GALE.broken, hard), pace: 1, near: 1 };
}

/** How hard the wind of a Rain blows, from 0, not at all, to 1, just before the Rain falls. */
const gale = (j: Journey): number => Math.max(0, ...j.rains.map((from) => {
  const { WARNING, LASTS } = CFG.RAIN, since = j.time - from, noticed = GALE.within - WARNING;
  const risen = GALE.atOnce * ramp(since, -WARNING, noticed) + (1 - GALE.atOnce) * ramp(since, noticed, 0);
  return risen * lerp(1, GALE.underRain, ramp(since, 0, GALE.givesWay)) * ramp(since, LASTS + GALE.settles, LASTS);
}));

/** All around, as the wind. Silent in the warning, as no drop is seen then: to hear it means that it takes Fire. */
function rain(j: Journey): Tone {
  const { LASTS } = CFG.RAIN, level = Math.max(0, ...j.rains.map((from) => ramp(j.time - from, 0, RAIN.comesIn) * ramp(j.time - from, LASTS + RAIN.goesOut, LASTS)));
  return level > 0 ? { ...SILENT, level } : SILENT;
}

/** From 0 by Day to 1 at Night, and half way at nightfall and at dawn. */
function darkness(j: Journey): number {
  if (j.phase === 'night') return Math.min(0.5 + 0.5 * ramp(j.clock, 0, NIGHTFALL), 1 - 0.5 * ramp(j.clock, CFG.NIGHT - DAWN, CFG.NIGHT));
  return 0.5 * Math.max(ramp(j.clock, CFG.DAY - DUSK, CFG.DAY), j.day > 1 ? 1 - ramp(j.clock, 0, DAWN) : 0);
}

const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

/** Follows the Load, and flares when the Cart arrives. It is heard in full wherever its light spares the Torch, and beyond it fades and dulls down to nothing. When the Fire is lost there is no Load left, so it is silent. */
function cartFire(j: Journey, listener: Listener): Tone {
  if (j.load <= 0) return SILENT;
  const arrived = j.outcome === 'arrived', body = arrived ? 1 : weight(j);
  const loudness = arrived ? 1 : CART_FIRE.least + (CART_FIRE.most - CART_FIRE.least) * body;
  const near = clamp(1 - (Math.abs(j.cart.x - listener.x) - lightRadius(j)) / (HEARTH.gone * listener.width), 0, 1); // wholly so in its light
  return { level: loudness * (arrived ? loudnessAt(j.cart.x, listener, ARRIVAL_FALL_OFF) : near ** HEARTH.fallOff), side: sideAt(j.cart.x, listener), body, broken: arrived ? 0 : brokenBelow(LOW_LOAD, j.load), pace: 1, near: arrived ? 1 : near };
}

/** From 0 with no Load to 1 with a full one. The first Fires are the ones that change it most. */
const weight = (j: Journey): number => Math.sqrt(clamp(j.load / CFG.HEAVY_AT, 0, 1));

/** As fast as the Cart goes, uphill and while Stoked too, and heavier with more Load. Silent while it stands still. */
function wheels(j: Journey, listener: Listener): Tone {
  if (!isTravelling(j) || j.outcome !== 'travelling') return SILENT;
  const body = weight(j);
  return { level: lerp(WHEELS.least, WHEELS.most, body) * loudnessAt(j.cart.x, listener), side: sideAt(j.cart.x, listener), body, broken: 0, pace: cartSpeed(j) / CFG.CART_SPEED_LIGHT, near: 1 };
}

/** All the Shades of a kind on one side of the screen: louder the more there are and above all the nearer, dull when far, and fuller when they are many. One that still lies hidden is not a Shade yet, so nothing gives it away. */
function shades(j: Journey, kind: ShadeKind, side: Side, listener: Listener): Tone {
  if (j.outcome !== 'travelling') return SILENT;
  let crowd = 0, sides = 0, nearest = 0, near = 0; // each Shade counts for as much as it is heard
  for (const s of j.shades) {
    if (s.kind !== kind || s.hp <= 0 || s.x < listener.x !== side < 0) continue;
    const loudness = loudnessAt(s.x, listener, SHADE_FALL_OFF);
    crowd += loudness;
    sides += loudness * sideAt(s.x, listener);
    nearest = Math.max(nearest, loudness);
    near = Math.max(near, loudnessAt(s.x, listener, 1));
  }
  return crowd > 0 ? { level: 1 - (1 - ONE_SHADE) ** crowd, side: sides / crowd, body: 1 - nearest / crowd, broken: 0, pace: 1, near } : SILENT;
}

/** Follows the Fire in the Torch. It is duller as it burns down, and is loudest when it is about to go out. Silent while the Bearer is fallen, and when everything is lost. */
function torch(j: Journey, listener: Listener): Tone {
  const b = j.bearer;
  if (b.fallen > 0 || b.torch <= 0 || j.outcome === 'lost') return SILENT;
  const loudness = lerp(TORCH.last, TORCH.usual, Math.min(1, b.torch / LOW_TORCH)), full = clamp(b.torch / torchSize(j), 0, 1);
  return {
    level: loudness * loudnessAt(b.x, listener), side: sideAt(b.x, listener), body: full,
    broken: brokenBelow(LOW_TORCH, b.torch), pace: 1, near: 1,
  };
}

/** Whether Fire is passing from the Load to the Torch: the same conditions as in updateBearer. */
const isRefilling = (j: Journey): boolean => j.outcome === 'travelling' && j.bearer.fallen <= 0 && j.load > 1 && j.bearer.torch < torchSize(j) && Math.abs(j.bearer.x - j.cart.x) < CFG.TORCH_REFILL_RANGE;

/** The Torch drinking from the Cart's fire: it rises as the Torch fills, and fades when next to nothing is missing. */
function refill(j: Journey, listener: Listener): Tone {
  if (!isRefilling(j)) return SILENT;
  const { x, torch } = j.bearer, size = torchSize(j);
  return { level: ramp(size - torch, 0, 1) * loudnessAt(x, listener), side: sideAt(x, listener), body: torch / size, broken: 0, pace: 1, near: 1 };
}

/** How broken a fire is with this much Fire left: not at all until it falls below its warning. */
const brokenBelow = (warning: number, fire: number): number => (fire >= warning ? 0 : BREAKS_AT + (1 - BREAKS_AT) * (1 - fire / warning));

const sideAt = (x: number, listener: Listener): number => clamp((x - listener.x) / (listener.width / 2), -1, 1) * EDGE_SIDE;

/** How loud something at this place is: 1 at the centre of the screen, 0 from about one screen beyond the edge. */
function loudnessAt(x: number, listener: Listener, fallOff = FALL_OFF): number {
  const reach = listener.width * (0.5 + SILENT_BEYOND_EDGE);
  return Math.max(0, 1 - Math.abs(x - listener.x) / reach) ** fallOff;
}
