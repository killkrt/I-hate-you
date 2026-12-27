# 12 — The two fires, again

Status: ready-for-human
Blocked by: 05
Spec: `.scratch/sound/spec.md`

## What to build

The author heard both fires on the sound test page and rejected them:

- The Cart's fire does not sound like a hearth. Its crackles must be heard. It is heard while near, in the safe zone, and from farther away it gets fainter and fainter until it is gone.
- The Torch does not sound like a torch. Its crackles must be heard too, and it must get slower and duller as the flame goes down.

## Done when

- [x] Both fires crackle: they are CC0 recordings now (ADR 0003)
- [x] Test: the Cart's fire is heard in full wherever its light spares the Torch, and beyond it fades and dulls down to nothing
- [x] Test: the Torch gets slower and duller all the way as it burns down
- [x] The measuring command passes, the crowded Nights included
- [ ] The author chooses among three versions of each on the sound test page

## Comments

### 2026-12-27

- In the game now: A for both. Hearth: A close up, B dense crackles, C a campfire. Torch: A a flapping rag, B clear crackles, C gusts.
- The Cart's fire is gone 0.9 screens beyond the edge of its light.
- 🔀 The Torch no longer flickers faster in the dark: it would contradict getting slower.
- 🔀 The Torch still gets a little louder when it is about to go out, as asked in ticket 05, so that it is not lost.
- The whole game is half a decibel quieter, to leave room for the crackles without distortion.
- About 800 KB more to download.
