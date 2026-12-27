# 01 — First sounds: wind and the Bearer's Moves

Status: resolved
Blocked by: None (can start immediately)
Spec: `.scratch/sound/spec.md`

## What to build

The whole path from the rules to the speakers, with as few sounds as possible. During a Journey the player hears a plain wind and the Bearer's Moves: Strike, Burst, Throw and a Throw landing. Each Move comes from the side of the screen where it happens and is fainter when far, down to silence about one screen beyond the edge.

This ticket sets the split of the spec: a Score that decides what should be heard, with no browser code, and Instruments that make it with Web Audio, with no rule of the game and no external library. One continuous sound and a few short ones are enough to prove both. Sound starts with the player's first press, as browsers require.

Events that have no sound yet are on the Score's list of silent ones; later tickets shorten that list.

## Done when

- [x] In a Journey, the wind and the four sounds of the Moves are heard, three of them clearly different (Strike, Burst, Throw)
- [x] Tests on the Score, without a browser: left is left, right is right, centre is the middle; nearer is louder; about one screen beyond the edge is silent
- [x] A test checks that every kind of event either starts a sound or is on the list of silent ones
- [x] A test checks that a Journey stepped with the Score reading it at every step ends exactly like one stepped without
- [x] Variations in sound use a random source of their own, never the Journey's seed
- [x] Sound starts on the first press on the title screen and on the screen that offers to resume a Journey
- [x] Nothing is heard and nothing breaks where the browser gives no sound
- [x] `docs/DEVELOPMENT.md` lists the new area and its rule: it reads the Journey, never changes it

## Comments

### 2026-12-27 — built, checked by machine, not yet heard

What was done

- `src/sound/score.ts`, the Score: `new Score(chance).read(journey, events, listener)` returns the short sounds to start (`cues`: which sound, side, loudness, pitch) and the level of every continuous sound (`levels`). No browser code. Every sound is named once, in `SHORT_SOUNDS` and `CONTINUOUS_SOUNDS`; events without a sound are in `SILENT_EVENTS` (24 of the 28 kinds, for the next tickets to shorten).
- `src/sound/instruments.ts`, the Instruments: `Instruments` makes a description on any Web Audio context (the speakers, or one that only computes, for the measuring command of ticket 02); `Speakers` is the game's way to the real speakers, silent until the first press. Wind is filtered noise that sways slowly; the four sounds of the Moves are filtered noise sliding in pitch, three of them over a low blow. No file, no library.
- `src/main.ts` reads the Score at every step of a Journey; `Scene.listener` gives the centre and the width of the screen. Nothing about sound is saved, and nothing in `src/sim/` or `src/save.ts` changed.
- `docs/DEVELOPMENT.md`: the new folder in the table, and a section *How a Journey is heard*.

How it was checked

- `npm test` (179 pass; 10 new in `test/sound.test.ts`, built test-first), `npm run check`, `npm run build`.
- The test of the same ending plays a whole Journey to each Village with the skilled scripted player, with and without the Score; it was seen to fail with a Score that touches the seed.
- A windowless Chrome with its sound muted, driven over the DevTools protocol (62 checks, all passed): no audio context before any press; one running after the first press on the title screen (Enter, and a mouse click) and on the screen that offers to resume (Enter, and a finger on a phone-sized screen); wind measured at the output on the Campaign screen and in a Journey; Strikes and a Burst measured louder than the wind alone; the highest peak while playing was 0.45. With no Web Audio at all, with an audio context that cannot be made and with one that fails half way, the Journey is played, nothing is thrown and nothing is heard; without left and right, sound is still made, from the middle (highest peak 0.65).
- Each sound computed on its own, without being played: none silent, none above 1 (the four Moves and the wind all at once peak at 0.81); each short one over within its time; left louder on the left and right on the right.
- Measured, at the centre: Strike 0.19 s, bright and falling; Burst 0.84 s, low and falling (about 870 to 480 Hz); Throw 0.33 s, rising (about 1400 to 2450 Hz); the landing 0.29 s, the brightest. Wind about 12 dB below a Strike.

Left to the ear (ticket 04)

- ⚠️ Nobody has heard any of this. The measures say that the sounds exist, differ and do not distort, not that they sound like wind, fire or a blow. The first box is ticked on those measures only.
- ⚠️ Strike and the landing of a Throw are both short and bright: they may be hard to tell apart. Only Strike, Burst and Throw had to differ.
- Every loudness, the wind's level against the Moves, the curve of distance and how far to one side the edge of the screen is heard (0.8, not one ear only; `EDGE_SIDE` in the Score) are first guesses.

Known gaps, by design of the split

- ⚠️ A gamepad's button may not count as a press for the browser: the game asks for sound then too, but it may only start with the first key, click or touch. To be tried in ticket 11.
- 🔀 A cue has no importance yet: ranks come with ticket 10, when there is more than one. It has a pitch instead, which the spec lists under chance.
- 🔀 One test more than the spec's first seam: `Speakers` in Node, which has no Web Audio, to check that nothing breaks where the browser gives no sound.

### 2026-12-27 — after the review

What changed

- 🔀 Corrected: the wind was heard under every screen, which this ticket does not ask for. Now only a Journey being played out is heard, the seconds of its ending included. On every screen, on pause and while the page is hidden the game plays `silence()`, from the Score; `listen`, in `src/main.ts`, chooses. The audio context still starts with the first press, on a silent screen. Quiet wind under the screens stays with ticket 09, and the switch with ticket 03.
- How far to one side the edge of the screen is heard moved from the Instruments to the Score (`EDGE_SIDE`): a cue's side now goes from -1, one ear only, to 1, and the Instruments place it there as it is.
- Tests: the rules of wind, Moves, side, distance, events and variation run once per Village. The whole-Journey test also checks, on every event the rules really report, that it starts a sound or is in `SILENT_EVENTS` (20 kinds seen on the Road to Ashford, 21 to Hollowmere). `Speakers` is tested on a small fake of Web Audio: nothing before a press; each Move on its side; and silence, with nothing thrown, when the audio context cannot be made, fails while it is set up or fails while it plays; still heard when the browser cannot place sounds left or right.
- Names in the Instruments mean one thing each (`noiseAt`, `faders`, `lastLevel`), the slide of a pitch is written once, `Scene.listener` uses the Score's `Listener`, and the sound tests step a Journey with `hold`, from the test helpers.

How it was checked

- `npm test` (194 pass, 25 of them on sound), `npm run check`, `npm run build`.
- The windowless Chrome again, 73 checks, all passed. New: the Campaign screen and the screen at the end are silent with the audio context running; the pause is silent and the wind is back after it; the wind goes on through the ending seconds; a hidden page goes silent, during play and during an ending. The earlier note's "wind measured on the Campaign screen" no longer holds.
- ⚠️ The hidden page was imitated (the page told it is hidden, and its frames held back): a windowless Chrome has no tab to switch to. To be tried by hand with ticket 11.
- ⚠️ Going silent takes about a second, as the wind fades rather than stops, and a Move already started plays to its end (under a second).

