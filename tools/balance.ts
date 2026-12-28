import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CFG } from '../src/sim/config.ts';
import { FIRST_COMPANION, FOLLOWER_KINDS, KIND_NEEDS } from '../src/sim/followers.ts';
import { IMPROVEMENTS, type ImprovementId } from '../src/sim/improvements.ts';
import { createJourney, deliveredFire, step } from '../src/sim/journey.ts';
import { groundAt, isSheltered, prominenceAt, type Ground } from '../src/sim/road.ts';
import type { FollowerKind, Journey, LossCause } from '../src/sim/types.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { createBot, STYLES } from './bot.ts';

// Plays many Journeys with scripted players and prints how they went.
// Each style runs in its own thread, leaving two cores free.
// Usage: npm run balance -- [village] [improvement ...] [companion's kind] [journeys per style] [SETTING=value ...]
// e.g.   npm run balance -- hollowmere 100 STRIKE.cost=0.3 hollowmere.emberDrop=0.2 hollowmere.nights.2.to=6
//        npm run balance -- hollowmere barricades torch
//        npm run balance -- hollowmere slinger
//        npm run balance -- hollowmere lamplighters
// Without a Village it plays Ashford, and only with the Improvements it is given. The kind of a
// Follower, such as slinger, gives the Companion Improvement and chooses who it is; a lamplighter also brings
// the Improvement it needs. A setting is a number of config.ts, or of
// villages.ts when it starts with a Village.
// With Lamplighters, it also counts those with the Caravan at nightfall and says how
// many of them are alive at dawn. A Night in which the Fire goes out has no dawn: the
// Lamplighters who were there are counted apart.
// Where it rains, it also says how often each style arrives with no Rain, with one, two and three.
// Minutes, nights and delivered describe the Journeys that arrive; the other
// columns are averages over all of them.
// Where there are Shelters, it also says what stopping there in a Rain is worth to the
// skilled player: the same Journeys are played with and without stopping, and both again
// with a Rain that takes nothing, because stopping alone already moves where Night falls.
// At the end, every Night of the average player is played again on the highest
// ground of the Road and in its deepest Hollow, to show what the Camp site is worth.

/** What the command line asks for. */
interface Order { village: keyof typeof VILLAGES; improvements: ImprovementId[]; companion: FollowerKind; runs: number; settings: string[] }
/** How one Night went. */
interface NightCost { fire: number; followers: number; out: boolean }

