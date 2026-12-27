# 09 — Settle the balance and the prices

Status: resolved
Blocked by: 05, 07
Spec: `.scratch/mini-campaign/spec.md`

## What to build

Tune Hollowmere, the Lamplighter and all four prices together, with at least 100 Journeys per scripted player. The scripted players must use what they are given.

The user chose the Lamplighter's place at the barricade. If it dies too often to be worth its price, report it to them with numbers; do not move it.

## Done when

- [x] Ashford without Improvements: average about 95%, never spends about 50%
- [x] Hollowmere: average about 55% without Improvements, about 80% with two
- [ ] All six pairs of Improvements are measured, and none is clearly the best — 🔀 measured, but those with a Slinger as the Companion are stronger; accepted by the user, see the comments
- [x] What the average player delivers from Ashford pays for about two of the four
- [x] The Lamplighter's survival per Night is reported to the user
- [x] The results are in `docs/CONCEPT.md`

## Comments

**2026-12-27** — Done, with 400 Journeys per player. Results are in `docs/CONCEPT.md`, under *Improvements and prices*.

- The average scripted player had a fault: reacting every 0.3 seconds, it walked back and forth in front of barricades and Wanderers and often never acted. Without the fault, Ashford went from 93% to 99% (never spends from 55% to 81%) and Hollowmere from 55% to 82%. The user chose to correct it and tune both Villages again.
- Ashford: 19 starting Fire (was 20), waves up to 6 on the second Night (was 5) and 11 on the third (was 8). Average arrives 96% and delivers 15, never spends 53%.
- Hollowmere: waves up to 8 on the third Night (was 6), Brutes 0.08 of them (was 0.07). Average arrives 56%.
- Lamplighter: Shades in its light move at 0.4 of their speed (was 0.35). Reach, hit points and the cost of hiring are unchanged. The scripted players now hire two at most, one for each side.
- Prices: barricades 6, Torch 4, Lamplighters 6, Companion 10.
- The six pairs arrive between 77% and 95% with the best Companion, 82% on average over every kind of Companion. The weakest is Torch + Companion with a Guard, 67%.
- 🔀 "None is clearly the best" is not fully met: every pair with a Slinger as the Companion arrives at least 90% of the time, and a Slinger alone 92%. The user chose a higher price over a weaker Companion, on figures taken before both Villages were tuned again (85% alone, pairs 87-93%).
- The Lamplighter survives the Night 99% / 98% / 89% of the time in Hollowmere, so its place at the barricade stays. ⚠️ Its weak point is another: little Fire is delivered with it (2 on average with Lamplighters alone).
- To check by hand in ticket 11: both Villages are harder than before for a person too.
