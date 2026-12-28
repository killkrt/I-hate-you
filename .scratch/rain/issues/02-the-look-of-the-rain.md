# 02 — The look of the Rain

Status: resolved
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

### 2026-12-28 — no drops in the warning

- The author: with drops already falling in the warning, a player thinks that the Rain takes Fire from the first one. Now none falls before it does.
- The warning is instead a front of Rain that crosses the horizon from the right, and lightning every 5 seconds after the sign (15, 10 and 5 seconds before, then as the Rain begins). The author had offered them as alternatives: both are there, to be judged together. `farOf` and `boltOf`, in `src/render/look.ts`; each can be taken away without the other.
- For ticket 03: thunder could follow `boltOf`. The spec does not ask for it.
- Checked again: of the 20 pictures without Rain 19 are pixel for pixel the same; in one of Ashford a single pixel differs, by 1 in 255, because the graphics card rounds differently now that the shader is longer.
- Time of a frame at the size of a phone, on this computer: 1.25 ms by Day without Rain, 1.37 in the warning, 1.41 under the Rain; at Night 1.34, 1.45 and 1.51.

### 2026-12-28 — what the Rain does to the Torch is seen

- The author asked whether the Rain spares the Torch in the light. It does, as the spec says, and the rule stays; but nothing showed it. Now the Torch steams and trembles where the Rain burns it down, and a dome of warm air stands over it where a light spares it.
- For ticket 04: under a Shelter no drops fall, so neither the steam nor the dome belongs there.

### 2026-12-28 — accepted

The author asked to close the ticket, after trying it on this computer. A real phone is left to ticket 07.
