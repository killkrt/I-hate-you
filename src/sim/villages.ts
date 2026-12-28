import type { Road } from './road.ts';
import type { ShadeKind } from './types.ts';

// What makes each Village different. Units are the same as in config.ts, which
// holds the numbers that are the same everywhere.

/** A wave comes from BOTH sides every `gap` seconds; its size per side grows during the Night. */
export interface Night {
  gap: number;
  from: number;
  to: number;
  thief: number; // share of the wave
  brute: number; // share of the wave
  hurler: number; // share of the wave
}

/** One Shade that comes outside the waves, from a random side. */
export interface LoneShade {
  kind: ShadeKind;
  night: number; // 1 is the first Night
  at: number; // seconds into that Night
}

export interface Village {
  name: string;
  startLoad: number;
  emberDrop: number; // chance that a dying Shade leaves an Ember
  nights: Night[]; // the last one repeats, larger each time (LATE_NIGHT_EXTRA)
  loneShades: LoneShade[];
  rains: boolean; // whether it can rain there; how much is in config.ts
  road: Road;
}

const ashford: Village = {
  name: 'Ashford',
  startLoad: 19,
  emberDrop: 0.1,
  nights: [
    { gap: 13, from: 1, to: 3, thief: 0, brute: 0, hurler: 0 },
    { gap: 12, from: 2, to: 6, thief: 0.2, brute: 0, hurler: 0 },
    { gap: 11, from: 3, to: 11, thief: 0.22, brute: 0, hurler: 0 },
  ],
  loneShades: [{ kind: 'brute', night: 3, at: 40 }],
  rains: false,
  road: {
    length: 2400,
    points: [
      [130, 0], [300, 14], [430, 6], [620, 34], [800, 4], [980, 30], [1130, 12], [1330, 42],
      [1540, 2], [1700, 26], [1830, 14], [2040, 40], [2230, 8], [2350, 3],
    ],
    shelters: [],
  },
};

// Hollowmere's three Hollows lie where Night finds a Cart that is neither Stoked
// nor stopped early; the rim before each of them is the only High ground. Two of the
// Shelters stand at the bottom of a Hollow, so that a Night there is dry but badly placed.
const hollowmere: Village = {
  name: 'Hollowmere',
  startLoad: 20,
  emberDrop: 0.1,
  nights: [
    { gap: 13, from: 1, to: 3, thief: 0.1, brute: 0.04, hurler: 0 },
    { gap: 12, from: 2, to: 5, thief: 0.2, brute: 0.04, hurler: 0 },
    { gap: 11, from: 3, to: 8, thief: 0.22, brute: 0.065, hurler: 0 }, // 0.08 before the Rain, which takes about 4 Fire in a Journey
  ],
  loneShades: [
    { kind: 'brute', night: 1, at: 50 },
    { kind: 'brute', night: 2, at: 45 },
    { kind: 'brute', night: 3, at: 40 },
  ],
  rains: true,
  road: {
    length: 2700,
    points: [
      [120, 34], [320, 48], [545, 56], [685, 40], [815, 0], [890, 2], [1010, 32], [1180, 54], [1315, 58], [1465, 42],
      [1595, 2], [1670, 4], [1790, 34], [1960, 56], [2095, 60], [2245, 44], [2375, 4], [2450, 6], [2570, 36], [2670, 44],
    ],
    shelters: [860, 1230, 1820, 2420],
  },
};

// The climb to the pass is most of the Road, and the pass is its only High ground. An
// unhurried Cart is on a slope at nightfall: to spend the Night on a terrace it stops
// early, and to reach the pass by the second Night it needs a light Load or some Stoking.
// The Shelters stand on the two terraces and on the first ledge of the descent. The third
// Night finds an unhurried Cart on the slope beyond that ledge; Better wheels take it on to the second.
const cairnwick: Village = {
  name: 'Cairnwick',
  startLoad: 20,
  emberDrop: 0.1,
  nights: [
    { gap: 13, from: 1, to: 3, thief: 0.1, brute: 0.04, hurler: 0 },
    { gap: 12, from: 2, to: 5, thief: 0.2, brute: 0.04, hurler: 0.08 },
    { gap: 11, from: 3, to: 10, thief: 0.22, brute: 0.065, hurler: 0.08 },
  ],
  loneShades: [{ kind: 'hurler', night: 1, at: 35 }],
  rains: true,
  road: {
    length: 2520,
    points: [
      [130, 6], [510, 66], [660, 70], [1020, 130], [1170, 134], [1500, 182], [1600, 202], [1980, 124], [2110, 121],
      [2300, 98], [2430, 95], [2540, 86],
    ],
    shelters: [600, 1100, 2050],
  },
};

export const VILLAGES = { ashford, hollowmere, cairnwick };
