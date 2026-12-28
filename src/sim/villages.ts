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
    { gap: 13, from: 1, to: 3, thief: 0, brute: 0 },
    { gap: 12, from: 2, to: 6, thief: 0.2, brute: 0 },
    { gap: 11, from: 3, to: 11, thief: 0.22, brute: 0 },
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
    { gap: 13, from: 1, to: 3, thief: 0.1, brute: 0.04 },
    { gap: 12, from: 2, to: 5, thief: 0.2, brute: 0.04 },
    { gap: 11, from: 3, to: 8, thief: 0.22, brute: 0.065 }, // 0.08 before the Rain, which takes about 4 Fire in a Journey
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

export const VILLAGES = { ashford, hollowmere };
