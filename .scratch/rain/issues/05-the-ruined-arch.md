# 05 — The ruined arch

Status: resolved
Blocked by: 04
Spec: `.scratch/rain/spec.md`

## What to build

The arch that takes the place of the stand-in: a piece of the viaduct on the horizon, standing across the Road, in the same stone. The Cart, the Bearer and the Shades pass through it, between its far side and its near one.

## Done when

- [x] It is made by `npm run art`, and the other pictures do not change
- [x] It is recognised as a Shelter, and as part of the viaduct, before the Cart gets there, by Day and at Night
- [x] It never hides the Bearer, a Shade or a flame enough to make a fight unclear
- [x] It is lit by the flames that pass under it
- [x] Where it is seen to end is where the Rain begins to be felt
- [x] The size added to the download and the frame time are written under Comments

## Comments

### 2026-12-28 — built, waiting for the author to look at it

- To try it: `npm run dev`, then <http://localhost:5173/#village=hollowmere&rain=230>, as for ticket 04. `rain=70` brings the Rain before the first arch.
- One bay of the viaduct, in the same material: the far side is whole, the near one has a pier with the start of its arch, and a stump. Every other arch along the Road is mirrored.
- It is three pictures, not one: a far side, a near pier and a stump, so that the Caravan can be drawn between them.
- The near pier hid the Bearer completely. Its lower part now becomes see-through, in a quarter of a second, when the Bearer, a Shade, a Follower or a Wanderer is behind it. The Cart alone does not open it.
- The ground used to turn from wet to dry a few steps outside the Shelter, along a sharp line. It now dries at the edge of the arch, little by little.
- The arch ends 33 to 34 from its middle, the Shelter at 32. A test fails if one changes without the other.
- The other pictures: their renders were not touched, and size and points are the same. The atlas is compressed again as a whole, so their pixels are not identical: the average error against the renders goes from 2.90 to 2.98 in 255 for colour and from 12.82 to 12.84 for relief. Packing without the arch gives the old files byte for byte.
- Download: 81 kB more (atlas 32, relief 49, its index 0.2). The atlas is 4096 x 3240 pixels, 60 rows more.
- Frame time in the Rain, with the arch and without, median and 90th percentile in ms, on the graphics card of the Mac: 5.7 and 7.6 against 6.6 and 7.5 at 1280 x 720; 4.5 and 8.4 against 4.6 and 10.5 at 2560 x 1440; 7.0 and 9.0 against 7.2 and 8.8 at the size of a phone. No difference beyond the noise. Not measured on a real phone.
- Seen in still pictures in a windowless Chrome: the four arches by Day, by Night, in the Rain, in a fight and at the size of a phone. Not seen in motion.
- Open: whether it is recognised in time as a Shelter and as part of the viaduct is for the author to say. In the pictures it is, by Night as a dark outline.

### 2026-12-28 — accepted

The author asked to close the ticket. The arch and the pier that becomes see-through stay as they are. How it looks in motion and how smoothly it runs on a real phone are left to ticket 07.
