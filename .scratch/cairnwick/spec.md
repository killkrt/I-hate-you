# Cairnwick, the third Village

Status: ready-for-agent
Branch: `milestone-cairnwick`

Terms in capitals are defined in `docs/GLOSSARY.md`; the design is in `docs/CONCEPT.md`.

## Problem

The Campaign ends at Hollowmere: Cairnwick is only a name on the screen. Fire also runs out of things to buy: the average player earns about 22 Fire from the first two Villages, and all four Improvements cost 26.

## Solution

A Road over a mountain pass, a new kind of Shade that strikes from the dark, and two Improvements that go on sale when Hollowmere is relit.

## What the player can do

1. Relight Hollowmere, which opens Cairnwick and puts two more Improvements on sale.
2. Choose where Night falls on the pass: a slope, a terrace or the top.
3. See a Hurler draw back its arm, and avoid the stone by moving or by standing behind a barricade.
4. Answer a Hurler with a Throw, or go out into the dark after it.
5. Relight Cairnwick, and replay it like any other Village.

## Rules

### The Road

- A long climb to the pass, then a descent. The top is about 200 high, where Hollowmere's highest point is 60. In a trial shape with a mean slope of 0.15 a Cart with 15 Fire travelled for 299 seconds, against 303 in Hollowmere.
- Two or three terraces break the climb. The top is the only High ground; there are no deep Hollows.
- The two sides of a Camp on a slope differ because of the existing `SHADE_SLOPE`. No new rule.
- About 10 minutes and three Nights, like the other Villages.
- It rains there with the rules and numbers of Hollowmere. Three or four Shelters, on the terraces or on other level ground, never on High ground.

### Hurler

- It comes at Night only and burns away at dawn like every Shade.
- It stops a little beyond the reach of the Slingers at their stations: about 135 from the Cart is the starting value.
- It aims at the first thing between itself and the Cart: a barricade, a Follower or the Bearer. What stands behind a barricade is covered by it. It never aims at someone who is behind it.
- Its arm goes back for a moment, then the stone flies in a slow arc to the place where the target stood. It hits what it was aimed at only if that is still there. It never hurts other Shades.
- A stone that hits the Bearer burns Fire from the Torch and counts as *Blows taken*, with the usual moment of mercy.
- With nothing left to hit it walks to the Cart and steals like a Prowler. If something comes between them again, it stops and hurls.
- Two Throws put it down; one is enough with Stronger Throw.
- In Cairnwick one comes alone on the first Night. From the second Night on Hurlers are part of the waves. Ashford and Hollowmere never have one.

### Throw

- What it targets, in this order: a Thief running with loot, a Hurler within range, the nearest Shade ahead.
- While a Hurler is within range a Throw cannot be aimed at a nearer Shade. This was accepted: Strike and Burst are for those.

### Improvements

| Improvement | Effect |
|---|---|
| Better wheels | The Cart slows down less uphill |
| Stronger Throw | A Throw does more damage, at the same cost |

- Offered only once Hollowmere is relit. Before that they are not shown at all.
- Otherwise like the first four: bought for good, fixed when a Journey starts, counted in replays.
- The first four keep their prices.

### Between Journeys

- Cairnwick opens when Hollowmere is relit.
- After Cairnwick is relit the screen says that the Road beyond is still dark. No fourth Village is listed or named.
- Six Improvements must be usable with keyboard, gamepad and touch, down to 568 x 320.

### Saving

- The Campaign of a player who already relit Hollowmere is kept, and finds Cairnwick open.
- A Journey in progress from the version before is dropped, as already happens when the rules change.

## What is seen and heard

- **The land:** bare stone in cold, clear, bluish air; hardly a tree, many stars. On the pass a great beacon, long gone out, among cairns. It must be told from Ashford and Hollowmere at a glance. The sky still closes under the Rain.
- **Shelters:** overhanging rocks, seen from far enough to plan for them.
- **Hurler:** tall and thin, with very long arms. The arm going back must be readable as an outline in the dark, on a phone, with the sound off.
- **Sound:** a sound of its own for the Hurler, for the stone in the air and for its landing; recordings, chosen by the author among lettered alternatives. Cairnwick has its own settings for wind, creaks and crows. The Music does not change.

## Constraints

- ADR-0001: no new quantity. A stone costs Fire or breaks things, nothing else.
- ADR-0002: no new control, and no button to dodge.
- ADR-0003: recordings for everything but the wind.
- Fire leaves a Journey only through `src/sim/fire.ts`; `src/sim/` stays free of browser code.
- New pictures: the Hurler with its animations, its stone, the beacon, the cairns, the overhanging rock, and what the shop shows for the two Improvements.

## Balance targets

Scripted players, 400 Journeys each. They must first learn to throw at Hurlers and to move away from stones; the average one does it late or not always.

| Village | Player | Arrives |
|---|---|---|
| Ashford and Hollowmere, without the new Improvements | All | Exactly as before |
| Cairnwick, no Improvements | Average | about 40% |
| Cairnwick, three Improvements | Average | about 75%, on average over the sets of three |

- Improvements are never required: report how often the skilled player arrives without any.
- Prices of the two new ones: with about 22 Fire the average player can afford three Improvements before the first Journey to Cairnwick.
- Neither of the two should be clearly the best buy. Report also what they do in Ashford and Hollowmere, where they count in replays.
- Better wheels move where Night falls: arriving there sooner is not always better. If they turn out to be worth nothing, bring it back to the author.

## Tests

- **Hurler:** stops at its distance; aims at the first thing in the way; a barricade covers the Bearer; a stone misses who has moved and hits who has not; walks in when nothing is left.
- **Throw:** the order of its targets.
- **Improvements:** the effect of both; not offered and not sold before Hollowmere is relit.
- **Campaign:** Cairnwick opens after Hollowmere; the chain ends without a closed Village.
- **Road:** Shelters never on High ground; the existing checks on every Village.
- **Fire:** gathered Fire still equals Load + Torch + losses, with Hurlers and every Improvement on.
- **Saving:** a Journey resumed from a dawn in Cairnwick ends like one never interrupted; an old Campaign is kept.
- **By hand:** on a PC and on a real phone, with the sound off too.

## Out of scope

New kinds of Followers, Sites, wind and fog as Weather, a fourth Village, an ending, changes to the Music.

## Left to tuning

The exact Road and where its terraces and Shelters stand, the starting Fire, the waves, every number of the Hurler and its stone, the strength and price of the two Improvements.