const CAMPS = 'camps'; // the job that compares Camp sites, beside one job per style
const CAMPER = 'average'; // the style whose Nights are compared
const STOPS = { 'as it is': 'stops', 'that takes nothing': 'stops in a harmless Rain' }; // the jobs that say what a Shelter is worth, by the Rain they play with
const STOPPER = 'skilled'; // the style that stops there
const CAUSES: LossCause[] = ['hired', 'built', 'stoked', 'moves', 'struck', 'dark', 'rain', 'falls', 'stolen'];
/** The Rain has a column only where it can rain. */
const causesIn = (village: Order['village']): LossCause[] => CAUSES.filter((cause) => cause !== 'rain' || VILLAGES[village].rains);
const mean = (v: number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const cell = (v: string | number, width = 9): string => String(typeof v === 'number' ? v.toFixed(1) : v).padStart(width);

/** The words of the command line, in any order. */
function readOrder(words: string[]): Order {
  const order: Order = { village: 'ashford', improvements: [], companion: FIRST_COMPANION, runs: 60, settings: [] };
  for (const word of words) {
    const kind = FOLLOWER_KINDS.find((k) => k === word);
    if (word.includes('=')) order.settings.push(word);
    else if (Object.hasOwn(VILLAGES, word)) order.village = word as Order['village'];
    else if (Object.hasOwn(IMPROVEMENTS, word)) order.improvements.push(word as ImprovementId);
    else if (kind) {
      const needs = KIND_NEEDS[kind];
      order.improvements.push('companion', ...(needs ? [needs] : []));
      order.companion = kind;
    }
    else if (Number.isNaN(Number(word))) throw new Error(`no Village, Improvement or Follower called ${word}`);
    else if (Number(word) >= 1) order.runs = Math.floor(Number(word));
    else throw new Error(`it takes at least one Journey per style, not ${word}`);
  }
  return order;
}

function applySettings(settings: string[]): void {
  for (const setting of settings) {
    const [path, value] = setting.split('='), keys = path.split('.'), last = keys.pop()!;
    const holder = keys.reduce<any>((o, k) => o?.[k], Object.hasOwn(VILLAGES, keys[0]) ? VILLAGES : CFG);
    if (typeof holder?.[last] !== 'number') throw new Error(`no numeric setting called ${path}`);
    holder[last] = Number(value);
  }
}

function report(name: string, { village, improvements, companion, runs }: Order): string {
  const ends: Journey[] = [], lostOn: Record<number, number> = {};
  const camps: Record<Ground, number> = { high: 0, level: 0, hollow: 0 };
  const lamps: Array<{ all: number; alive: number }> = []; // Lamplighters by Night, counted from 1
  let lampsOut = 0; // those of the Nights in which the Fire went out
  for (let seed = 1; seed <= runs; seed++) {
    const j = createJourney(seed * 7919, VILLAGES[village], improvements, companion), bot = createBot(STYLES[name]);
    const lamplighters = (): number[] => j.followers.filter((f) => f.kind === 'lamplighter').map((f) => f.id);
    let watched: number[] = []; // the Lamplighters of this Night
    while (j.outcome === 'travelling' && j.time < 3600) {
      step(j, bot(j));
      if (j.events.some((e) => e.type === 'nightfall')) {
        camps[groundAt(j.road, j.cart.x)]++;
        watched = lamplighters();
      }
      if (j.events.some((e) => e.type === 'dawn') && watched.length) {
        const left = lamplighters(), count = (lamps[j.day - 1] ??= { all: 0, alive: 0 });
        count.all += watched.length;
        count.alive += watched.filter((id) => left.includes(id)).length;
        watched = [];
      }
    }
    lampsOut += watched.length;
    if (j.outcome !== 'arrived') lostOn[j.day] = (lostOn[j.day] ?? 0) + 1;
    ends.push(j);
  }
  const won = ends.filter((j) => j.outcome === 'arrived');
  const row = [
    name.padEnd(14), cell((100 * won.length) / runs), cell(mean(won.map((j) => j.time / 60))), cell(mean(won.map((j) => j.day - 1))),
    cell(mean(won.map(deliveredFire))), cell(mean(ends.map((j) => j.tally.falls))), cell(mean(ends.map((j) => j.gathered))),
    ...causesIn(village).map((c) => cell(mean(ends.map((j) => j.losses[c])))),
  ].join(' ');
  const where = Object.entries(camps).map(([ground, nights]) => `${ground} ${nights}`).join(', ');
  const survived = lamps.map(({ all, alive }, n) => `Night ${n} ${Math.round((100 * alive) / all)}% of ${all}`).filter(Boolean).join(', ') || 'none';
  const lampLine = `\n  Lamplighters alive at dawn: ${survived}${lampsOut ? `; ${lampsOut} were there when the Fire went out` : ''}`;
  const byRains = Array.from({ length: CFG.RAIN.MOST + 1 }, (_, n) => ends.filter((j) => j.rains.length === n))
    .map((some, n) => some.length && `${n || 'none'} ${Math.round((100 * some.filter((j) => j.outcome === 'arrived').length) / some.length)}% of ${some.length}`)
    .filter(Boolean).join(', ');
  const rainLine = VILLAGES[village].rains ? `\n  Arrives by number of Rains: ${byRains}` : '';
  return `${row}\n  Nights by ground: ${where}; lost on day/night: ${JSON.stringify(lostOn)}${lamps.length || lampsOut ? lampLine : ''}${rainLine}`;
}

/** The Journey as it would be if this Night had found the Caravan at x instead. */
function campAt(j: Journey, x: number): Journey {
  const moved = structuredClone(j), by = x - j.cart.x;
  moved.cart.x = x;
  moved.bearer.x += by;
  for (const one of [...moved.followers, ...moved.shades, ...moved.barricades]) one.x += by;
  for (const fire of moved.thrown) { fire.from += by; fire.x += by; fire.to += by; }
  for (const stone of moved.stones) { stone.from += by; stone.to += by; }
  moved.things = moved.things.filter((t) => t.kind !== 'lurker'); // the Lurkers of another stretch of Road are not part of this Night
  return moved;
}

/** The same Nights, with the same Caravans, on the highest ground of the Road and in its deepest Hollow. */
function compareCamps({ village, improvements, companion, runs }: Order): string {
  const { road } = VILLAGES[village], style = STYLES[CAMPER];
  const places = Array.from({ length: Math.floor(road.length / 5) }, (_, i) => i * 5);
  const most = (sign: number): number => places.reduce((best, x) => (sign * prominenceAt(road, x) > sign * prominenceAt(road, best) ? x : best));
  const grounds = { 'High ground': most(1), Hollow: most(-1) };
  const nights: Array<Record<keyof typeof grounds, NightCost[]>> = []; // by Night, counted from 1
  for (let seed = 1; seed <= runs; seed++) {
    const j = createJourney(seed * 7919, VILLAGES[village], improvements, companion), bot = createBot(style);
    while (j.outcome === 'travelling' && j.time < 3600) {
      step(j, bot(j));
      if (!j.events.some((e) => e.type === 'nightfall')) continue;
      nights[j.day] ??= { 'High ground': [], Hollow: [] };
      for (const [ground, x] of Object.entries(grounds) as Array<[keyof typeof grounds, number]>) {
        const night = campAt(j, x), camper = createBot(style);
        const fire = night.load + night.bearer.torch, followers = night.tally.followersLost;
        while (night.outcome === 'travelling' && night.phase === 'night') step(night, camper(night));
        nights[j.day][ground].push({
          fire: fire - night.load - night.bearer.torch, followers: night.tally.followersLost - followers, out: night.outcome === 'lost',
        });
      }
    }
  }
  const lines = nights.map((night, n) => `  Night ${n} ${Object.entries(night).map(([ground, v]) =>
    `${ground}: ${mean(v.map((t) => t.fire)).toFixed(1)} Fire, ${mean(v.map((t) => t.followers)).toFixed(1)} Followers, out ${Math.round(100 * mean(v.map((t) => +t.out)))}%`,
  ).join('   ')}   (${night.Hollow.length} Nights)`).filter(Boolean);
  return [
    `The Nights of the ${CAMPER} player, played again on the highest ground of the Road (at ${grounds['High ground']}) and in its deepest Hollow (at ${grounds.Hollow}).`,
    'Fire and Followers lost in the Night, and how often the Fire goes out:', ...lines,
  ].join('\n');
}

/** The same Journeys with and without stopping under the Shelters. A lost one delivers nothing. */
function compareStops(rain: string, { village, improvements, companion, runs }: Order): string {
  if (rain !== 'as it is') Object.assign(CFG.RAIN, { LOAD: 0, TORCH: 1 }); // this thread does nothing else
  const play = (seed: number, shelters: boolean): { fire: number; stopped: boolean } => {
    const j = createJourney(seed * 7919, VILLAGES[village], improvements, companion), bot = createBot({ ...STYLES[STOPPER], shelters });
    let stopped = false;
    while (j.outcome === 'travelling' && j.time < 3600) {
      step(j, bot(j));
      if (j.events.some((e) => e.type === 'camp' && e.made) && isSheltered(j.road, j.cart.x)) stopped = true;
    }
    return { fire: j.outcome === 'arrived' ? deliveredFire(j) : 0, stopped };
  };
  const pairs = Array.from({ length: runs }, (_, i) => ({ passes: play(i + 1, false), stops: play(i + 1, true) }));
  const gains = pairs.map(({ passes, stops }) => stops.fire - passes.fire), gain = mean(gains), error = Math.sqrt(mean(gains.map((g) => (g - gain) ** 2)) / runs);
  const arrive = (which: 'passes' | 'stops'): string => `${((100 * pairs.filter((p) => p[which].fire > 0).length) / runs).toFixed(1)}%`;
  const used = gains.filter((_, i) => pairs[i].stops.stopped);
  return `  With a Rain ${rain}: ${mean(pairs.map((p) => p.passes.fire)).toFixed(2)} Fire without stopping, ${mean(pairs.map((p) => p.stops.fire)).toFixed(2)} stopping, a gain of ${gain.toFixed(2)} (give or take ${error.toFixed(2)}); ` +
    `arrives ${arrive('passes')} and ${arrive('stops')}; stops in ${Math.round((100 * used.length) / runs)}% of the Journeys, and gains ${mean(used).toFixed(2)} in those`;
}

if (isMainThread) {
  const order = readOrder(process.argv.slice(2));
  applySettings(order.settings); // fail early on a wrong name
  const stops = VILLAGES[order.village].road.shelters.length ? Object.values(STOPS) : [];
  const names = [...Object.keys(STYLES), ...stops, CAMPS], rows: string[] = [];
  let next = 0;
  const lane = async (): Promise<void> => {
    while (next < names.length) {
      const i = next++;
      rows[i] = await new Promise<string>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { name: names[i], order } });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(names.length, availableParallelism() - 2)) }, lane));
  const owned = [...new Set(order.improvements)].map((id) => IMPROVEMENTS[id].name + (id === 'companion' ? ` (${order.companion})` : ''));
  console.log(`${VILLAGES[order.village].name}, ${order.runs} Journeys per style, ${owned.length ? `with ${owned.join(' and ')}` : 'no Improvements'}`);
  console.log(['style'.padEnd(14), ...['arrive %', 'minutes', 'nights', 'delivered', 'falls', 'gathered', ...causesIn(order.village)].map((h) => cell(h))].join(' '));
  const styles = names.length - stops.length - 1;
  console.log(rows.slice(0, styles).join('\n'));
  if (stops.length) console.log(`What stopping under a Shelter in a Rain is worth to the ${STOPPER} player, in Fire delivered, a lost Journey counting as 0:\n${rows.slice(styles, -1).join('\n')}`);
  console.log(rows.at(-1));
} else {
  applySettings(workerData.order.settings);
  const { name, order } = workerData;
  const rain = Object.entries(STOPS).find(([, job]) => job === name)?.[0];
  parentPort!.postMessage(name === CAMPS ? compareCamps(order) : rain ? compareStops(rain, order) : report(name, order));
}
