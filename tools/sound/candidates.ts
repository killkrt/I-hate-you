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
  { sound: 'menuMove', among: [
    {
      name: 'A: two sticks',
      source: 'Red Library: Foley Props 2, archive.org/details/Red_Library_Foley_Props_2, CC0',
      takes: [
        new URL('../../src/sound/recordings/menu-move-1.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-move-2.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-move-3.wav', import.meta.url).href,
      ],
    },
    {
      name: 'B: a cup',
      source: 'Red Library: Foley Props 2, archive.org/details/Red_Library_Foley_Props_2, CC0',
      takes: [
        new URL('./candidates/menu-move-cup-1.wav', import.meta.url).href,
        new URL('./candidates/menu-move-cup-2.wav', import.meta.url).href,
        new URL('./candidates/menu-move-cup-3.wav', import.meta.url).href,
      ],
    },
  ] },
  { sound: 'menuPress', among: [
    {
      name: 'A: on a table',
      source: 'Red Library: Foley Props 2, archive.org/details/Red_Library_Foley_Props_2, CC0',
      takes: [
        new URL('../../src/sound/recordings/menu-press-1.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-press-2.wav', import.meta.url).href,
      ],
    },
    {
      name: 'B: hollow wood',
      source: 'Red Library: Foley Props 4, archive.org/details/Red_Library_Foley_Props_4, CC0',
      takes: [
        new URL('./candidates/menu-press-hollow-1.wav', import.meta.url).href,
        new URL('./candidates/menu-press-hollow-2.wav', import.meta.url).href,
        new URL('./candidates/menu-press-hollow-3.wav', import.meta.url).href,
      ],
    },
  ] },
  { sound: 'menuBack', among: [
    {
      name: 'A: leather',
      source: 'Red Library: Foley Props 1, archive.org/details/Red_Library_Foley_Props_1, CC0',
      takes: [
        new URL('../../src/sound/recordings/menu-back-1.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-back-2.wav', import.meta.url).href,
      ],
    },
    {
      name: 'B: a sand bag',
      source: 'Red Library: Impacts, archive.org/details/Red_Library_Impacts, CC0',
      takes: [
        new URL('./candidates/menu-back-bag-1.wav', import.meta.url).href,
      ],
    },
  ] },
  { sound: 'menuBuy', among: [
    {
      name: 'A: a match',
      source: 'Red Library: Foley Props 1, archive.org/details/Red_Library_Foley_Props_1, CC0',
      takes: [
        new URL('../../src/sound/recordings/menu-buy-1.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-buy-2.wav', import.meta.url).href,
      ],
    },
    {
      name: 'B: a flare',
      source: 'SSE Library: FIRE, archive.org/details/SSE_Library_FIRE, CC0',
      takes: [
        new URL('./candidates/menu-buy-flare-1.wav', import.meta.url).href,
      ],
    },
  ] },
  { sound: 'menuRefused', among: [
    {
      name: 'A: a hollow knock',
      source: 'Red Library: Impacts, archive.org/details/Red_Library_Impacts, CC0',
      takes: [
        new URL('../../src/sound/recordings/menu-refused-1.wav', import.meta.url).href,
        new URL('../../src/sound/recordings/menu-refused-2.wav', import.meta.url).href,
      ],
    },
    {
      name: 'B: a flat knock',
      source: 'Red Library: Foley Props 4, archive.org/details/Red_Library_Foley_Props_4, CC0',
      takes: [
        new URL('./candidates/menu-refused-flat-1.wav', import.meta.url).href,
        new URL('./candidates/menu-refused-flat-2.wav', import.meta.url).href,
      ],
    },
  ] },
];
