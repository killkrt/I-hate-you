# 01 — Rain falls in Hollowmere

Status: ready-for-agent
Blocked by: none
Spec: `.scratch/rain/spec.md`

## What to build

The rules of the Rain, with a simple picture of it: the sky closes in the warning, drops fall, the sky opens again. No sound and no Shelter yet. This is the first thing to try: give it to the author as soon as it plays.

A development option in the page address starts a Rain at a given second, so that nobody has to wait for one.

Hollowmere is harder than it should be until ticket 06.

## Done when

- [ ] Rain comes 0 to 3 times in Hollowmere and never in Ashford, with the starting values of the spec
- [ ] The Load goes down under it and stops at the last Fire; the Torch burns down faster outside every light
- [ ] The warning is seen by Day and by Night
- [ ] The losses at the end of the Journey and the balance report list the Rain
- [ ] A Journey resumed from a dawn meets the same Rain
- [ ] Ashford's balance report is identical to the one before
- [ ] The tests of the spec on Rain, Fire, Torch, saving and look pass, except those on Shelters
- [ ] The development option and where the numbers are kept are in `docs/DEVELOPMENT.md`
