import type { ContinuousSound, ShortSound } from '../../src/sound/score.ts';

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

const HEARTHS: readonly Candidate[] = [
  { name: 'A: close up', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('../../src/sound/recordings/cart-fire-loop.wav', import.meta.url).href] },
  { name: 'B: dense crackles', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/cart-fire-small.wav', import.meta.url).href] },
  { name: 'C: a campfire', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/cart-fire-camp.wav', import.meta.url).href] },
];

const TORCHES: readonly Candidate[] = [
  { name: 'A: a real torch', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('../../src/sound/recordings/torch-loop.wav', import.meta.url).href] },
  { name: 'B: a torch swung about', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/torch-swung.wav', import.meta.url).href] },
  { name: 'C: as A, with crackles', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/torch-crackling.wav', import.meta.url).href] },
  { name: 'D: as A, longer and untouched', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/torch-untouched.wav', import.meta.url).href] },
  { name: 'E: a steady flame that crackles', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/torch-steady.wav', import.meta.url).href] },
  { name: 'F: as E, with the gusts of A', source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0', takes: [new URL('./candidates/torch-steady-moved.wav', import.meta.url).href] },
];

/** The sounds with more than one recording to choose from. */
export const CANDIDATES: ReadonlyArray<{ sound: ShortSound | ContinuousSound; among: readonly Candidate[] }> = [
  { sound: 'cartFire', among: HEARTHS },
  { sound: 'torch', among: TORCHES },
  { sound: 'crow', among: CROWS },
];
