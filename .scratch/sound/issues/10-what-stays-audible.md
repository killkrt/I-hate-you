# 10 — What stays audible in a crowded Night

Status: ready-for-agent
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

- [ ] Tests on the Score: a theft keeps its loudness in a crowded Night while ambience is turned down
- [ ] Tests: each rank is turned down by the ranks above it and by no rank below
- [ ] Tests: beyond the limit, the sounds dropped are the least important and farthest
- [ ] Test: every sound has a rank
- [ ] In the most crowded Night of each Village a theft and the Torch's sputter are clearly heard, and the total never distorts (measured in a windowless Chrome with a scripted player)
- [ ] Ambience returns smoothly when the fight ends
