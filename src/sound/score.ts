import { cartSpeed, isTravelling } from '../sim/cart.ts';
import { CFG } from '../sim/config.ts';
import { LOW_LOAD, LOW_TORCH } from '../sim/fire.ts';
import { torchSize } from '../sim/improvements.ts';
import { inLight } from '../sim/light.ts';
import { clamp, lerp } from '../sim/math.ts';
import type { GameEvent, Journey, ShadeKind, Side } from '../sim/types.ts';
import { soundOf, type Wind } from './places.ts';

// The Score decides what should be heard. It reads the Journey and never changes
// it, never calls a rule that does and never draws from the Journey's seed. No
// browser code here: how each sound is made is in instruments.ts.

/** Every sound that starts, plays once and ends. */
export const SHORT_SOUNDS = [
  'strike', 'burst', 'throw', 'throwLands', 'steal', 'gather', 'stoke', 'fall', 'rise',
  'torchLow', 'torchFull', 'step', 'struck', 'refused', 'hire', 'build', 'makeCamp', 'breakCamp',
  'guardBlow', 'slingerShot', 'followerHit', 'followerDies', 'barricadeHit', 'barricadeBreaks',
  'shadeHit', 'shadeDies', 'shadeBurns', 'ambush',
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
  'wind', 'cartFire', 'torch', 'refill', 'wheels',
  'prowlerLeft', 'prowlerRight', 'thiefLeft', 'thiefRight', 'bruteLeft', 'bruteRight', 'lurkerLeft', 'lurkerRight', // never one voice per Shade: one per kind and per side of the screen
] as const;
export type ContinuousSound = (typeof CONTINUOUS_SOUNDS)[number];

type EventType = GameEvent['type'];

/** The short sound each event starts. */
const SOUND_OF: Partial<Record<EventType, ShortSound>> = {
  strike: 'strike', burst: 'burst', throw: 'throw', throwLands: 'throwLands',
  steal: 'steal', gain: 'gather', stoke: 'stoke', fall: 'fall', rise: 'rise',
  struck: 'struck', refused: 'refused', hire: 'hire', build: 'build',
  followerHit: 'followerHit', followerDies: 'followerDies', barricadeHit: 'barricadeHit', barricadeBreaks: 'barricadeBreaks',
  shadeHit: 'shadeHit', shadeDies: 'shadeDies', shadeBurns: 'shadeBurns', lurkerWakes: 'ambush',
};

