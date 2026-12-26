import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CFG } from '../src/sim/config.ts';
import { createJourney, deliveredFire, step } from '../src/sim/journey.ts';
import { groundAt } from '../src/sim/road.ts';
import type { Journey, LossCause } from '../src/sim/types.ts';
import { VILLAGES } from '../src/sim/villages.ts';
import { createBot, STYLES } from './bot.ts';

// Plays many Journeys with scripted players and prints how they went.
// Each style runs in its own thread, leaving two cores free.
// Usage: npm run balance -- [journeys per style] [SETTING=value ...]
// e.g.   npm run balance -- 100 STRIKE.cost=0.3 ashford.emberDrop=0.2 ashford.nights.2.to=6
// A setting is a number of config.ts, or of villages.ts when it starts with a Village.

const CAUSES: LossCause[] = ['hired', 'built', 'stoked', 'moves', 'struck', 'dark', 'falls', 'stolen'];
const mean = (v: number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const cell = (v: string | number, width = 9): string => String(typeof v === 'number' ? v.toFixed(1) : v).padStart(width);

function applySettings(settings: string[]): void {
  for (const setting of settings) {
    const [path, value] = setting.split('='), keys = path.split('.'), last = keys.pop()!;
    const holder = keys.reduce<any>((o, k) => o?.[k], keys[0] in VILLAGES ? VILLAGES : CFG);
    if (typeof holder?.[last] !== 'number') throw new Error(`no numeric setting called ${path}`);
    holder[last] = Number(value);
  }
}

function report(name: string, runs: number): string {
  const ends: Journey[] = [], lostOn: Record<number, number> = {};
  const stolenOn: Record<string, number[]> = { high: [], level: [], hollow: [] };
  for (let seed = 1; seed <= runs; seed++) {
    const j = createJourney(seed * 7919), bot = createBot(STYLES[name]);
    let before = 0, camp = 'level';
    while (j.outcome === 'travelling' && j.time < 3600) {
      step(j, bot(j));
      for (const e of j.events) {
        if (e.type === 'nightfall') { before = j.losses.stolen; camp = groundAt(j.road, j.cart.x); }
        if (e.type === 'dawn') stolenOn[camp].push(j.losses.stolen - before);
      }
    }
    if (j.outcome !== 'arrived') lostOn[j.day] = (lostOn[j.day] ?? 0) + 1;
    ends.push(j);
  }
  const won = ends.filter((j) => j.outcome === 'arrived');
  const row = [
    name.padEnd(14), cell((100 * won.length) / runs), cell(mean(ends.map((j) => j.time / 60))), cell(mean(won.map((j) => j.day - 1))),
    cell(mean(won.map(deliveredFire))), cell(mean(ends.map((j) => j.tally.falls))), cell(mean(ends.map((j) => j.gathered))),
    ...CAUSES.map((c) => cell(mean(ends.map((j) => j.losses[c])))),
  ].join(' ');
  const nights = Object.entries(stolenOn).map(([g, v]) => `${g} ${mean(v).toFixed(1)} (${v.length})`).join(', ');
  return `${row}\n  stolen per Night by ground: ${nights}; lost on day/night: ${JSON.stringify(lostOn)}`;
}

if (isMainThread) {
  const runs = Number(process.argv[2] ?? 60), settings = process.argv.slice(3);
  applySettings(settings); // fail early on a wrong name
  const names = Object.keys(STYLES), rows: string[] = [];
  let next = 0;
  const lane = async (): Promise<void> => {
    while (next < names.length) {
      const i = next++;
      rows[i] = await new Promise<string>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { name: names[i], runs, settings } });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(names.length, availableParallelism() - 2)) }, lane));
  console.log(['style'.padEnd(14), ...['arrive %', 'minutes', 'nights', 'delivered', 'falls', 'gathered', ...CAUSES].map((h) => cell(h))].join(' '));
  console.log(rows.join('\n'));
} else {
  applySettings(workerData.settings);
  parentPort!.postMessage(report(workerData.name, workerData.runs));
}
