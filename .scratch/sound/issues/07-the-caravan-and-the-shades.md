# 07 — The Caravan and the Shades

Status: resolved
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

- [x] Every event listed above starts its sound in a Journey
- [x] Test: the list of silent events holds only those that are silent on purpose, each with its reason
- [x] Tests on the Score: more Shades of a kind on one side is louder on that side; the other side is unchanged; a kind with no Shade is silent
- [x] Test: a hidden Lurker gives nothing to hear before it wakes
- [x] Tests: wheels are silent at Camp and faster while Stoked; steps only while the Bearer walks
- [x] Test: Fire spent together with a hire or a barricade built starts one sound, not two
- [x] In the most crowded Night the game stays as smooth as without sound
- [x] All the new sounds are on the sound test page, and the measuring command passes

## Comments

### 2026-12-27 — done

- The 17 short sounds are recordings. The author chose each by ear among two to four alternatives, over the game's wind. Sources are in `src/sound/recordings/CC0.txt`.
- The wheels made by code were rejected by the author. They are now a recording too, a creaking wooden wagon played over and over, chosen among six. It goes as fast as the Cart does. ADR 0003 says so.
- The four kinds of Shade are made by code. The author heard them on the sound test page and asked for no change.
- What kills is heard only as the death. When many Shades burn at dawn, one is heard on each side.
- Smoothness: 60 frames per second with and without sound, with 36 Shades or more at Night and the processor slowed down four times, in a windowless Chrome on a Mac. Not measured on a phone.
- For ticket 10: a dozen Shades of one kind at the centre of the screen are about three times as loud as one, and each kind adds to the others. Nothing is turned down for them yet.
- Chopped wood still sounds like an Ember gathered: the rules report both as Fire gained.
- The code was checked by its author agent only: no separate review was run.
- ⚠️ Not heard by the author yet: all of this during a whole Journey, with its loudness in the game, and on a real phone. The alternatives were all played equally loud.

### 2026-12-27 — second round, after the author played

- The author found the Shades annoying as they moved, and near even when far. They are now four recordings played over and over, chosen by the author over two versions made by code. They fade much faster with distance and get dull when far: many far Shades are fainter than one that is near.
- The Torch now stands out over the Cart's fire, which was turned down. Below its warning it gets louder and gasps faster and faster (a flame flapping, chosen by the author); it used to get fainter.
- The refill beside the Cart was not heard at all. It has a sound of its own while it lasts, made by code, and a jet of gas when the Torch is full (chosen by the author).
- 🔀 The Prowler's recording was evened out after the author chose it: one stretch was five times as loud as another, and it seemed to come and go.
- ⚠️ Not heard by the author yet: these sounds during a whole Journey, and on a phone.
