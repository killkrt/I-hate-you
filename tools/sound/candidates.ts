import type { ContinuousSound, ShortSound } from '../../src/sound/score.ts';

// Recordings to choose among by ear, on the sound test page only.
// Where each comes from is in candidates/CC0.txt; the first of each sound is the one the game plays now.

export interface Candidate { name: string; source: string; takes: readonly string[]; counts?: boolean } // `counts` is the Score's: whether every Fire gone from the Torch is heard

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

const CLOTH = 'Red Library: Foley Props 5 and Fire, archive.org/details/Red_Library_Foley_Props_5, CC0';
const FLAPS = [new URL('../../src/sound/recordings/torch-loop.wav', import.meta.url).href];
const TORCHES: readonly Candidate[] = [
  { name: 'A: flaps', source: CLOTH, takes: FLAPS },
  {
    name: 'B: only crackles',
    source: 'Red Library: Fire, archive.org/details/Red_Library_Fire, CC0',
    takes: [
      new URL('./candidates/torch-crackles-1.wav', import.meta.url).href,
      new URL('./candidates/torch-crackles-2.wav', import.meta.url).href,
      new URL('./candidates/torch-crackles-3.wav', import.meta.url).href,
    ],
  },
  { name: 'C: flaps, and a puff for every Fire gone', source: CLOTH, takes: FLAPS, counts: true },
];

/** The sounds with more than one recording to choose from. */
export const CANDIDATES: ReadonlyArray<{ sound: ShortSound | ContinuousSound; among: readonly Candidate[] }> = [
  { sound: 'cartFire', among: HEARTHS },
  { sound: 'torch', among: TORCHES },
  { sound: 'crow', among: CROWS },
];
