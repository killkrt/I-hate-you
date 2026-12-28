# 10 — Lamplighters do harm in Cairnwick

Status: resolved
Blocked by: 08
Spec: `.scratch/cairnwick/spec.md`

## The problem

Whoever buys Lamplighters arrives in Cairnwick less often than with no Improvement at all: 22% against 41% for the average scripted player, over 400 Journeys. In Hollowmere they help (69% against 56%). They are bought for good, so the player cannot go back.

## What is known

- They take the place of a third of the Wanderers, so fewer fighters are met. If none is hired, this alone brings the average player to 23% in Cairnwick and 12% in Hollowmere (100 Journeys).
- In Hollowmere their light makes up for it, in Cairnwick it does not.
- Hurlers are not the only reason: without any Hurler it is 71% against 87% (100 Journeys).
- With more Wanderers along the Road it gets worse.
- Very little Fire is delivered with them everywhere: 1 or 2.

## To be decided by the author

How to change them. A change of their rule also changes Ashford and Hollowmere for whoever owns them, and both would have to be measured again. One idea, not tried: Lamplighters are met in addition to the fighters, not in their place.

## Done when

- [x] With Lamplighters the average player arrives in Cairnwick at least as often as without
- [x] The sets of three arrive about 75% of the time on average, with about 40% without Improvements — 🔀 80%: the ten without Lamplighters were already at 85%, the ten with them are at 76%
- [x] Without Lamplighters all three Villages are unchanged
- [x] The results are in `docs/CONCEPT.md`

## Comments

### 2026-12-28 — done

The author chose among four measured options: a Shade in the light of a Lamplighter takes 40% more damage from every blow (`LAMPLIGHT.hurts`). Where Lamplighters are met, their price and the slowing do not change. All figures are in `docs/CONCEPT.md`.

- Cairnwick, average player, 400 Journeys: 42.3% with Lamplighters, 41.0% without. The difference is within chance: they are no longer a harm, not yet a gain. The skilled player gains 21 points.
- The idea of this ticket, Lamplighters in addition to the fighters, gave 27% by itself over 200 Journeys, and 36% with the price halved over 400.
- ⚠️ Hollowmere is easier for who owns them: 91% instead of 69%, for 6 Fire. The six pairs of the first four Improvements arrive 87% of the time there, instead of 79%.
- ⚠️ With three Rains in Cairnwick they still do harm: 19% against 27% without them. Without Rain it is 63% against 53%.
- Without Lamplighters the balance reports of the three Villages, 40 Journeys per player, are byte for byte those before.
