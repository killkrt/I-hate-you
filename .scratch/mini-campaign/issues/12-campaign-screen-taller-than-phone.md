# 12 — The Campaign screen is taller than a phone once the Companion is bought

Status: resolved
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

- [x] The user has said whether it needs fixing — asked for the fix on 2026-12-27; how it looks on a real phone is still for ticket 11
- [x] If it does: with every Improvement owned, the three Villages, the Companion and all four Improvements are in sight together at 667 x 331 and at 932 x 430

## Comments

**2026-12-27** — Done, in `src/ui/style.css` only. Measured in a windowless Chrome; not yet seen on a real phone (ticket 11).

- With every Improvement owned, the Villages, the Companion and all four Improvements are in sight together at all five sizes of the table. The tightest is 640 x 312, with 3 pixels to spare.
- "Erase the Campaign" is still reached by scrolling on the four smaller sizes (12 to 67 pixels); at 932 x 430 nothing scrolls.
- The smaller sizes of the screens now begin under 540 pixels of height instead of 420, so a large phone and a low window on a computer get them too. The Villages' buttons and the space between rows grow with the height, up to what a computer shows.
- Lowest buttons: the Companion's 44 pixels, an Improvement 47. Text sizes are unchanged, apart from a smaller title.
- The title, pause, confirmation and end screens still fit without scrolling, and the HUD of a Journey is unchanged.
