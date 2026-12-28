# 07 — The sounds of Cairnwick

Status: resolved
Blocked by: 01, 02
Spec: `.scratch/cairnwick/spec.md`

## What to build

The sounds of the Hurler: its own, the stone in the air, the stone that lands on wood, on a person and on the ground. The settings of the place: wind, creaks and crows. The author chooses the recordings by ear among lettered alternatives on the sound test page.

## Done when

- [x] The Hurler is told from the other Shades by ear, and from the side it is on
- [x] The warning of a stone is heard, but the game can be played without it
- [x] Fire being stolen and the Torch going out stay audible over it
- [x] Cairnwick sounds different from the other two, by Day and at Night
- [x] Sources and licences are recorded with the others
- [x] The author has chosen every recording

## Comments

### 2026-12-28 — done

- Chosen by the author on the sound test page, among three or four alternatives each: the Hurler is a giant tree groaning; the stone in the air is an arrow going by, slowed down; on wood a thump on something hollow; on a person a dry thump; on the ground a blow into earth. The alternatives are gone from the page.
- The stone is heard as it leaves the hand, from the side of the Hurler, 1.3 seconds before it lands. What it lands on is heard in place of the usual blow on a barricade or a Follower. A Bearer who loses Fire is heard being struck as well.
- Cairnwick, accepted by the author: a thin, high wind by Day and a gusty one at Night, a creak about every 40 seconds, a crow about every 26 by Day.
- 🔀 Crows are more frequent than creaks there, the opposite of the other two Villages: there is hardly a tree.
- Size added to the download: 665 KB, of which about 270 for the Hurler.
- To keep the theft and the Torch audible, everything together is 0.35 dB quieter, and the Bearer's Moves and the Shades give way a little more to those two. This holds in every Village.
- `npm run sounds`: 78 checks, all pass, with stones flying and landing all through the most crowded Night of Cairnwick. The 9 that failed before this ticket pass too. At worst the theft is 7.1 dB over the rest there, the gasps of the Torch 0.8 dB.
- `npm run sounds` now measures its parts side by side and gives up after two minutes, not one: on a busy computer it did not finish in time.
- The rules only report more (`stoneFlies`, and what a stone lands on): nothing of how a Journey goes has changed.
- No separate review was run, as for the other single tickets.
- ⚠️ Not heard by the author yet: these sounds during a whole Journey, and on a real phone. That is ticket 09.
