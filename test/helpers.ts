import { createJourney, step } from '../src/sim/journey.ts';
import { DT } from '../src/sim/config.ts';
import { NO_INPUT, type GameEvent, type Input, type Journey } from '../src/sim/types.ts';

/** A Journey on an empty Road, to test one rule at a time. */
export function emptyJourney(seed = 1): Journey {
  const j = createJourney(seed);
  j.things = [];
  return j;
}

/** Holds the given buttons for some seconds and returns everything that happened. */
export function hold(j: Journey, seconds: number, input: Partial<Input> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(j, { ...NO_INPUT, ...input });
    events.push(...j.events);
  }
  return events;
}

export const has = (events: GameEvent[], type: GameEvent['type']): boolean => events.some((e) => e.type === type);
