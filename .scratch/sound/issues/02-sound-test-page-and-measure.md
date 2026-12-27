# 02 — Sound test page and measured sounds

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/sound/spec.md`

## What to build

The two tools that stand in for the ears the agent does not have.

**The sound test page.** A development page, opened with an option after `#` like the existing ones. Every sound the game has is there with a button, short ones to play once and continuous ones to switch on and off. Controls set what a sound depends on: Load, Fire in the Torch, side, distance, Village, Day or Night. The author uses it to judge a sound in seconds without playing up to it.

**The measuring command.** One command makes every sound without playing it, in a windowless Chrome, and measures it. It is separate from `npm test` because it needs Chrome; it uses the DevTools protocol as the graphical checks already do, with no package to install, and runs in the background. It says that a sound works, not that it sounds good.

Both must pick up new sounds on their own: a sound added by a later ticket appears on the page and in the measures without touching either.

## Done when

- [x] The page shows a button for every sound of ticket 01, and the controls change what is heard
- [x] The page works with mouse and touch, on a PC and on a phone
- [x] The command prints one line per sound and fails if any check fails
- [x] For each sound it checks: not silent, not distorted; a short sound ends within its expected time; a continuous one holds its level
- [x] It checks that a sound placed on the left is louder in the left channel, and on the right in the right
- [x] A sound added to the game appears on the page and in the command with no change to them
- [x] The command leaves no Chrome running behind it
- [x] `docs/DEVELOPMENT.md` says how to open the page and how to run the command

## Comments

### 2026-12-27 — built, checked by machine, not yet heard

What was done

- The sound test page: `npm run dev`, then `http://localhost:5173/#sound`. It opens in place of the game, which does not start. Every sound in the Score's lists has a button: a short one plays once, a continuous one is switched on and off. Controls: Side, Distance (in screens from the centre: 0.5 is the edge), Load, Fire in the Torch, Village, Day or Night. It also shows what the Score said of what was just played (side, loudness, pitch, level). It is `tools/sound/page.ts`, loaded only in development: the production build has no trace of it.
- The measuring command: `npm run sounds` (`tools/sound/measure.ts`). One line per sound, a last line with the count, exit 1 if any sound does not work or if Chrome cannot be used. It takes about a second.

```
ok    strike       peak 0.42, ends at 0.19 s, left on the left, right on the right
ok    burst        peak 0.42, ends at 0.84 s, left on the left, right on the right
ok    throw        peak 0.47, ends at 0.33 s, left on the left, right on the right
ok    throwLands   peak 0.44, ends at 0.29 s, left on the left, right on the right
ok    wind         peak 0.18, holds its level: 0.022 to 0.044
5 sounds, all of them work
```

- `tools/sound/stage.ts` is what both share: it sets a Journey as asked (Village, Day or Night, Load, Fire in the Torch, the Cart at the chosen side and distance, the Bearer at the centre of the screen) and has the Score read it. To start a short sound it asks the Score which event starts it, trying one event of every kind and variant. Neither the page nor the command knows a rule of the game or a list of sounds; the game's own Instruments make what the Score says.
- `tools/sound/measures.ts` judges a sound from its samples, with no browser code. `tools/sound/render.ts` makes each sound in Chrome on a context that only computes, so nothing is played.
- `docs/DEVELOPMENT.md`: the command in the table, the new folder, and a section *Judging a sound*.

Which controls change something today

- Side and Distance change the four Moves: the Score places them and makes them fainter.
- Load, Fire in the Torch, Village and Day or Night change nothing yet. The wind and the Moves do not depend on them in the Score: the wind's level is always 1. The controls do reach the Journey the Score reads (tested), so they will work as soon as tickets 05 and 06 make the Score read them.

How it was checked

- `npm test` (221 pass; 27 new, built test-first, in `test/sound-measures.test.ts` and `test/sound-stage.test.ts`), `npm run check`, `npm run build`, `npm run sounds`.
- The command was seen to fail, with every sound broken on purpose in the Instruments and then put back: a silent one, one above 1 (peak 4.71), one going on after its time, a wind that dies away, left and right swapped, and one that cannot be made at all. Exit 1 each time, with the reason on the sound's line.
- Two sounds were added to the game for a moment (a short one started only by a Slinger's shot, and a continuous one driven by Load and Night) and then removed. With no change to the page or the command, both had a button and a line, and on the page Load and Night changed what the Score said and what was measured at the output.
- No Chrome left behind, checked with `ps` after a passing run, a failing run, an interruption (SIGINT, SIGTERM), a kill that cannot be caught (SIGKILL), output piped into `head`, a Chrome that stops at once and one that never answers (given up after 60 seconds).
- The page in a windowless, muted Chrome (113 checks, all passed), at 1280 x 800 with a mouse and at 812 x 375 and 568 x 320 with touch emulation: a button for every sound; the game not started under it; no audio context before a press; the first press starts one and is itself heard; each short sound measured at the output; Left louder on the left, Right on the right, fainter with distance, silent two screens away; the wind on, and off again; every control set by mouse, by finger and, on the PC, by keyboard; a finger drags a slider; no button under 44 px and nothing cut off. At 812 x 375 the whole page fits without scrolling; at 568 x 320 it is taller than the screen and a finger scrolls it.
- Found this way and corrected: on the smaller screen the first press changed the line that says whether sound is on, the line wrapped, the buttons moved down under the finger and the press was lost. That line now stays on one line whatever it says.

Left to the ear (ticket 04)

- ⚠️ Nobody has heard the page. The measures say a sound works, not that it sounds good.
- ⚠️ The page was tried on a phone-sized screen with touch emulation, not on a real phone (ticket 11).

Known limits

- ⚠️ Every sound is measured in one setting only: the start of a Journey to Ashford, by Day. A continuous sound that is silent there (Shades with no Shade, wheels at Camp, steps of a Bearer standing still) will fail as silent until `stage.ts` can show the Score a Journey in which it is heard. The page and the command need no change for a new sound; the stage may.
- ⚠️ "Holds its level" means: over 12 seconds, after 2 to come up, the quietest second is at least a quarter of the loudest. A sparse sound (creaking trees, crows) will not pass it: tickets 06 and 08 have to say what holding means for those.
- ⚠️ After a kill that cannot be caught, Chrome stops by itself but its profile folder stays in the temporary folder.
- ⚠️ The command reads the code with a part of Node that is still marked experimental (`stripTypeScriptTypes`); its warning is switched off in the `npm` script. Tried on this Mac only.

Deviations

- 🔀 The command starts no development server and opens no debugging port. It serves the project's TypeScript itself, with the types taken out by Node, and talks to Chrome over a pipe, still in the DevTools protocol. So it runs while `npm run dev` is open, and Chrome stops whenever the command ends.
- 🔀 The spec's "the Cart's fire is louder and deeper at a large Load than at a small one" is not checked: there is no Cart's fire until ticket 05.
- 🔀 Left and right are checked only for sounds the Score gives a side to. The wind has none, so its line says nothing about sides.
- 🔀 `#sound` replaces the game instead of jumping to a moment of it, unlike the other options: the game's keys and its own sound would otherwise run under the page.
- 🔀 `EVERY_EVENT` moved from `test/sound.test.ts` to `tools/sound/stage.ts`, which needs it to find what starts a sound; the tests of ticket 01 now import it.
- 🔀 One thing more than asked: the page shows the Score's own numbers for what was played.
