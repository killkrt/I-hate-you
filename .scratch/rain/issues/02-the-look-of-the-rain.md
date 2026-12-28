# 02 — The look of the Rain

Status: ready-for-human
Blocked by: 01
Spec: `.scratch/rain/spec.md`

## What to build

The Rain as it should look: drops that catch the light of the flames, a wet Road, a Cart's fire that hisses and smokes. No new picture is modelled: all of it is drawn while the game runs.

## Done when

- [x] A single still picture tells a rainy moment from a dry one, by Day and at Night
- [x] The warning is noticed at the size of a phone, with the sound off
- [x] A rainy Day still reads as daylight; the Shades can be told apart as well as without Rain
- [x] The frame time with and without Rain is measured on this computer and written under Comments; the frame rate does not drop
- [x] Ashford is drawn exactly as before

## Comments

### 2026-12-28 — built, waiting for the author to look at it

- To see it: `npm run dev`, then <http://localhost:5173/#village=hollowmere&rain=30> by Day (the warning starts at 10 seconds) or <http://localhost:5173/#village=hollowmere&bot=average&skip=100&rain=125> at Night, with a scripted player.
- Drops and the splashes where they land take their colour from the flames around them; the Road darkens, its pools mirror sky and fires, and it dries in 45 seconds after the Rain; the Cart's fire steams, smokes more and wavers.
- 20 still pictures without Rain, 12 of them of Ashford, at 1280 x 720 and at the size of a phone, are pixel for pixel the ones before this ticket.
- Time of a frame on this computer (Apple M4, windowless Chrome, middle value of 16 runs of 40 frames). A frame at 60 fps has 16.7 ms.

| | Without Rain | With Rain | Of which processor |
|---|---|---|---|
| Day, 1280 x 720 | 1.01 ms | 1.07 ms | 0.05 to 0.19 ms |
| Night, 1280 x 720 | 1.12 ms | 1.19 ms | 0.14 to 0.46 ms |
| Day, 1624 x 750 (size of a phone) | 1.28 ms | 1.39 ms | 0.11 to 0.43 ms |
| Night, 1624 x 750 (size of a phone) | 1.39 ms | 1.48 ms | 0.14 to 0.52 ms |

- The warning and the Shades were judged on still pictures, not in play, and nothing was tried on a real phone: that is ticket 07.
- For ticket 04: the drops, the splashes, the steam and the wet Road know nothing of Shelters yet.

### 2026-12-28 — a stronger warning, after the author had not noticed it

- The sky closes in 7 seconds instead of 20 and gets darker, more of the first drops fall, and gusts bend drops, flames and smoke.
- The author asked for a sign too: a cloud with drops in the middle of the screen, for the first 3 seconds of the warning. The spec said there would be no message: it has been changed.
- Checked again: the 20 pictures without Rain are still pixel for pixel the same, and at the size of a phone the Rain adds about 0.1 ms to a frame.
- Then the author saw that the sign came together with the first drops: now they fall only once it has gone, 3 seconds into the warning.
- For ticket 03: `windOf`, in `src/render/look.ts`, says how hard the wind blows.
