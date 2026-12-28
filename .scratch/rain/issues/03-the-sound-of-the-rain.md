# 03 — The sound of the Rain

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/rain/spec.md`

## What to build

The Rain is heard while it falls, and the wind rises in the warning. The agent finds three or four CC0 recordings that can be downloaded without an account, puts them on the sound test page as lettered alternatives and uses the one it judges best from their measures. The author chooses by ear.

Freesound and OpenGameArt forbid automated downloads; the film libraries on the Internet Archive have worked before.

## Done when

- [ ] The Rain comes in and goes out little by little, and is not heard in Ashford
- [ ] The wind rises through the warning, and settles again after the Rain
- [ ] It is part of the ambience: `npm run sounds` passes, with the theft and the gasps of the Torch louder than everything else in the most crowded Night, played under the Rain too
- [ ] The alternatives are on the sound test page, each marked with its source
- [ ] Source and licence are in `src/sound/recordings/CC0.txt`; the size added to the download is written under Comments
- [ ] With the file missing, the game plays without it and without a message
- [ ] The tests of the spec on the Score pass
- [ ] The author has chosen
