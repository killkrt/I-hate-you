# 08 — The look of Hollowmere

Status: resolved
Blocked by: 02
Spec: `.scratch/mini-campaign/spec.md`

## What to build

Hollowmere gets its own atmosphere from the existing pieces: other hills, skies and mist. One new picture, a broken viaduct, replaces the castle in its background. Ashford looks exactly as before.

## Done when

- [x] A single still picture is enough to tell the two Villages apart, by Day and at Night
- [x] Day still reads as daylight, with no moon
- [x] The viaduct is made by `npm run art`, and mist keeps it from filling the background
- [x] The frame rate on this computer is no lower than on Ashford's Road

## Comments

**2026-12-27** — Done. Checked in a windowless Chrome at 1280 x 720 and at 812 x 375, by Day, at dusk and at Night, from the start of the Road to its end. Not yet seen on a real phone (ticket 11).

- Look: pale green mist that never quite clears, mostly dead trees in the wood, mirrored hills, a larger moon low over the arches. The viaduct stays in view for the whole Road; the castle leaves Ashford's before the end.
- Ashford: the background is drawn exactly as before at six places of its Road, and its light is the same at every moment compared. Its pictures were not rendered again, only packed again into the same file.
- Frame time on this computer (Apple M4, 2560 x 1440, median of 14 rounds): 3.1 ms against 3.0 ms on Ashford's Road, by Day and at Night. Hollowmere is about 2% heavier, far below the 16.7 ms of a 60 fps frame, so the frame rate is the same.
- Extra download: about 118 kB (atlas +51 kB, relief +66 kB). The atlas is 3180 pixels tall instead of 2952.
- ⚠️ Found on the way, fixed on 2026-12-27: the sky of a Day was chosen from `j.seed`, which moves on whenever the rules use chance, so a Lurker that died by Day could change the sky at once, in both Villages. It is now chosen from `j.startSeed`, which is set when the Journey starts and never changes.
