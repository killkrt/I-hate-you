import type { ShortSound } from '../../src/sound/score.ts';

// Recordings to choose among by ear, on the sound test page only.
// Where each comes from is in candidates/CC0.txt; the first of each sound is the one the game plays now.

export interface Candidate { name: string; source: string; takes: readonly string[] }

const VIENNA = 'Cuervos en Viena, archive.org/details/1200pxCrowsInEngland, CC0';

const CROWS: readonly Candidate[] = [
  {
    name: 'A: one crow',
    source: VIENNA,
    takes: [
      new URL('../../src/sound/recordings/crow-1.wav', import.meta.url).href,
      new URL('../../src/sound/recordings/crow-2.wav', import.meta.url).href,
      new URL('../../src/sound/recordings/crow-3.wav', import.meta.url).href,
    ],
  },
  { name: 'B: a flock', source: VIENNA, takes: [new URL('./candidates/crow-flock-1.wav', import.meta.url).href] },
  { name: 'C: a raven', source: 'SSE Library: BIRDS, archive.org/details/SSE_Library_BIRDS, CC0', takes: [new URL('./candidates/crow-raven-1.wav', import.meta.url).href] },
];

/** The sounds with more than one recording to choose from. */
export const CANDIDATES: ReadonlyArray<{ sound: ShortSound; among: readonly Candidate[] }> = [
  { sound: 'crow', among: CROWS },
];
