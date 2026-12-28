import { VILLAGE_IDS, type VillageId } from '../sim/campaign.ts';
import { VILLAGES, type Village } from '../sim/villages.ts';
import type { Look } from './look.ts';

// What makes the Road to each Village look different. The pictures are named, not
// loaded, so that the colours can be tested without a browser.

/** A strip of hills that repeats for ever. */
export interface HillPlan {
  picture: string; flip?: boolean; scale: number;
  squash?: number; // height only: above 1 the slopes are steeper
  parallax: number; foot: number; shift: number; haze: number; mist: number;
}
/** The one thing on the horizon that is seen nowhere else. It stands between the first hills and the second. */
export interface LandmarkPlan { picture: string; x: number; parallax: number; sink: number; scale: number; haze: number; mist: number }

/** What stands over the Road where the Rain does not reach. Every other one along a Road is mirrored. */
export interface ShelterPlan {
  far: string; // drawn before the ground, which hides its feet
  roof: number; // how high its top stands above the ground: there the drops end
  near?: { pier: string; stump: string; at: number }; // what stands in front of the Road, and how far from the middle
}

export interface Place {
  days: Look[]; // they follow each other in this order; where a Journey starts in it depends on the seed it started from
  dusk: Look;
  night: Look;
  fog: number; // how thick the fog on the Road is
  moon: { x: number; way: number; y: number; radius: number }; // x and way are shares of the view's width: where it starts and how far it goes in a Journey
  hills: HillPlan[]; // from far to near
  landmark: LandmarkPlan;
  shelter?: ShelterPlan; // missing where it never rains
  pineShare: number; // how many trees of the wood behind the Road are pines, 0..1; the others are dead
  bare?: { trees: number }; // a land of stone: how many of the trees still stand there, 0..1. The grass has no colour, and cairns mark the Road
}

const sunny: Look = {
  top: [0.06, 0.15, 0.33], low: [0.4, 0.5, 0.56], ambient: [1.45, 1.62, 1.85], fog: [0.27, 0.34, 0.39],
  sunlight: [5.2, 4.3, 2.9], disc: [1], day: [1], clear: [1], mist: [0.08], moon: [0], stars: [0],
};
const broken: Look = {
  top: [0.085, 0.15, 0.25], low: [0.36, 0.42, 0.46], ambient: [1.55, 1.65, 1.78], fog: [0.25, 0.29, 0.32],
  sunlight: [2.9, 2.45, 1.8], disc: [0.8], day: [1], clear: [0.5], mist: [0.3], moon: [0], stars: [0],
};
const closed: Look = {
  top: [0.125, 0.148, 0.172], low: [0.3, 0.325, 0.34], ambient: [1.7, 1.75, 1.78], fog: [0.215, 0.235, 0.25],
  sunlight: [0.35, 0.34, 0.32], disc: [0], day: [1], clear: [0], mist: [0.65], moon: [0], stars: [0],
};

const ashford: Place = {
  days: [sunny, broken, sunny, closed],
  dusk: {
    top: [0.012, 0.013, 0.018], low: [0.085, 0.05, 0.038], ambient: [0.32, 0.29, 0.3], fog: [0.036, 0.029, 0.029],
    sunlight: [0.12, 0.05, 0.02], disc: [0], day: [0], clear: [0], mist: [1], moon: [0.5], stars: [0.2],
  },
  night: {
    top: [0.005, 0.0066, 0.01], low: [0.017, 0.022, 0.031], ambient: [0.175, 0.21, 0.27], fog: [0.0125, 0.0165, 0.0235],
    sunlight: [0, 0, 0], disc: [0], day: [0], clear: [0], mist: [1], moon: [0.6], stars: [0.8],
  },
  fog: 1,
  moon: { x: 0.77, way: -0.12, y: 44, radius: 8.2 },
  hills: [
    { picture: 'hillFar', parallax: 0.06, scale: 1.45, foot: 4, shift: -250, haze: 0.64, mist: 0.5 },
    { picture: 'hillMid', parallax: 0.13, scale: 1.25, foot: 6, shift: 170, haze: 0.46, mist: 0.8 },
    { picture: 'hillNear', parallax: 0.3, scale: 1.15, foot: 6, shift: 40, haze: 0.28, mist: 0.95 },
  ],
  landmark: { picture: 'castle', x: 2, parallax: 0.09, sink: -64, scale: 0.95, haze: 0.56, mist: 0.9 },
  pineShare: 0.8,
};

