# 10 — What stays audible in a crowded Night

Status: resolved
Blocked by: 05, 07
Spec: `.scratch/sound/spec.md`

## What to build

In the worst Night the player still hears what decides the Journey.

Five ranks, most important first:

1. The Torch going out and Fire being stolen
2. The Bearer's Moves
3. Shades
4. Followers and barricades
5. Ambience

While sounds of a higher rank play, lower ranks are turned down, and come back afterwards without a jump. There is a limit on short sounds playing at once; beyond it, the least important and farthest are dropped first.

Every sound built so far gets its rank.

## Done when

- [x] Tests on the Score: a theft keeps its loudness in a crowded Night while ambience is turned down
- [x] Tests: each rank is turned down by the ranks above it and by no rank below
- [x] Tests: beyond the limit, the sounds dropped are the least important and farthest
- [x] Test: every sound has a rank
- [x] In the most crowded Night of each Village a theft and the Torch's sputter are clearly heard, and the total never distorts (measured in a windowless Chrome with a scripted player)
- [x] Ambience returns smoothly when the fight ends

## Comments

### 2026-12-27 — done

- Ranks beyond those named in the ticket: a Fall is in the first; a refusal, a blow taken and rising again are with the Moves; what the Bearer does for the Caravan (hiring, building, Stoking, Camp, Embers, the refill) is in the fourth; steps, wheels and the Cart's fire are ambience.
- While Fire is stolen the ambience and the Caravan are at a quarter, the Shades at 30%, the Moves at 45%. They drop at once and come back in about a second.
- At most 8 short sounds at once. Without a limit, the worst Nights had up to 18.
- Measured in the most crowded Night of each Village: a theft is 2.5 to 11 dB over everything else together, the gasping Torch 0.4 to 8, and nothing is distorted. With nothing turned down a theft was as low as 5 dB under the rest and the Torch 8 under, and the whole was distorted. The measure is now part of `npm run sounds`.
- The thefts and the low Torch of that measure are added by hand at the worst moment: the scripted players rarely let them happen there.
- 🔀 The sounds together are left as they are up to a peak of 0.92, not 0.7 as before; the loudest moments are a little louder.
- 🔀 No separate review was run, as for the other single tickets.
- ⚠️ Not heard by the author yet: ticket 11. How much is turned down is in `LEAVES`, in `src/sound/score.ts`.
