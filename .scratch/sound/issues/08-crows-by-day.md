# 08 — Crows by Day

Status: resolved
Blocked by: 06
Spec: `.scratch/sound/spec.md`

## What to build

A few distant crows by Day, which fall silent at nightfall: the silence announces the danger.

This is the game's only audio file, and the first exception to `docs/adr/0003-sound-is-generated-by-code.md`. The recording is CC0, short and mono, in a format every target browser decodes, with its licence and source written beside it, as the fonts have theirs.

The agent finds two or three candidates that can be downloaded without an account, puts them on the sound test page and uses the one it judges best from their measures. The author's ear makes the final choice in ticket 11.

Crows are rare, come from changing sides and distances, and vary a little each time. How often they come is a Village setting. If the file fails to load, the game plays without crows and says nothing.

## Done when

- [x] Crows are heard by Day in a Journey, rarely and never at regular intervals
- [x] Tests on the Score, once per Village: crows are possible by Day and never at Night; none starts after nightfall
- [x] The file's licence (CC0) and source are written beside it
- [x] The candidates are on the sound test page, each marked with its source
- [x] With the file missing, the game starts and plays without crows and without a message
- [x] The download grows by little: the file's size is written under Comments
- [x] The measuring command passes

## Comments

### 2026-12-27 — done

- The crow is a CC0 recording made in Vienna, on the Internet Archive: three takes, a crow cawing two or three times. Together they are 389 KB (146, 158 and 85), and the whole build is about 8.8 MB.
- Three candidates are on the sound test page: A, one crow (in the game now); B, a flock, from the same tape; C, a raven, from the SSE library. A was picked from its measures: single caws that stand out from the noise of the place, already far away. In B the caws run into each other, and C is close and dry.
- How often: about every 30 seconds in Ashford, two or three times a Day; about every 45 in Hollowmere, where they are lower and fainter too. The settings are in `src/sound/places.ts`.
- They come from the sides, as the creaking trees do, and are about as loud, measured above 900 Hz: 2 to 9 dB over the wind.
- Checked in a windowless Chrome: in a Journey to Ashford crows were heard twice by Day and never at Night; with the files blocked the same Journey went on without crows, messages or errors.
- 🔀 "The game's only audio file" no longer holds: short sounds have been recordings since ticket 04.
- 🔀 No separate review was run, as for the other single tickets.
- A caw that starts just before nightfall ends after it, within 4 seconds.
- Where recordings were looked for: Wikimedia Commons has crows, but none under CC0; iNaturalist has many under CC0 but forbids automated access, so they can only be downloaded by hand.
- ⚠️ Not heard by the author yet. The final choice is in ticket 11.
