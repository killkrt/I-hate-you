# 06 — The land: Day, Night and each Village

Status: ready-for-agent
Blocked by: 04
Spec: `.scratch/sound/spec.md`

## What to build

The plain wind of ticket 01 becomes the sound of a place.

- The wind of Day and the wind of Night are different, and blend through dusk and dawn.
- Dead trees creak now and then, at random moments.
- Every Village has its own sound settings (strength, tone, how often things happen), one entry per Village, as there is one for its skies and mist. The sounds are the same everywhere; only the settings change. Hollowmere must not sound like Ashford.
- Nightfall is heard as the land changing: the wind drops and darkens. Dawn is heard as it opening up again. No notes or chords.

The land is dead: no animal is generated. The crows are ticket 08.

Read the Comments of ticket 04 first.

## Done when

- [ ] Tests on the Score, once per Village: the wind of Day and of Night differ
- [ ] Test: every Village has sound settings, and Hollowmere's differ from Ashford's
- [ ] Nightfall and dawn are heard in a Journey without looking at the screen
- [ ] Creaks never come at regular intervals, and never draw from the Journey's seed
- [ ] A Journey resumed from a saved dawn sounds like the Day it resumes in
- [ ] The sound test page can switch Village and Day or Night
- [ ] The measuring command passes with the new sounds
- [ ] `docs/DEVELOPMENT.md` says where a new Village's sound settings go
