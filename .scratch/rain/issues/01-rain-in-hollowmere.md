# 01 — Rain falls in Hollowmere

Status: resolved
Blocked by: none
Spec: `.scratch/rain/spec.md`

## What to build

The rules of the Rain, with a simple picture of it: the sky closes in the warning, drops fall, the sky opens again. No sound and no Shelter yet. This is the first thing to try: give it to the author as soon as it plays.

A development option in the page address starts a Rain at a given second, so that nobody has to wait for one.

Hollowmere is harder than it should be until ticket 06.

## Done when

- [x] Rain comes 0 to 3 times in Hollowmere and never in Ashford, with the starting values of the spec
- [x] The Load goes down under it and stops at the last Fire; the Torch burns down faster outside every light
- [x] The warning is seen by Day and by Night
- [x] The losses at the end of the Journey and the balance report list the Rain
- [x] A Journey resumed from a dawn meets the same Rain
- [x] Ashford's balance report is identical to the one before
- [x] The tests of the spec on Rain, Fire, Torch, saving and look pass, except those on Shelters
- [x] The development option and where the numbers are kept are in `docs/DEVELOPMENT.md`

## Comments

### 2026-12-28 — built, waiting for the author to try it

- To try it: `npm run dev`, then <http://localhost:5173/#village=hollowmere&rain=30> for a Rain by Day (the warning starts at 10 seconds) or <http://localhost:5173/#village=hollowmere&bot=average&skip=100&rain=125> for one at Night, with a scripted player.
- Ashford's report over 400 Journeys is byte for byte the one before. The Rain has a column only where it falls.
- Hollowmere without Improvements, 400 Journeys: average from 56.3% to 45.3%, skilled from 97.3% to 94.8%. The trial had said about 7 points less for the average player, not 11. The Rain takes about 6 Fire in a Journey from both of them: at most 4.5 from the Load (one Rain and a half on average, 3 Fire each) and the rest from the Torch. For ticket 06.
- For ticket 02: the drops are streaks of one colour over the whole picture, not lit by the flames. At Night the moon is dimmed behind the clouds, not hidden.
- For ticket 03: `dropsOf`, in `src/render/look.ts`, says how thick the drops fall. The Score cannot read it from there without depending on the pictures: move it if both need it.
- Checked in a windowless Chrome at 1280 x 720 and at 812 x 375 with touch. Not tried on a real phone.

### 2026-12-28 — accepted

The author asked to close the ticket, without further remarks.
