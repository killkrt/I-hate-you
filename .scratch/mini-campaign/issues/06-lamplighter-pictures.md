# 06 — Pictures of the Lamplighter

Status: resolved
Blocked by: none
Spec: `.scratch/mini-campaign/spec.md`

## What to build

Model the Lamplighter in the look of `docs/art_reference.png` and of the existing people: a person who carries a light and no weapon. It needs standing, walking, being struck where the other Followers have it, and a separate glow so that the light can be lit and put out.

## Done when

- [x] The pictures are made by `npm run art` and are part of the atlas
- [x] It cannot be mistaken for the Bearer, the Guard or the Slinger at the size of the game, on a phone too
- [x] The light reads clearly both lit and out
- [x] The extra download size is reported

## Comments

**2026-12-27** — Done. Checked in a windowless Chrome in the real scene, by Day and at Night, at 1280 x 720 and at 812 x 375 with the half-size pictures of small screens. The Lamplighter was put there only in a throwaway copy of the game: it enters the game with ticket 07. Not yet seen on a real phone (ticket 11).

- Look: wide felt hat, long pale coat, and a big lantern on a crook held out in front. No hood, shield or spear.
- Pictures: `lamplighter0` (standing) and `lamplighterWalk` (32 frames), each with its `Glow`. The point `flame` is the middle of the lantern.
- There are no pictures of being struck, because the other Followers have none: the scene flashes the current picture. The same flash works on the Lamplighter.
- Extra download: about 303 kB (atlas +166 kB, relief +135 kB, index +1.5 kB compressed), 8% more than the pictures weighed before. The atlas is 2952 pixels tall instead of 2740, so it also takes 8% more graphics memory.
- For ticket 07: add the Lamplighter to `PEOPLE` in `scene.ts`; `FIGHT` there expects weapon pictures for every kind of Follower, and the Lamplighter has none. The lit look that was checked is the glow, drawn with `shine` at 1.2, together with a light at the point `flame`: `fires.light(p.x, p.y, 90, 1.2, 0.75, 0.32)`. Its reach still has to match the effect.
