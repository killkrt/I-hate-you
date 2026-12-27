# 02 — The Defence is heard

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/music/spec.md`

## What to build

The drums fall apart as Followers and barricades give way, and recover when the player hires, builds or repairs.

## Done when

- [x] The Defence is a share of the most there was since nightfall, as in the spec
- [ ] Losing a Follower or a barricade is heard, and the drums do not recover by themselves
- [x] With no Follower and no barricade the drums are solid; with all of them lost they are at their worst
- [x] The tests of the Defence in the spec pass

## Comments

### 2026-12-27 — ready to be heard

- The Score says it as `crumble` in `Mood`, and remembers the most there was since nightfall, with the Music off too. The Music drops blows, plays them late, broken, lower or twice, with the numbers of the prototype (`FALLEN`).
- To hear it: the sound test page now has a button for the Music and a slider for the Defence (at Night only).
- Rendered for 17 seconds in a battle, the blows that stand out go from 59 with the Defence whole to 39 at half and 29 with all of it lost. The peak stays at 0.28 to 0.30.
- `npm run sounds` now fails 2 of its 52 checks, both the known peak in the crowded Night (0.94 over 0.92): ticket 05.
- Breaking camp at Night leaves the barricades behind, so the drums fall apart then too, as the spec says to the letter. To be judged by the author.
- Still open: that losing a Follower or a barricade is heard, by the author's ear.
