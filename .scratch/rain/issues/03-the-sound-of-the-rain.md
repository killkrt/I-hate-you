# 03 — The sound of the Rain

Status: resolved
Blocked by: 01
Spec: `.scratch/rain/spec.md`

## What to build

The Rain is heard while it falls, and the wind rises in the warning. The agent finds three or four CC0 recordings that can be downloaded without an account, puts them on the sound test page as lettered alternatives and uses the one it judges best from their measures. The author chooses by ear.

Freesound and OpenGameArt forbid automated downloads; the film libraries on the Internet Archive have worked before.

## Done when

- [x] The Rain comes in and goes out little by little, and is not heard in Ashford
- [x] The wind rises through the warning, and settles again after the Rain
- [x] It is part of the ambience: `npm run sounds` passes, with the theft and the gasps of the Torch louder than everything else in the most crowded Night, played under the Rain too
- [x] The alternatives are on the sound test page, each marked with its source
- [x] Source and licence are in `src/sound/recordings/CC0.txt`; the size added to the download is written under Comments
- [x] With the file missing, the game plays without it and without a message
- [x] The tests of the spec on the Score pass
- [x] The author has chosen

## Comments

### 2026-12-28 — built, waiting for the author's choice

- To choose: `npm run dev`, then <http://localhost:5173/#sound>. The four alternatives come first on the page, equally loud, over the wind of Hollowmere. *Let a Rain come and go* plays a whole one, warning included. All are from the Red Library: Nature Rain, on the Internet Archive, CC0.
  - A: single drops on stone. In the game now: of the four its drops stand apart the most, so it is the least like the wind, which is a hiss too.
  - B: a downpour, denser. C: on wet ground, with more of the low part. D: heavy and even, the closest to a plain hiss.
- Size added to the download: 576 KB, for 12 seconds. The recordings go from 5.8 to 6.3 MB.
- `npm run sounds`: 66 checks, all pass. The most crowded Night of Hollowmere is now also played under the Rain and in its warning. At worst the theft stays 6.7 dB over the rest and the gasps of the Torch 2.1 dB, as without Rain (6.7 and 2.2), because everything of the ambience is turned down when they play.
- With the file blocked, a Journey under the Rain went on in a windowless Chrome, with no message on the screen nor in the console.
- The wind does not follow `windOf`, in `src/render/look.ts`, to the letter: that one is at its hardest after 3 seconds, while here the ticket asks for a wind that rises through the whole warning. More than half of the rise still comes in the first 4 seconds.
- The Rain is silent in the warning and under the screens, pause included, as everything of a Journey but its wind.
- For ticket 04: the Rain is heard the same everywhere. Whether it is fainter under a Shelter is not decided.

### 2026-12-28 — chosen by the author

- A, single drops on stone, 6 dB quieter: it is now about as loud as the wind. The other three and the means to compare them are gone from the sound test page; *The sky* and *Let a Rain come and go* stay.
- `npm run sounds` passes again. A real phone is left to ticket 07.
