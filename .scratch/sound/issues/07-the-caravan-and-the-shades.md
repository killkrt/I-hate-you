# 07 — The Caravan and the Shades

Status: ready-for-agent
Blocked by: 04
Spec: `.scratch/sound/spec.md`

## What to build

Everyone on the Road is heard. Nobody has a voice.

**The Caravan** — bodies and tools only:

- The Bearer's steps while walking, and the Bearer being struck.
- The Cart's wheels while it travels, faster while Stoked, silent at Camp.
- A Guard's blow and a Slinger's shot, clearly different; a Follower being hit and dying.
- A barricade being hit and breaking.
- Hiring a Wanderer, building a barricade, making and breaking Camp.
- A dull, short sound when a Move or an action is refused, heard from the centre.

When Fire spent comes together with a hire or a barricade built, only the specific sound plays.

**The Shades** — neither human nor animal:

- One continuous sound per kind (Prowler, Thief, Brute, Lurker) and per side, growing with how many there are and how near. Never one voice per Shade. A kind must be recognisable by ear, and many must sound like more than one.
- A Shade hit, dying and burning sound different.
- A Lurker's ambush snaps out of silence: a waiting Lurker makes no sound.

After this ticket, no event is silent only because its sound was not built yet.

Read the Comments of ticket 04 first.

## Done when

- [ ] Every event listed above starts its sound in a Journey
- [ ] Test: the list of silent events holds only those that are silent on purpose, each with its reason
- [ ] Tests on the Score: more Shades of a kind on one side is louder on that side; the other side is unchanged; a kind with no Shade is silent
- [ ] Test: a hidden Lurker gives nothing to hear before it wakes
- [ ] Tests: wheels are silent at Camp and faster while Stoked; steps only while the Bearer walks
- [ ] Test: Fire spent together with a hire or a barricade built starts one sound, not two
- [ ] In the most crowded Night the game stays as smooth as without sound
- [ ] All the new sounds are on the sound test page, and the measuring command passes
