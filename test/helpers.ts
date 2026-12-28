import { test } from 'node:test';
import type { Shelf } from '../src/save.ts';
import { createJourney, step } from '../src/sim/journey.ts';
import { DT } from '../src/sim/config.ts';
import type { ImprovementId } from '../src/sim/improvements.ts';
import { NO_INPUT, type FollowerKind, type GameEvent, type Input, type Journey } from '../src/sim/types.ts';
import { VILLAGES, type Village } from '../src/sim/villages.ts';

/** A rule that holds everywhere: one test per Village. */
export function testEachVillage(rule: string, check: (village: Village) => void): void {
  for (const village of Object.values(VILLAGES)) test(`${rule} (${village.name})`, () => check(village));
}

/** A Journey on an empty Road and under a dry sky, to test one rule at a time. */
export function emptyJourney(village: Village, seed = 1, improvements: ImprovementId[] = [], companion?: FollowerKind): Journey {
  const j = createJourney(seed, village, improvements, companion);
  j.things = [];
  j.rains = [];
  return j;
}

/** Holds the given buttons for some seconds and returns everything that happened. `afterStep` looks at the Journey after every step. */
export function hold(j: Journey, seconds: number, input: Partial<Input> = {}, afterStep?: (j: Journey) => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(j, { ...NO_INPUT, ...input });
    events.push(...j.events);
    afterStep?.(j);
  }
  return events;
}

export const has = (events: GameEvent[], type: GameEvent['type']): boolean => events.some((e) => e.type === type);

/** A browser's storage. */
export class FakeShelf implements Shelf {
  readonly texts = new Map<string, string>();
  full = false;
  getItem(key: string): string | null { return this.texts.get(key) ?? null; }
  setItem(key: string, text: string): void {
    if (this.full) throw new DOMException('full', 'QuotaExceededError');
    this.texts.set(key, text);
  }
  removeItem(key: string): void { this.texts.delete(key); }
}
