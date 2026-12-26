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
  road: Road;
}

const ashford: Village = {
  name: 'Ashford',
  startLoad: 20,
  emberDrop: 0.1,
  nights: [
    { gap: 13, from: 1, to: 3, thief: 0, brute: 0 },
    { gap: 12, from: 2, to: 5, thief: 0.2, brute: 0 },
    { gap: 11, from: 3, to: 8, thief: 0.22, brute: 0 },
  ],
  loneShades: [{ kind: 'brute', night: 3, at: 40 }],
  road: {
    length: 2400,
    points: [
      [130, 0], [300, 14], [430, 6], [620, 34], [800, 4], [980, 30], [1130, 12], [1330, 42],
      [1540, 2], [1700, 26], [1830, 14], [2040, 40], [2230, 8], [2350, 3],
    ],
  },
};

export const VILLAGES = { ashford };
