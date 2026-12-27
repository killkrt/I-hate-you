# 06 — The land: Day, Night and each Village

Status: resolved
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

- [x] Tests on the Score, once per Village: the wind of Day and of Night differ
- [x] Test: every Village has sound settings, and Hollowmere's differ from Ashford's
- [x] Nightfall and dawn are heard in a Journey without looking at the screen
- [x] Creaks never come at regular intervals, and never draw from the Journey's seed
- [x] A Journey resumed from a saved dawn sounds like the Day it resumes in
- [x] The sound test page can switch Village and Day or Night
- [x] The measuring command passes with the new sounds
- [x] `docs/DEVELOPMENT.md` says where a new Village's sound settings go

## Comments

### 2026-12-27 — done

- Each Village's settings are in `src/sound/places.ts`: the wind of Day and of Night, and how often, how loud and how low a tree creaks. Ashford has a gusty wind; Hollowmere's is lower and steadier, and its trees creak about twice as often.
- Nightfall: the wind darkens through dusk, drops to almost nothing in the four seconds after Night falls, then comes back as the wind of Night. Dawn: it swells, then settles.
- The creaks are recordings, since they are short (ADR 0003). The author chose by ear among four alternatives: a very large door, slowed down a little. Three takes, about 325 KB. Sources are in `src/sound/recordings/CC0.txt`.
- The author heard the winds of both Villages, by Day and at Night, and nightfall and dawn, on their own: they are fine.
- The measuring command now also makes a sound as it is in each Village, by Day and at Night, when it changes there.
- For ticket 08: a sound that no event starts goes in `BY_CHANCE`, in the Score, with its settings in `byChance` for each Village. Crows still need their own rule for Day only. Bird tapes in the same CC0 collections, not listened to yet: `GOLD_TAPE_21_Birds`, `Red_Library_Animals_Birds`, `SSE_Library_BIRDS`.
- Changed after the author played: the creaks were hardly heard, two in three minutes, and could be taken for the Cart. They now come only from the sides, never from the middle nor from far beyond the edge, are much louder, and a little more frequent. The author heard them again in the game: they are heard well.
- ⚠️ Not heard by the author yet: the land during a whole Journey, together with the fires, and on a real phone.
