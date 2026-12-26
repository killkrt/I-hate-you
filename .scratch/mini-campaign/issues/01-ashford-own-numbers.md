# 01 — Ashford with its own numbers

Status: resolved
Blocked by: none
Spec: `.scratch/mini-campaign/spec.md`

## What to build

Starting Load, Ember drops, Nights and Shades belong to the Village instead of being global. The first Village is named Ashford and gets its new values: 20 starting Fire, Ember drops at 0.1, no regular Brutes, and one Brute on the third Night, from a random side, about 40 seconds in.

The trial behind the numbers in the spec sent the single Brute on every Night from the third on. The rule is the third Night only, so measure again.

## Done when

- [x] The Journey plays with Ashford's values, and its Road is unchanged
- [x] A test checks that exactly one Brute comes on the third Night and none on the others
- [x] `npm run balance` can still change any number from the command line, the Village's own included
- [x] With at least 100 Journeys per player: average arrives about 95%, never spends about 50%
- [x] `docs/DEVELOPMENT.md` says where a Village's numbers live

## Comments

**2026-12-26** — Done. Measured with 400 Journeys per player: average arrives 93.5% and delivers 15.4 Fire, never spends arrives 55.3%. The second is slightly above its target; ticket 09 can correct it if wanted. A Village's numbers are in `src/sim/villages.ts`; on the command line they start with its name, as in `ashford.emberDrop=0.2`.
