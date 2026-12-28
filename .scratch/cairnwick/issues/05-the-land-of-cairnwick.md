# 05 — The land of Cairnwick

Status: ready-for-agent
Blocked by: 02
Spec: `.scratch/cairnwick/spec.md`

## What to build

The look of the place: cold, clear, bluish air by Day and a starry Night, bare stone, hardly a tree, cairns along the Road, and the great beacon that has gone out, on the pass.

## Done when

- [x] It is told from Ashford and Hollowmere at a glance, by Day and at Night
- [x] Day is clearly daylight, Night is dark, and the orange of the Fire stands out in both
- [x] The beacon is recognised as a beacon, and as gone out
- [x] The sky closes and opens again under the Rain without jumps
- [x] The tests on the light of Day and Night cover Cairnwick
- [x] The size added to the download and the frame time are written under Comments

## Comments

### 2026-12-28 — built, waiting for the author to look at it

- To see it: `npm run dev`, then <http://localhost:5173/#village=cairnwick&seed=1>. Add `&skip=90` to start at nightfall, or `&rain=30` for a Rain at second 30.
- New pictures: a range of bare peaks, a strip of nearer slopes, the great beacon and three cairns. The beacon has the shape of the one in every Village, as tall as a tower: soot down its stones, burnt logs in the basket, one bar fallen. It is in sight for the whole Road, and in the middle of the view when the Cart gets to the pass.
- The ground is the same picture as elsewhere, in the colours of stone and with stones scattered on it. A ground of its own would not fit in the picture that holds all the others.
- Skies: three clear Days of a deep blue, a Night with few clouds, bright stars and a small moon that passes behind the beacon.
- Added to the download: 252 kB of pictures (`atlas.webp` +92 kB, `relief.webp` +160 kB), about 5% more.
- Frame time on this computer, 2560 x 1440, median of 14 rounds of 40 frames: 3.1 ms by Day and at Night, against 3.3 ms in Ashford and 3.4 ms in Hollowmere.
- Ashford and Hollowmere: everything of the land is drawn in the same places and in the same light as before.
- For ticket 06: the pictures are now packed in the holes between others too, so the picture that holds them is 3812 tall and not 4036. That leaves 284 before the limit of 4096.
- Looked at in still pictures of 1280 x 720 and 812 x 375, by Day, at dusk, at Night and in the Rain, not on a real phone: that is ticket 09.
- 🔀 In Cairnwick a Lurker hides behind a rock and not in a bush: with no other bushes around, every bush would have been a Lurker. Its eyes and its smoke are as elsewhere.
- The Shelters are the arches of Hollowmere until ticket 06.
