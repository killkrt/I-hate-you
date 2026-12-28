import { VILLAGE_IDS, type VillageId } from '../sim/campaign.ts';
import { VILLAGES, type Village } from '../sim/villages.ts';
import type { SongName } from './matter.ts';
import type { ChanceSound } from './score.ts';

// What makes the Road to each Village sound different. The sounds are the same
// everywhere, and only these settings change; the Music is a Song of its own. All of them are tuning, judged by ear.

/** The wind at one time of the day. */
export interface Wind {
  level: number; // how strong it is, from 0 to 1
  body: number; // from 0, high and open, to 1, low and dark
  broken: number; // from 0, steady, to 1, all gusts and lulls
}

/** A sound that comes by itself now and then. */
export interface NowAndThen {
  every: number; // seconds from one to the next, on average
  loudness: number; // from 0 to 1
  pitch: number; // around 1: the lower, the larger what makes it
}

export interface PlaceSound {
  song: SongName;
  day: Wind;
  night: Wind;
  byChance: Record<ChanceSound, NowAndThen>;
}

// Open hills: a wind that comes in gusts, a tree here and there, and a few crows.
const ashford: PlaceSound = {
  song: 'pulse',
  day: { level: 0.8, body: 0.35, broken: 0.6 },
  night: { level: 0.5, body: 0.8, broken: 0.35 },
  byChance: { creak: { every: 18, loudness: 1, pitch: 1 }, crow: { every: 30, loudness: 1, pitch: 1 } },
};

// A drowned valley: the air hardly moves and hums low, among large dead trees. Hardly a crow comes here.
const hollowmere: PlaceSound = {
  song: 'embers',
  day: { level: 0.6, body: 0.65, broken: 0.15 },
  night: { level: 0.42, body: 1, broken: 0.05 },
  byChance: { creak: { every: 11, loudness: 0.9, pitch: 0.85 }, crow: { every: 45, loudness: 0.8, pitch: 0.93 } },
};

// A bare pass: a high, thin wind that hardly rests by Day and howls in gusts at Night. Next to no wood is left to creak; crows are at home among the stones.
const cairnwick: PlaceSound = {
  song: 'beacon',
  day: { level: 0.78, body: 0.05, broken: 0.35 },
  night: { level: 0.62, body: 0.4, broken: 0.55 },
  byChance: { creak: { every: 40, loudness: 0.7, pitch: 1.2 }, crow: { every: 26, loudness: 1, pitch: 1.1 } },
};

const PLACES: Record<VillageId, PlaceSound> = { ashford, hollowmere, cairnwick };
const byName = new Map(VILLAGE_IDS.map((id) => [VILLAGES[id].name, PLACES[id]]));

export const soundOf = (village: Village): PlaceSound => byName.get(village.name)!;
