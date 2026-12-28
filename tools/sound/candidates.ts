// Recordings of the Rain to choose among by ear, on the sound test page only.
// Where each comes from is in candidates/CC0.txt; the first is the one the game plays now.

export interface Candidate { name: string; source: string; address: string }

const FROM = 'Red Library: Nature Rain, archive.org/details/Red_Library_Nature_Rain, CC0';

export const RAINS: readonly Candidate[] = [
  { name: 'A: single drops on stone', source: `R22-16-Rain on Hard Surface, ${FROM}`, address: new URL('../../src/sound/recordings/rain-loop.wav', import.meta.url).href },
  { name: 'B: a downpour', source: `R23-32-Rain Downpour, ${FROM}`, address: new URL('./candidates/rain-downpour.wav', import.meta.url).href },
  { name: 'C: on wet ground', source: `R22-22-Rain Falls on Wet Surface, ${FROM}`, address: new URL('./candidates/rain-wet-ground.wav', import.meta.url).href },
  { name: 'D: heavy and even', source: `R30-25a-Steady Heavy Rain, ${FROM}`, address: new URL('./candidates/rain-steady.wav', import.meta.url).href },
];
