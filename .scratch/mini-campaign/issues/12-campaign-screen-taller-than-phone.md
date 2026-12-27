# 12 — The Campaign screen is taller than a phone once the Companion is bought

Status: needs-triage
Blocked by: none
Spec: `.scratch/mini-campaign/spec.md`

## What is wrong

Found by measuring in a windowless Chrome at phone sizes (ticket 11). Not yet seen on a real phone: whether it bothers is for the user to say while playing.

Once the Companion is bought, the line "Your Companion" pushes the second row of Improvements (Lamplighters, Companion) under the bottom edge. Their names show, their effects are cut. "Erase the Campaign" is below that.

How far the screen has to be scrolled to see its end, in pixels:

| Size of the page | New Campaign | After Ashford | Companion bought |
|---|---|---|---|
| 640 x 312 (small Android, Chrome) | 0 | 50 | 106 |
| 667 x 331 (iPhone SE, Safari) | 0 | 31 | 87 |
| 750 x 342 (iPhone 14, Safari) | 0 | 21 | 77 |
| 844 x 390 (iPhone 14, from the home screen) | 0 | 0 | 33 |
| 932 x 430 (large phone) | 0 | 42 | 104 |

- Before the Companion is bought, only "Erase the Campaign" is out of sight, which does no harm.
- The largest phone is among the worst: above 420 pixels of height the screen uses the sizes meant for a computer.
- Everything else measured well: scrolling with a finger works and a tap after it presses the right button; nothing is cut sideways or overlaps; every button is at least 48 pixels tall; text is 15 to 19 pixels.

## Done when

- [ ] The user has looked at it on a real phone and said whether it needs fixing
- [ ] If it does: with every Improvement owned, the three Villages, the Companion and all four Improvements are in sight together at 667 x 331 and at 932 x 430
