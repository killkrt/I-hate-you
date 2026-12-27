import { clamp } from '../sim/math.ts';
import type { GameEvent, Journey } from '../sim/types.ts';

// The Score decides what should be heard. It reads the Journey and never changes
// it, never calls the rules and never draws from the Journey's seed. No browser
// code here: how each sound is made is in instruments.ts.

/** Every sound that starts, plays once and ends. */
export const SHORT_SOUNDS = ['strike', 'burst', 'throw', 'throwLands'] as const;
export type ShortSound = (typeof SHORT_SOUNDS)[number];

/** Every sound that goes on for as long as its level is above zero. */
export const CONTINUOUS_SOUNDS = ['wind'] as const;
export type ContinuousSound = (typeof CONTINUOUS_SOUNDS)[number];

type EventType = GameEvent['type'];

/** The short sound each event starts. */
const SOUND_OF: Partial<Record<EventType, ShortSound>> = { strike: 'strike', burst: 'burst', throw: 'throw', throwLands: 'throwLands' };

/** Events with no sound of their own: either they have none yet, or they are heard through the continuous sounds. */
export const SILENT_EVENTS: readonly EventType[] = [
  'gain', 'spend', 'steal', 'refused', 'struck', 'fall', 'rise',
  'shadeHit', 'shadeDies', 'shadeBurns', 'lurkerWakes',
  'followerHit', 'followerAttacks', 'followerDies', 'barricadeHit', 'barricadeBreaks',
  'hire', 'build', 'stoke', 'camp',
  'nightfall', 'dawn', 'arrived', 'lost',
];

/** Who hears: the centre of the screen, and how wide the screen is, in world units. */
export interface Listener { x: number; width: number }

// ---- tuning
const EDGE_SIDE = 0.8; // how far to one side the edge of the screen is heard; 1 would be one ear only
const SILENT_BEYOND_EDGE = 1; // screens beyond the edge at which nothing is heard any more
const FALL_OFF = 1.5; // above 1, loudness drops faster near the listener than far away
const PITCH_SPREAD = 0.07; // how far above or below its usual pitch a short sound can be

/** One short sound to start. */
export interface Cue {
  sound: ShortSound;
  side: number; // from -1, the left ear only, to 1, the right ear only; 0 is the middle
  loudness: number; // above 0, up to 1 at the centre of the screen
  pitch: number; // around 1, the usual pitch: no two are quite the same
}

/** What should be heard now. Levels go from 0, silent, to 1. */
export interface Heard {
  cues: Cue[];
  levels: Record<ContinuousSound, number>;
}

/** Nothing to hear. Only a Journey being played out is heard: this is for the screens and for the pause. */
export function silence(): Heard {
  return { cues: [], levels: Object.fromEntries(CONTINUOUS_SOUNDS.map((sound) => [sound, 0])) as Record<ContinuousSound, number> };
}

export class Score {
  private readonly chance: () => number;

  /** `chance` gives the variations between one sound and the next: a source of its own, never the Journey's seed. */
  constructor(chance: () => number = Math.random) { this.chance = chance; }

  read(_j: Journey, events: readonly GameEvent[], listener: Listener): Heard {
    const cues: Cue[] = [];
    for (const event of events) {
      const sound = SOUND_OF[event.type];
      if (!sound) continue;
      const away = 'x' in event ? event.x - listener.x : 0; // what has no place is heard from the centre
      const loudness = loudnessAt(Math.abs(away), listener.width);
      if (loudness <= 0) continue;
      cues.push({ sound, side: clamp(away / (listener.width / 2), -1, 1) * EDGE_SIDE, loudness, pitch: 1 + (this.chance() * 2 - 1) * PITCH_SPREAD });
    }
    return { cues, levels: { wind: 1 } };
  }
}

/** How loud something this far from the centre of the screen is: 1 there, 0 from about one screen beyond the edge. */
function loudnessAt(distance: number, screen: number): number {
  const reach = screen * (0.5 + SILENT_BEYOND_EDGE);
  return Math.max(0, 1 - distance / reach) ** FALL_OFF;
}
