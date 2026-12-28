# 02 — The Road to Cairnwick

Status: resolved
Blocked by: 01
Spec: `.scratch/cairnwick/spec.md`

## What to build

Cairnwick can be reached and relit: its Road over the pass, its Nights with Hurlers, Rain and Shelters, and its place in the Campaign. It borrows the look and the sounds of the other Villages until tickets 05, 06 and 07. Its difficulty is provisional until ticket 08.

No Road has been this high: check that hills, trees and mist still stand where they should when the view climbs to 200.

## Done when

- [x] Cairnwick opens when Hollowmere is relit, and for a Campaign saved before this version too
- [x] After it is relit the screen says that the Road beyond is still dark, and lists no other Village
- [x] A long climb with two or three terraces, one High ground at the top, a descent; about 10 minutes and three Nights
- [x] One Hurler alone on the first Night, more in the waves from the second
- [x] It rains as in Hollowmere, with three or four Shelters on level ground
- [x] Nothing in the background floats, sinks or jumps along the whole Road
- [x] The balance report and the development options accept `cairnwick`
- [x] The tests of the spec on Campaign, Road and saving pass

## Comments

### 2026-12-28 — built

- To try it: `npm run dev`, then <http://localhost:5173/#village=cairnwick>. Add `&skip=90` to start at nightfall.
- The Road: terraces around 600 and 1100, the pass at 1600 (202 high), a ledge around 2050, the Village at 2520. A Shelter on each terrace and on the ledge. A Cart with 20 Fire travels for 302 seconds, against 319 in Hollowmere.
- With 15 Fire on the Cart the second Night falls at 1436, on the slope: it takes about four Stokes to spend it on the pass.
- The Nights are those of Hollowmere without its lone Brutes, with one Shade more per side at the end of the third and 8% of Hurlers from the second on. The first Hurler comes 35 seconds into the first Night.
- First numbers, 100 Journeys per player, no Improvements: the average one arrives in 59%, the skilled one in 81%. For ticket 08: raising the Hurlers to 10% brought the average one to 51%, and one more Shade per side on the third Night, with 8% of them, to 46%.
- The balance reports of Ashford and Hollowmere are identical to those before.
- Found by looking at the whole Road, and corrected: the nearest hills ended in the air on a climb, the ground ended above the bottom of a phone's screen on the descent, and the small map cut off the pass. The first two could be seen a little in Hollowmere too.
- It has the look and the sounds of Ashford, and the arches of Hollowmere as Shelters.
- For ticket 07: `npm run sounds` fails 9 of 72 checks. Six are those that failed before; the three new ones are one thing, the sound of a low Torch in Cairnwick, 0.8 dB under the rest at worst.
