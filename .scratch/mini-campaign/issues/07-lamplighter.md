# 07 — Hire a Lamplighter

Status: resolved
Blocked by: 04, 06
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The fourth Improvement. Once bought, Lamplighters appear among the Wanderers of every Road. A Lamplighter does not fight. At Night it stands at the barricade position on its side, built or not, with its light lit. Inside that light Shades move more slowly, fleeing Thieves included, and the Torch does not burn down. The Torch still refills only near the Cart. Two lights on one side do not add up, and the Cart's light slows nobody.

## Done when

- [x] Without the Improvement no Lamplighter ever appears
- [x] Tests cover the slowing, two lights on one side, the Torch in its light, and the light being out by Day
- [x] Its light is visible in the scene and reaches as far as its effect does
- [x] If the Companion is built, it can be a Lamplighter once this Improvement is bought
- [x] Scripted players hire it, and the balance report shows how often it survives a Night

## Comments

**2026-12-27** — Done. Checked in a windowless Chrome at 1280 x 720, and with simulated touch at 812 x 375 (Campaign screen also at 568 x 320). Not yet tried on a real phone or with a real gamepad (ticket 11).

- Provisional numbers: the Improvement costs 8 Fire, hiring one costs 2, it has 40 hit points, its light reaches 45 on each side and Shades in it move at 0.35 of their speed.
- One Wanderer in three is a Lamplighter. With several on one side, the first stands at the barricade and the others 7 units behind each; when the first dies, the next takes its place.
- A barricade, while it stands, takes the blows for the Lamplighter beside it.
- By Day it walks as far from the Cart as it stands at Night, with its light out.
- The scripted players now also fight the Shades that are in a Lamplighter's light. Without this, the average player arrived in Hollowmere only about 20% of the time.
- The balance report counts how many Lamplighters are alive at dawn. Those of a Night in which the Fire goes out are counted apart.

For ticket 09, with 100 Journeys per player, the average player:

| Village | Lamplighters | Arrives | Delivers | Alive at dawn, Nights 1 / 2 / 3 |
|---|---|---|---|---|
| Ashford | no | 93% | 16.6 | |
| Ashford | yes | 93% | 10.7 | 98% / 100% / 100% |
| Hollowmere | no | 63% | 9.0 | |
| Hollowmere | yes | 67% | 4.0 | 90% / 91% / 96% |

- It survives, but the Improvement is not worth its price yet: arrivals hardly change and much less Fire is delivered. Lamplighters take the place of a third of the Guards and Slingers, so the Bearer fights more and spends more on Moves.
- A stronger light or a lower cost of hiring raises the arrivals (up to 79% in Hollowmere over 200 Journeys, with speed 0.25, reach 60 and cost 2), not the Fire delivered. The share of Lamplighters among the Wanderers has not been tried.
