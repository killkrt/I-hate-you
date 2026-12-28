# 04 — The look of the Hurler

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/cairnwick/spec.md`

## What to build

The final pictures of the Hurler and of its stone, in place of the stand-in: tall, thin, very long arms. It walks, draws back its arm, hurls, steals and dies like the other Shades.

## Done when

- [x] They are made by `npm run art`, and the other pictures do not change
- [x] Its outline cannot be taken for a Prowler or a Brute, even when it stands still
- [x] The arm going back is seen in the dark at the size of a phone, with the sound off
- [x] The stone can be followed in the air, and where it lands is clear
- [x] The size added to the download is written under Comments

## Comments

### 2026-12-28 — built, waiting for the author to look at it

- To see it: `npm run dev`, then <http://localhost:5173/#village=ashford&hurler=1>. A Hurler is in its place about 10 seconds after nightfall.
- Added to the download: 427 kB of pictures (`atlas.webp` +162 kB, `relief.webp` +265 kB), about 10% more, and 7 kB of `atlas.json` before compression. 39 pictures of the Hurler and one of the stone.
- The other pictures are the same: before this ticket the renders kept in the cache packed into exactly the committed files, and none of them was made again. Six of them rendered anew from the changed `people.py` came out identical.
- In the dark a black arm could not be seen, so the Hurler gets paler while its arm goes back, and sinks into the dark again after the throw. The arm is all the way back 0.65 seconds into the 0.9 of its windup.
- The stone is pale, spins and leaves a trail; the mark on the ground is stronger than the one of the stand-in, and the stone breaks into pieces where it lands.
- Looked at in still pictures of 812 x 375 and 568 x 320, and in Journeys of the scripted players, not on a real phone: that is ticket 09.
- Also fixed: Shades coming from the right moved their legs backwards.
- For tickets 05 and 06: the picture that holds all the others is now 3688 tall, and should stay below 4096.
