# 05 — Set out with a Companion

Status: resolved
Blocked by: 04
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The third Improvement. Once bought, the Campaign screen lets the player choose one Follower of any available kind before each Journey, at no cost. The last choice is remembered. In the Journey the Companion is an ordinary Follower: it can die, and it stays in the Village on arrival.

## Done when

- [x] Without the Improvement every Journey starts alone
- [x] With it, the chosen kind is with the Caravan from the first moment, and no Fire is spent
- [x] The choice offers every kind available to the player, without a fixed list of its own
- [x] The last choice survives closing the page
- [x] The balance report can start with a chosen Companion

## Comments

**2026-12-27** — Done. Checked in a windowless Chrome with keyboard at 1280 x 720, and with simulated touch at 812 x 375 and 568 x 320. Not yet tried on a real phone or with a real gamepad (ticket 11).

- It costs 8 Fire for now, like the other two.
- Until the player chooses, the Companion is a Guard. Once the Improvement is bought there is no way to set out alone.
- For ticket 09: the Slinger is worth far more than the Guard. With 100 Journeys per player, the average player arrives in Hollowmere 63% of the time alone, 61% with a Guard and 85% with a Slinger; from Ashford it delivers 16.6, 19.8 and 27.2 Fire. The Slinger alone already passes the target set for two Improvements (about 80%).
- For ticket 07: `FOLLOWER_KINDS` holds every kind there is. The Lamplighter has to be left out, both among the Wanderers and in the choice of the Companion, until its Improvement is bought.
- If another tab has chosen a different Companion in the meantime, the last choice counts, as already happens with purchases.
