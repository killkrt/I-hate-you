# 01 — First sounds: wind and the Bearer's Moves

Status: ready-for-agent
Blocked by: None (can start immediately)
Spec: `.scratch/sound/spec.md`

## What to build

The whole path from the rules to the speakers, with as few sounds as possible. During a Journey the player hears a plain wind and the Bearer's Moves: Strike, Burst, Throw and a Throw landing. Each Move comes from the side of the screen where it happens and is fainter when far, down to silence about one screen beyond the edge.

This ticket sets the split of the spec: a Score that decides what should be heard, with no browser code, and Instruments that make it with Web Audio, with no rule of the game and no external library. One continuous sound and a few short ones are enough to prove both. Sound starts with the player's first press, as browsers require.

Events that have no sound yet are on the Score's list of silent ones; later tickets shorten that list.

## Done when

- [ ] In a Journey, the wind and the four sounds of the Moves are heard, three of them clearly different (Strike, Burst, Throw)
- [ ] Tests on the Score, without a browser: left is left, right is right, centre is the middle; nearer is louder; about one screen beyond the edge is silent
- [ ] A test checks that every kind of event either starts a sound or is on the list of silent ones
- [ ] A test checks that a Journey stepped with the Score reading it at every step ends exactly like one stepped without
- [ ] Variations in sound use a random source of their own, never the Journey's seed
- [ ] Sound starts on the first press on the title screen and on the screen that offers to resume a Journey
- [ ] Nothing is heard and nothing breaks where the browser gives no sound
- [ ] `docs/DEVELOPMENT.md` lists the new area and its rule: it reads the Journey, never changes it
