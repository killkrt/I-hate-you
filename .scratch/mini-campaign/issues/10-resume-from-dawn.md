# 10 — Resume a Journey from its last dawn

Status: resolved
Blocked by: 03
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The Journey is saved when it starts and at every dawn, and the save is cleared when it ends or is given up. Opening the game with a saved Journey offers to continue it. A Journey saved by a version with different rules is dropped, while the Campaign is kept.

## Done when

- [x] Closing the page at Night and coming back resumes from that Day's dawn
- [x] A test shows that a resumed Journey continues exactly like one never interrupted, given the same input
- [x] After arriving or losing there is nothing to resume
- [x] A damaged or outdated Journey is dropped without touching the Campaign
- [x] Improvements and the Companion are those the Journey started with

## Comments

**2026-12-27** — The save must keep both `startSeed` (it chooses the skies) and `seed` (the state of the random generator). If only `seed` is kept, a resumed Journey can change its skies.

**2026-12-27** — Done. Checked in a windowless Chrome at 1280 x 720 and 667 x 331; not yet on a real phone (ticket 11).

- With a Journey in progress, the first screen offers "Continue" or "The Campaign". The second gives the Journey up, after confirming.
- A saved Journey is dropped if a single character of it, any number of the rules or the fields of a Journey have changed. When only the code of the rules changes, `RULES_VERSION` in `src/save.ts` must be raised by hand.
- If the browser refuses to save only the Journey, a message says so during play, and the dawn before stays saved.
- ⚠️ All tabs share one saved Journey. Giving it up in one tab while playing it in another removes the save until the next dawn there.
