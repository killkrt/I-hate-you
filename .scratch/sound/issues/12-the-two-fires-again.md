# 12 — The two fires, again

Status: resolved
Blocked by: 05
Spec: `.scratch/sound/spec.md`

## What to build

The author heard both fires on the sound test page and rejected them:

- The Cart's fire does not sound like a hearth. Its crackles must be heard. It is heard while near, in the safe zone, and from farther away it gets fainter and fainter until it is gone.
- The Torch does not sound like a torch. Its crackles must be heard too, and it must get slower and duller as the flame goes down.

## Done when

- [x] Both fires crackle: they are CC0 recordings now (ADR 0003)
- [x] Test: the Cart's fire is heard in full wherever its light spares the Torch, and beyond it fades and dulls down to nothing
- [x] Test: the Torch gets duller all the way as it burns down
- [x] The measuring command passes, the crowded Nights included
- [x] The author chooses the Torch on the sound test page: E, a steady flame that crackles, 5 dB quieter
- [x] The author chooses the Cart's fire among three versions there: A, close up

## Comments

### 2026-12-27

- In the game now: A for both. Hearth: A close up, B dense crackles, C a campfire. Torch: A a flapping rag, B clear crackles, C gusts.
- The Cart's fire is gone 0.9 screens beyond the edge of its light.
- 🔀 The Torch no longer flickers faster in the dark: it would contradict getting slower.
- 🔀 The Torch still gets a little louder when it is about to go out, as asked in ticket 05, so that it is not lost.
- The whole game is half a decibel quieter, to leave room for the crackles without distortion.
- About 800 KB more to download.

### 2026-12-27 — after a second listen

- The author asked for the Cart's fire to be 10 to 12 dB quieter: it is 11 dB quieter.
- The Torch still did not tell how much of it is left, and sounded like a hiss in the background. It is not a continuous noise any more: single flaps with silence between them, about three a second when full and one a second, much lower, when nearly out.
- Three versions on the test page: A flaps (in the game now), B only crackles, dense when full and rare when nearly out, C as A with a puff for every whole Fire gone, each lower than the last, in step with the flames on the screen.
- Once the author has chosen: remove the other versions, and `counts` and `torchDown` if it is not C.
- The gasps of a low Torch are 1 dB louder, to stay above the rest in a crowded Night.

### 2026-12-27 — after a third listen

- The Cart's fire is 16 dB quieter than it was at first, 5 more than after the second listen.
- The author did not like the flaps, and asked for a real torch played over and over, with a filter that takes away more of its high part the less Fire is left. Done so: the filter closes from 10 kHz to 400 Hz, evenly to the ear. It is not played slower any more.
- The flaps, the crackles alone and the puffs are gone. Versions on the test page: A a real torch (in the game now), B a torch swung about, C as A with crackles over it.
- The tapes start with a technician speaking: the stretches used come after.

### 2026-12-27 — after a fourth listen

- Of the three torches the author likes A best, but still finds it bad. Why: the tape is a flame swung through the air, a gust about every 3 seconds, with little in its high part. Only 9 seconds of it were used, and raising its high part also raised the hiss of the tape.
- Three more versions on the test page, 16 seconds each: D as A, longer and untouched, E a steady flame that crackles (another tape, of a fire and not of a torch), F as E with the gusts of A under it. The game still plays A.
- No CC0 recording of a torch that is held still was found on sites that can be searched by a program.

### 2026-12-27 — the Torch is chosen

- The author chose E, 5 dB quieter. It is in the game, and the other versions are gone, with `#torch=` that played them in a Journey.

### 2026-12-27 — the Cart's fire is chosen

- The author kept A, already in the game. No sound is left to choose, so the page no longer compares versions.
