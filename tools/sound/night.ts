import type { VillageId } from '../../src/sim/campaign.ts';
import { CFG, DT } from '../../src/sim/config.ts';
import { createJourney, step } from '../../src/sim/journey.ts';
import type { GameEvent, Journey } from '../../src/sim/types.ts';
import { VILLAGES } from '../../src/sim/villages.ts';
import { lastsFor, Score, type Heard, type ContinuousSound, type Listener, type ShortSound } from '../../src/sound/score.ts';
import { createBot, STYLES } from '../bot.ts';

// The worst moment to hear anything: the most crowded stretch of the Nights on the
// Road to a Village, played by scripted players, with what the player must not miss
// happening right in the middle of it. Where it can rain, it is heard under the Rain
// and in its warning too. No browser code.

const SCREEN = 356; // world units from the left edge of the screen to the right one, as on a 16:9 screen
const SEEDS = [1, 2, 3];
const BEFORE = 6, AFTER = 8; // seconds heard before the most crowded moment and after it
const THEFTS = [-2, -1, 0, 1]; // seconds from the most crowded moment at which Fire is stolen, whether or not it was
const LOW = { from: 2, torch: 0.8 }; // seconds after it from which the Torch is about to go out, and the Fire left in it

const STONES = [...THEFTS, 3, 4, 5, 6, 7]; // the same, at which a stone leaves the hand of a Hurler and another hits a barricade, where Hurlers come

/** What must be heard there: a theft, and the Torch as it gasps, its flame included. */
export const MUST_BE_HEARD: ReadonlyArray<{ sound: ShortSound; over?: ContinuousSound }> = [{ sound: 'steal' }, { sound: 'torchLow', over: 'torch' }];

/** A stretch of a Journey as it is heard, one step after the other. */
export interface Stretch { name: string; heard: Heard[]; seconds: number }

/** The skies it is heard under: when a Rain begins to fall, in seconds from the most crowded moment. The first is the only one where it never rains. */
const SKIES: ReadonlyArray<{ name: string; rain?: number }> = [{ name: '' }, { name: ', in the Rain', rain: -CFG.RAIN.LASTS / 2 }, { name: ', Rain coming', rain: AFTER + 1 }];

const listenerOf = (j: Journey): Listener => ({ x: j.bearer.x, width: SCREEN });

/** Plays a Journey to its end. `onStep` is told of every step. */
function play(village: VillageId, style: string, seed: number, onStep: (j: Journey) => void): void {
  const j = createJourney(seed, VILLAGES[village]), bot = createBot(STYLES[style]);
  while (j.outcome === 'travelling') { step(j, bot(j)); onStep(j); }
}

const hurlersCome = (village: VillageId): boolean => VILLAGES[village].nights.some(({ hurler }) => hurler > 0);

/** Finds the moment of a Night with most happening at once, among a few Journeys, and says what is heard around it, under each sky. */
export function mostCrowded(village: VillageId): Stretch[] {
  let worst = { crowd: -1, at: 0, style: '', seed: 0 };
  for (const style of ['skilled', 'average']) for (const seed of SEEDS) {
    let ends: number[] = [];
    play(village, style, seed, (j) => {
      const { tones, cues } = new Score().read(j, j.events, listenerOf(j)); // a new one every time drops nothing
      ends = [...ends.filter((end) => end > j.time), ...cues.map(({ sound }) => j.time + lastsFor(sound))];
      const crowd = ends.length + Object.entries(tones).reduce((sum, [name, { level }]) => sum + (/Left|Right/.test(name) ? level : 0), 0);
      if (j.phase === 'night' && crowd > worst.crowd) worst = { crowd, at: j.time, style, seed };
    });
  }
  const { at, style, seed } = worst;
  return SKIES.filter(({ rain }) => rain === undefined || VILLAGES[village].rains).map(({ name, rain }) => ({ name: `${village}${name}`, ...around(village, style, seed, at, rain === undefined ? [] : [at + rain]) }));
}

/** What is heard around a moment of this Journey. The Rains are only heard: the Journey goes as it did. */
function around(village: VillageId, style: string, seed: number, at: number, rains: number[]): Pick<Stretch, 'heard' | 'seconds'> {
  const heard: Heard[] = [], score = new Score(() => 0.5), shown = {} as Journey;
  play(village, style, seed, (j) => {
    const from = j.time - at;
    if (from < -BEFORE) score.read(j, [], listenerOf(j)); // it follows the Defence since nightfall
    if (from < -BEFORE || from > AFTER) return;
    const events: GameEvent[] = [...j.events], low = from >= LOW.from;
    if (THEFTS.some((theft) => from >= theft && from - DT < theft)) events.push({ type: 'steal', x: j.cart.x, fire: 1 });
    if (hurlersCome(village) && STONES.some((stone) => from >= stone && from - DT < stone)) events.push({ type: 'stoneFlies', x: j.cart.x + CFG.HURL.distance }, { type: 'stoneLands', x: j.cart.x + CFG.BARRICADE.distance, on: 'wood' });
    Object.assign(shown, j, { rains }, low ? { bearer: { ...j.bearer, fallen: 0, torch: LOW.torch }, cart: { ...j.cart, x: j.cart.x + 60 } } : {}); // out of reach of a refill, which would silence it
    heard.push(score.read(shown, events, listenerOf(j)));
  });
  return { heard, seconds: heard.length * DT };
}
