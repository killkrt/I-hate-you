# 08 — Crows by Day

Status: ready-for-agent
Blocked by: 06
Spec: `.scratch/sound/spec.md`

## What to build

A few distant crows by Day, which fall silent at nightfall: the silence announces the danger.

This is the game's only audio file, and the first exception to `docs/adr/0003-sound-is-generated-by-code.md`. The recording is CC0, short and mono, in a format every target browser decodes, with its licence and source written beside it, as the fonts have theirs.

The agent finds two or three candidates that can be downloaded without an account, puts them on the sound test page and uses the one it judges best from their measures. The author's ear makes the final choice in ticket 11.

Crows are rare, come from changing sides and distances, and vary a little each time. How often they come is a Village setting. If the file fails to load, the game plays without crows and says nothing.

## Done when

- [ ] Crows are heard by Day in a Journey, rarely and never at regular intervals
- [ ] Tests on the Score, once per Village: crows are possible by Day and never at Night; none starts after nightfall
- [ ] The file's licence (CC0) and source are written beside it
- [ ] The candidates are on the sound test page, each marked with its source
- [ ] With the file missing, the game starts and plays without crows and without a message
- [ ] The download grows by little: the file's size is written under Comments
- [ ] The measuring command passes