// A drowned land: pale green air that never quite clears, steep slopes on both
// sides, dead trees at the bottom. The moon is large and hangs low over the broken arches.
const hollowmere: Place = {
  days: [
    {
      top: [0.13, 0.21, 0.24], low: [0.56, 0.58, 0.47], ambient: [1.6, 1.68, 1.5], fog: [0.38, 0.41, 0.33],
      sunlight: [3.9, 3.3, 2.0], disc: [0.9], day: [1], clear: [0.8], mist: [0.5], moon: [0], stars: [0],
    },
    {
      top: [0.15, 0.185, 0.175], low: [0.42, 0.45, 0.38], ambient: [1.65, 1.75, 1.6], fog: [0.31, 0.34, 0.285],
      sunlight: [0.6, 0.56, 0.42], disc: [0.12], day: [1], clear: [0.1], mist: [0.85], moon: [0], stars: [0],
    },
    {
      top: [0.13, 0.19, 0.2], low: [0.5, 0.52, 0.43], ambient: [1.6, 1.7, 1.55], fog: [0.35, 0.38, 0.31],
      sunlight: [2.3, 1.95, 1.3], disc: [0.6], day: [1], clear: [0.4], mist: [0.65], moon: [0], stars: [0],
    },
  ],
  dusk: {
    top: [0.013, 0.013, 0.02], low: [0.07, 0.058, 0.066], ambient: [0.29, 0.31, 0.32], fog: [0.036, 0.036, 0.038],
    sunlight: [0.08, 0.05, 0.03], disc: [0], day: [0], clear: [0.2], mist: [1], moon: [0.45], stars: [0.1],
  },
  night: {
    top: [0.0045, 0.0085, 0.0095], low: [0.021, 0.034, 0.034], ambient: [0.175, 0.225, 0.23], fog: [0.0185, 0.0275, 0.0275],
    sunlight: [0, 0, 0], disc: [0], day: [0], clear: [0.35], mist: [1], moon: [0.6], stars: [0.45],
  },
  fog: 1.5,
  moon: { x: 0.62, way: -0.14, y: 54, radius: 10.5 },
  hills: [
    { picture: 'hillFar', flip: true, parallax: 0.05, scale: 1.45, squash: 1.2, foot: 4, shift: -190, haze: 0.74, mist: 0.5 },
    { picture: 'hillMid', flip: true, parallax: 0.13, scale: 1.3, squash: 0.8, foot: 6, shift: -40, haze: 0.5, mist: 0.95 },
    { picture: 'hillNear', flip: true, parallax: 0.3, scale: 1.3, squash: 0.85, foot: 6, shift: -120, haze: 0.32, mist: 1 },
  ],
  landmark: { picture: 'viaduct', x: 90, parallax: 0.075, sink: -42, scale: 0.86, haze: 0.5, mist: 0.9 },
  shelter: { far: 'archFar', roof: 96, near: { pier: 'archNear', stump: 'archStump', at: 28 } }, // roof: `deck` of ARCH, in tools/art/land.py
  pineShare: 0.3,
};

// A mountain pass: thin, cold air in which even what is far away is sharp, a deep blue sky, bare stone.
// The great beacon stands over the pass: the parallax and x of the landmark put it in the middle of the
// view when the Cart gets there. The moon goes down behind it from one Night to the next.
const cairnwick: Place = {
  days: [
    {
      top: [0.022, 0.095, 0.31], low: [0.31, 0.52, 0.76], ambient: [1.4, 1.7, 2.1], fog: [0.22, 0.35, 0.5],
      sunlight: [4.6, 4.5, 4.1], disc: [1], day: [1], clear: [1.4], mist: [0.05], moon: [0], stars: [0],
    },
    {
      top: [0.075, 0.145, 0.27], low: [0.4, 0.54, 0.69], ambient: [1.5, 1.72, 2], fog: [0.26, 0.36, 0.47],
      sunlight: [2.7, 2.7, 2.6], disc: [0.8], day: [1], clear: [0.6], mist: [0.14], moon: [0], stars: [0],
    },
    {
      top: [0.045, 0.12, 0.28], low: [0.36, 0.54, 0.73], ambient: [1.44, 1.7, 2.05], fog: [0.24, 0.36, 0.49],
      sunlight: [3.8, 3.75, 3.5], disc: [0.95], day: [1], clear: [1.05], mist: [0.08], moon: [0], stars: [0],
    },
  ],
  dusk: {
    top: [0.01, 0.015, 0.032], low: [0.07, 0.058, 0.075], ambient: [0.28, 0.31, 0.38], fog: [0.026, 0.03, 0.042],
    sunlight: [0.1, 0.05, 0.03], disc: [0], day: [0], clear: [0.7], mist: [0.5], moon: [0.4], stars: [0.9],
  },
  night: {
    top: [0.0035, 0.0065, 0.0145], low: [0.0165, 0.0265, 0.045], ambient: [0.165, 0.215, 0.31], fog: [0.0095, 0.0155, 0.0265],
    sunlight: [0, 0, 0], disc: [0], day: [0], clear: [1.3], mist: [0.45], moon: [0.5], stars: [2],
  },
  fog: 0.6,
  moon: { x: 0.86, way: -0.7, y: 52, radius: 6.6 },
  hills: [
    { picture: 'peaks', parallax: 0.045, scale: 1.4, foot: 4, shift: 60, haze: 0.62, mist: 0.4 },
    { picture: 'crags', parallax: 0.15, scale: 1.35, foot: 6, shift: -60, haze: 0.4, mist: 0.6 },
    { picture: 'crags', flip: true, parallax: 0.3, scale: 1, squash: 1.15, foot: 24, shift: 140, haze: 0.24, mist: 0.75 },
    { picture: 'crags', parallax: 0.42, scale: 1.2, squash: 0.85, foot: 50, shift: 40, haze: 0.14, mist: 0.6 }, // below the Road: seen only from its slopes
  ],
  landmark: { picture: 'oldBeacon', x: 160, parallax: 0.1, sink: -44, scale: 0.9, haze: 0.3, mist: 0.6 },
  shelter: { far: 'overhang', roof: 88 }, // roof: `top` of OVERHANG, in tools/art/land.py
  pineShare: 0.4,
  bare: { trees: 0.07 },
};

const PLACES: Record<VillageId, Place> = { ashford, hollowmere, cairnwick };
const byName = new Map(VILLAGE_IDS.map((id) => [VILLAGES[id].name, PLACES[id]]));

export const placeOf = (village: Village): Place => byName.get(village.name)!;
