# 03 — Better wheels and Stronger Throw

Status: resolved
Blocked by: 01
Spec: `.scratch/cairnwick/spec.md`

## What to build

The two new Improvements, on sale once Hollowmere is relit, each with its picture in the shop. Prices are provisional; ticket 08 settles them.

## Done when

- [x] Before Hollowmere is relit they are neither shown nor sold
- [x] With Better wheels the Cart slows down less uphill, and nothing changes on level ground or downhill
- [x] With Stronger Throw one Throw puts a Hurler down, at the same cost, and the flame thrown looks stronger
- [x] Six Improvements can be read and bought with keyboard, gamepad and touch, down to 568 x 320
- [x] The balance report accepts both
- [x] The tests of the spec on Improvements pass

## Comments

### 2026-12-28 — built

- To try them without buying them: `npm run dev`, then <http://localhost:5173/#village=cairnwick&improvements=wheels,throw>. Add `&hurler=1` for a Hurler on every Night.
- First numbers, provisional: with Better wheels a climb takes 60% of the speed it usually takes; a Stronger Throw does 40 damage instead of 25, just enough for a Hurler. Both cost 6 Fire.
- Six Improvements are in one row on a PC and on phones at least 740 wide, in two rows of three below that. At 568 x 320 the shop has to be scrolled, as it already had to with four.
- Found and corrected: after a purchase on a screen that had been scrolled, the screen went back to the top and what was bought was out of sight.
- When everything on sale is owned the screen says "Every Improvement on sale is yours", so that it is still true when two more appear.
- Buying at 568 x 320 was tried in a windowless Chrome with real key presses, simulated touch and a simulated gamepad, not on a real phone.
- The balance reports without them are identical to those before, in all three Villages.
- For ticket 08, arrivals over 60 Journeys per player (give or take 6 points or more):

| Village | Player | Neither | Better wheels | Stronger Throw |
|---|---|---|---|---|
| Ashford | Average | 93% | 100% | 92% |
| Hollowmere | Average | 48% | 88% | 52% |
| Cairnwick | Average | 55% | 53% | 80% |
| Cairnwick | Skilled | 73% | 83% | 95% |

- Better wheels look very strong in Hollowmere and worth nothing to the average player in Cairnwick, the Road they are meant for. The spec asks to bring that back to the author if 400 Journeys confirm it.