/** The same, for the events that sound different from one time to the next. */
function soundFor(event: GameEvent): ShortSound | undefined {
  if (event.type === 'followerAttacks') return event.kind === 'slinger' ? 'slingerShot' : 'guardBlow';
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
const CART_FIRE = { least: 0.15, most: 0.45 }; // how loud the Cart's fire is with next to no Load and with a full one; only the flare of an arrival is at 1
const TORCH = { usual: 0.75, last: 1 }; // how loud the Torch is above its warning, and when it is about to go out: louder, not fainter, or nobody would notice
const IN_THE_DARK = 1.5; // how much faster the Torch flickers where it burns down
const GASPS = { first: 2.6, last: 0.7 }; // seconds from one gasp of the Torch to the next, as soon as it is below its warning and when it is about to go out
const THIRST = 0.8; // Fire that has to be missing from the Torch for the end of a refill to be heard: not after every Strike beside the Cart
const DUSK = 26, DAWN = 9; // seconds before nightfall in which the wind begins to darken, and seconds before and after dawn in which it opens up: as long as the sky takes
const NIGHTFALL = 4; // seconds the wind takes to be wholly that of the Night, once Night has fallen
const HUSH = { level: 0.25, after: 4, until: 14 }; // at nightfall the wind drops to this share of itself, then comes back
const SWELL = { level: 1.25, after: 6, until: 18 }; // at dawn it rises to this much of itself, then settles
const LEAST_WAIT = 0.4; // what comes by itself waits between this share of its usual time and as much above it as this is below
const AROUND = { nearest: 0.35, farthest: 0.7 }; // screens from the centre at which what comes by itself happens: never in the middle, where it would seem to come from the Cart, nor too far to be noticed
const WHEELS = { least: 0.5, most: 0.8 }; // how loud the wheels are under next to no Load and under a full one
const STEP = 11.5; // world units from one step of the Bearer to the next: half of the walk that is drawn
const SHADE_FALL_OFF = 4; // Shades fade with distance much faster than the rest: many far away must not sound like one that is near
const ONE_SHADE = 0.35; // how loud a single Shade is at the centre of the screen; each one more adds as large a share of what is left up to 1
const UNDER_SCREENS = { share: 0.5, least: 0.1 }; // how much of the Journey's wind goes on under a screen, and the least of it: it is heard even if the Journey was paused in the hush of nightfall
const BREAKS_AT = 0.5; // how broken a fire is as soon as it falls below its warning; it is wholly so when nothing is left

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

/** What should be heard now. */
export interface Heard {
  cues: Cue[];
  tones: Record<ContinuousSound, Tone>;
}

export const SILENT: Tone = { level: 0, side: 0, body: 0, broken: 0, pace: 1, near: 1 };

/** Nothing to hear: for a hidden page and for when sound is off. */
export function silence(): Heard {
  return { cues: [], tones: Object.fromEntries(CONTINUOUS_SOUNDS.map((sound) => [sound, SILENT])) as Heard['tones'] };
}

export class Score {
  on = true; // whether the player wants sound
  private readonly chance: () => number;
  private readonly waits: Partial<Record<ChanceSound, number>> = {}; // seconds of the Journey until each is heard again
  private time = 0; // of the Journey, when it was last read
  private bearerX = 0; // where the Bearer was then
  private walked = 0; // how far since the last step that was heard
  private gasp = 0; // seconds until the Torch gasps again, once it is low
  private thirsty = false; // whether the Torch has been low enough for the end of its refill to be heard

  /** `chance` gives the variations between one sound and the next: a source of its own, never the Journey's seed. */
  constructor(chance: () => number = Math.random) { this.chance = chance; }

  read(j: Journey, events: readonly GameEvent[], listener: Listener): Heard {
    if (!this.on) return silence();
    const started: Cue[] = [];
    events.forEach((event, i) => {
      const sound = soundFor(event), x = placeOf(event, j, listener);
      if (!sound || x === undefined) return;
      if (event.type === 'shadeHit' && events[i + 1]?.type === 'shadeDies') return; // the blow that kills it is heard as its death
      started.push(...this.cue(sound, x, listener));
    });
    const cues = oncePerSide(started), passed = j.time - this.time, walked = Math.abs(j.bearer.x - this.bearerX);
    this.time = j.time;
    this.bearerX = j.bearer.x;
    if (passed > 0 && passed < 1) { // otherwise it is another Journey, or the same moment again
      cues.push(...this.walk(walked, j, listener), ...this.tell(passed, j, listener));
      for (const sound of BY_CHANCE) cues.push(...this.wait(sound, passed, j, listener));
    }
    return { cues, tones: {
      wind: wind(j), cartFire: cartFire(j, listener), torch: torch(j, listener), refill: refill(j, listener), wheels: wheels(j, listener),
      prowlerLeft: shades(j, 'prowler', -1, listener), prowlerRight: shades(j, 'prowler', 1, listener),
      thiefLeft: shades(j, 'thief', -1, listener), thiefRight: shades(j, 'thief', 1, listener),
      bruteLeft: shades(j, 'brute', -1, listener), bruteRight: shades(j, 'brute', 1, listener),
      lurkerLeft: shades(j, 'lurker', -1, listener), lurkerRight: shades(j, 'lurker', 1, listener),
    } };
  }

  /** What is heard on any screen, the pause included: nothing of the Journey behind it but its wind, quietly. */
  onScreen(j: Journey): Heard {
    const heard = silence();
    if (!this.on) return heard;
    const outside = wind(j);
    heard.tones.wind = { ...outside, level: Math.max(UNDER_SCREENS.least, UNDER_SCREENS.share * outside.level) };
    return heard;
  }

  /** What answers the player on a screen, always from the centre. */
  answer(sound: ScreenSound): Cue[] {
    return this.on ? [{ sound, side: 0, loudness: 1, pitch: this.vary(1) }] : [];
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

const isOfScreens = (sound: ShortSound): sound is ScreenSound => (SCREEN_SOUNDS as readonly ShortSound[]).includes(sound);
const isByChance = (sound: ShortSound): sound is ChanceSound => (BY_CHANCE as readonly ShortSound[]).includes(sound);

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

/** All around, so it has no side. Each Village has its own by Day and at Night. Nightfall is heard as it drops and darkens, dawn as it opens up again. */
function wind(j: Journey): Tone {
  const { day, night } = soundOf(j.village), dark = darkness(j), now = (part: keyof Wind): number => lerp(day[part], night[part], dark);
  const change = j.phase === 'night' ? HUSH : j.day > 1 ? SWELL : null; // no dawn comes before the first Day
  const share = change ? lerp(1, change.level, Math.min(ramp(j.clock, 0, change.after), 1 - ramp(j.clock, change.after, change.until))) : 1;
  return { level: Math.min(1, now('level') * share), side: 0, body: now('body'), broken: now('broken'), pace: 1, near: 1 };
}

/** From 0 by Day to 1 at Night, and half way at nightfall and at dawn. */
function darkness(j: Journey): number {
  if (j.phase === 'night') return Math.min(0.5 + 0.5 * ramp(j.clock, 0, NIGHTFALL), 1 - 0.5 * ramp(j.clock, CFG.NIGHT - DAWN, CFG.NIGHT));
  return 0.5 * Math.max(ramp(j.clock, CFG.DAY - DUSK, CFG.DAY), j.day > 1 ? 1 - ramp(j.clock, 0, DAWN) : 0);
}

const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from), 0, 1);

/** Follows the Load, and flares when the Cart arrives. When the Fire is lost there is no Load left, so it is silent. */
function cartFire(j: Journey, listener: Listener): Tone {
  if (j.load <= 0) return SILENT;
  const arrived = j.outcome === 'arrived', body = arrived ? 1 : weight(j);
  const loudness = arrived ? 1 : CART_FIRE.least + (CART_FIRE.most - CART_FIRE.least) * body;
  return { level: loudness * loudnessAt(j.cart.x, listener, arrived ? ARRIVAL_FALL_OFF : FALL_OFF), side: sideAt(j.cart.x, listener), body, broken: arrived ? 0 : brokenBelow(LOW_LOAD, j.load), pace: 1, near: 1 };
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

/** Follows the Fire in the Torch. It thins as it burns down, flickers faster where nothing spares it, and is loudest when it is about to go out. Silent while the Bearer is fallen, and when everything is lost. */
function torch(j: Journey, listener: Listener): Tone {
  const b = j.bearer;
  if (b.fallen > 0 || b.torch <= 0 || j.outcome === 'lost') return SILENT;
  const loudness = lerp(TORCH.last, TORCH.usual, Math.min(1, b.torch / LOW_TORCH));
  return {
    level: loudness * loudnessAt(b.x, listener), side: sideAt(b.x, listener), body: clamp(b.torch / CFG.TORCH_MAX, 0, 1),
    broken: brokenBelow(LOW_TORCH, b.torch), pace: inLight(j, b.x) ? 1 : IN_THE_DARK, near: 1,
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
