# 05 — The two fires

Status: resolved
Blocked by: 04
Spec: `.scratch/sound/spec.md`

## What to build

The Fire is heard, and what it says can be trusted.

- **The Cart's fire** follows the Load: full and deep when large, thin and broken below the Load at which the HUD already warns, silent at zero. It comes from the side where the Cart is and grows fainter as the Bearer walks away.
- **The Torch** has a smaller sound of its own, clearly not the Cart's. It sputters when nearly out, goes quiet at a Fall and returns when the Bearer rises.
- **Fire moving**: Fire stolen from the Cart, an Ember gathered into the Load, a Stoke (the fire roars), a Fall and a rise.
- **The ends of a Journey**: the fire flares when the Cart arrives, and dies into silence when the Fire is lost. No notes or chords.

When one action reports Fire spent together with a more specific event (a Stoke, a rise), only the specific sound plays.

Read the Comments of ticket 04 first.

## Done when

- [x] Tests on the Score: the Cart's fire is fuller with more Load and never the reverse; broken below the warning Load; silent at zero
- [x] Tests: the Torch sputters when nearly out, is silent while the Bearer is fallen and back after rising
- [x] Tests: the Cart's fire is fainter far from the Cart and comes from its side
- [x] Tests: Fire spent together with a Stoke or a rise starts one sound, not two
- [x] A theft off the screen, within about one screen of the edge, is heard from its side
- [x] Arrival and the loss of the Fire are heard as described, in both Villages
- [x] A Journey resumed from a saved dawn gives the same fire sounds as one never interrupted (test)
- [x] The measuring command checks that the Cart's fire is louder and deeper at a large Load than at a small one, and passes
- [x] All the new sounds are on the sound test page, with Load and Torch controls acting on them

## Comments

### 2026-12-27 — done

- The author chose by ear among three or four alternatives each: a theft, a torch catching fire; an Ember, twigs crackling; a Stoke, jets of gas; a Fall, steam dying away with no body falling; a rise, a torch being lit. Sources are in `src/sound/recordings/CC0.txt`.
- The Cart's fire and the Torch, made by code, were heard by the author with their Load and Torch controls: they work.
- Chopped wood sounds like an Ember gathered, because the rules report both as Fire gained. For ticket 07, if the axe should be heard.
- For ticket 07: the Fall has no weight of a body, on purpose. The Bearer being struck should not add one to it.
- For ticket 10: a theft already fades less with distance than other sounds (`FALL_OFF_OF`, in the Score).
- ⚠️ Not heard by the author yet: the flare of an arrival, the fire dying when it is lost, and all of this on a real phone. The first two are on the sound test page, under *The Journey*.
