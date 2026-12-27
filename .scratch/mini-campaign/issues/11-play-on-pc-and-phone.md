# 11 — Play both Villages on a PC and on a real phone

Status: resolved
Blocked by: 05, 07, 08, 09, 10
Spec: `.scratch/mini-campaign/spec.md`

## What to build

A person plays the whole mini-campaign on both devices. Scripted players cannot tell whether it is fun, readable or comfortable. On the phone, `npm run phone` prints the address to open.

## Done when

- [x] Ashford and Hollowmere are played on both devices, with at least one purchase in between
- [x] The Campaign screen is readable and easy to use on the phone
- [x] The game stays smooth on the phone in the most crowded Night
- [x] Closing the game during a Journey and coming back works on the phone
- [x] Buying an Improvement feels worth it, the Lamplighter included
- [x] Problems found are written as new tickets — ticket 12, found by measuring; none found by playing

## Comments

**2026-12-27** — 🔀 Not done: this ticket is for a person, and no box above is ticked. What a machine can check was checked first, so that the try by hand starts on firm ground.

Checked, on this Mac only:

- `npm run check`, `npm test` (169 tests) and `npm run build` pass.
- In a windowless Chrome set up as a phone with touch, from 640 x 312 to 932 x 430: during a Journey nothing overlaps, leaves the screen or is cut, the longest label of the action button ("Hire Lamplighter") included.
- Closing the page in Hollowmere's second Night and opening it again offers "Continue" and resumes from the dawn of Day 2. Hiding the page pauses the game.
- The most crowded Night is Ashford's third: up to 41 Shades at once (Hollowmere: 33 to 35). There the game holds 60 frames per second even with the processor slowed six times, so the rules and the list of sprites are not the weight. ⚠️ This used the Mac's graphics card: it says nothing about a phone's, which is what the box above asks.
- ⚠️ The Campaign screen does not fit a phone's height once the Companion is bought: ticket 12.
- ⚠️ `npm run phone` refuses to start while `npm run dev` is running in another terminal. Now said in `docs/DEVELOPMENT.md`.

Shortcuts for the try by hand, after the address that `npm run phone` prints. Each starts a new Journey in place of the one in progress:

- `#village=ashford&seed=15&bot=skilled&skip=530` — a scripted player in the most crowded Night; the 41 Shades come about 20 seconds later. Only to watch whether it stays smooth.
- `#village=hollowmere&improvements=lamplighters,companion&companion=lamplighter` — Hollowmere with a Lamplighter from the start, without buying anything. The real purchases still have to be tried from the Campaign screen.

**2026-12-27** — Closed by the user: everything above was tried by hand, on a PC and on a real phone, and no problem was found. Ticket 12 was fixed before the try.
