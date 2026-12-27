import { CFG } from '../sim/config.ts';
import { LOW_LOAD, LOW_TORCH } from '../sim/fire.ts';
import { clamp } from '../sim/math.ts';
import type { GameEvent, Journey } from '../sim/types.ts';

// The Score decides what should be heard. It reads the Journey and never changes
// it, never calls the rules and never draws from the Journey's seed. No browser
// code here: how each sound is made is in instruments.ts.

/** Every sound that starts, plays once and ends. */
export const SHORT_SOUNDS = ['strike', 'burst', 'throw', 'throwLands', 'steal', 'gather', 'stoke', 'fall', 'rise'] as const;
export type ShortSound = (typeof SHORT_SOUNDS)[number];

/** Every sound that goes on for as long as its level is above zero. */
export const CONTINUOUS_SOUNDS = ['wind', 'cartFire', 'torch'] as const;
export type ContinuousSound = (typeof CONTINUOUS_SOUNDS)[number];

type EventType = GameEvent['type'];

/** The short sound each event starts. */
const SOUND_OF: Partial<Record<EventType, ShortSound>> = {
  strike: 'strike', burst: 'burst', throw: 'throw', throwLands: 'throwLands',
  steal: 'steal', gain: 'gather', stoke: 'stoke', fall: 'fall', rise: 'rise',
};

/** Events with no sound of their own: either they have none yet, or they are heard through the continuous sounds. */
export const SILENT_EVENTS: readonly EventType[] = [
  'spend', // always comes with what the Fire was spent on: a hire, a barricade, a Stoke, a rise. Only that is heard
  'refused', 'struck',
  'shadeHit', 'shadeDies', 'shadeBurns', 'lurkerWakes',
  'followerHit', 'followerAttacks', 'followerDies', 'barricadeHit', 'barricadeBreaks',
  'hire', 'build', 'camp',
  'nightfall', 'dawn',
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
const CART_FIRE = { least: 0.25, most: 0.75 }; // how loud the Cart's fire is with next to no Load and with a full one; only the flare of an arrival is at 1
const TORCH_LEAST = 0.6; // how loud the Torch is when it is about to go out: still heard, since its sputter is a warning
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
}

/** What should be heard now. */
export interface Heard {
  cues: Cue[];
  tones: Record<ContinuousSound, Tone>;
}

const SILENT: Tone = { level: 0, side: 0, body: 0, broken: 0 };

/** Nothing to hear. Only a Journey being played out is heard: this is for the screens and for the pause. */
export function silence(): Heard {
  return { cues: [], tones: { wind: SILENT, cartFire: SILENT, torch: SILENT } };
}

export class Score {
  private readonly chance: () => number;

  /** `chance` gives the variations between one sound and the next: a source of its own, never the Journey's seed. */
  constructor(chance: () => number = Math.random) { this.chance = chance; }

  read(j: Journey, events: readonly GameEvent[], listener: Listener): Heard {
    const cues: Cue[] = [];
    for (const event of events) {
      const sound = SOUND_OF[event.type];
      if (!sound) continue;
      const x = 'x' in event ? event.x : event.type === 'stoke' ? j.cart.x : listener.x; // what has no place is heard from the centre
      const loudness = loudnessAt(x, listener, FALL_OFF_OF[sound]);
      if (loudness <= 0) continue;
      cues.push({ sound, side: sideAt(x, listener), loudness, pitch: 1 + (this.chance() * 2 - 1) * PITCH_SPREAD });
    }
    return { cues, tones: { wind: { level: 1, side: 0, body: 1, broken: 0 }, cartFire: cartFire(j, listener), torch: torch(j, listener) } };
  }
}

/** Follows the Load, and flares when the Cart arrives. When the Fire is lost there is no Load left, so it is silent. */
function cartFire(j: Journey, listener: Listener): Tone {
  if (j.load <= 0) return SILENT;
  const arrived = j.outcome === 'arrived', body = arrived ? 1 : Math.sqrt(clamp(j.load / CFG.HEAVY_AT, 0, 1)); // the first Fires are the ones that change it most
  const loudness = arrived ? 1 : CART_FIRE.least + (CART_FIRE.most - CART_FIRE.least) * body;
  return { level: loudness * loudnessAt(j.cart.x, listener, arrived ? ARRIVAL_FALL_OFF : FALL_OFF), side: sideAt(j.cart.x, listener), body, broken: arrived ? 0 : brokenBelow(LOW_LOAD, j.load) };
}

/** Follows the Fire in the Torch. Silent while the Bearer is fallen, and when everything is lost. */
function torch(j: Journey, listener: Listener): Tone {
  const b = j.bearer;
  if (b.fallen > 0 || b.torch <= 0 || j.outcome === 'lost') return SILENT;
  const body = clamp(b.torch / CFG.TORCH_MAX, 0, 1);
  return { level: (TORCH_LEAST + (1 - TORCH_LEAST) * body) * loudnessAt(b.x, listener), side: sideAt(b.x, listener), body, broken: brokenBelow(LOW_TORCH, b.torch) };
}

/** How broken a fire is with this much Fire left: not at all until it falls below its warning. */
const brokenBelow = (warning: number, fire: number): number => (fire >= warning ? 0 : BREAKS_AT + (1 - BREAKS_AT) * (1 - fire / warning));

const sideAt = (x: number, listener: Listener): number => clamp((x - listener.x) / (listener.width / 2), -1, 1) * EDGE_SIDE;

/** How loud something at this place is: 1 at the centre of the screen, 0 from about one screen beyond the edge. */
function loudnessAt(x: number, listener: Listener, fallOff = FALL_OFF): number {
  const reach = listener.width * (0.5 + SILENT_BEYOND_EDGE);
  return Math.max(0, 1 - Math.abs(x - listener.x) / reach) ** fallOff;
}
