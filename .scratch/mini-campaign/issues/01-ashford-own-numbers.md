# 01 — Ashford with its own numbers

Status: ready-for-agent
Blocked by: none
Spec: `.scratch/mini-campaign/spec.md`

## What to build

Starting Load, Ember drops, Nights and Shades belong to the Village instead of being global. The first Village is named Ashford and gets its new values: 20 starting Fire, Ember drops at 0.1, no regular Brutes, and one Brute on the third Night, from a random side, about 40 seconds in.

The trial behind the numbers in the spec sent the single Brute on every Night from the third on. The rule is the third Night only, so measure again.

## Done when

- [ ] The Journey plays with Ashford's values, and its Road is unchanged
- [ ] A test checks that exactly one Brute comes on the third Night and none on the others
- [ ] `npm run balance` can still change any number from the command line, the Village's own included
- [ ] With at least 100 Journeys per player: average arrives about 95%, never spends about 50%
- [ ] `docs/DEVELOPMENT.md` says where a Village's numbers live
