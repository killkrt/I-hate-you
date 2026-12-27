# 04 — First listen: is generated sound good enough?

Status: resolved
Blocked by: 01, 02
Spec: `.scratch/sound/spec.md`

## What to build

Nothing. The author listens to the wind and the Bearer's Moves, on the sound test page and in a Journey, and decides whether sound made by code can stand beside the realistic look. This is the main risk of `docs/adr/0003-sound-is-generated-by-code.md`, and it is cheaper to find out after five sounds than after forty. Every ticket that adds sounds waits for this one.

Listen with headphones on a PC and on a phone's own speaker.

## Done when

- [x] The wind and the four sounds of the Moves were heard on a PC with headphones and on a real phone
- [x] The author says one of: go on as decided; go on, with the changes written below; stop and reopen ADR 0003
- [x] What sounded false, and in which way, is written under Comments, so that the next tickets start from it

## Comments

### 2026-12-27 — first remark of the author, and a second version of the Moves

- The author, on the Bearer's Moves: rather ugly, and with no body.
- Measured, the first versions had almost nothing between 200 and 500 Hz, and a Strike was over in about a tenth of a second: a hiss with a faint low tone under it.
- The four Moves were made again in `src/sound/instruments.ts`, in layers: the blow, its low body, flames that swell and sink unevenly, a few sparks. The layers are pressed together so as to be heard as one sound. A Strike has about 20 dB more between 200 and 500 Hz; all four last longer (Burst 1.5 s).
- Many sounds at once are now held back near the loudest level instead of being cut off.
- ⚠️ The second version is still to be heard by the author. This ticket stays open; the wind was not remarked on.
- For ticket 07: a Strike sounds the same whether or not it hits a Shade. The sound of a Shade being hit (`shadeHit`) will add to the weight of a blow.

### 2026-12-27 — the Moves become recordings

- The author heard the second version made by code: still ugly. Their decision: use recordings for the Moves. ADR 0003 lists the exception.
- Fifteen alternatives, cut from CC0 tapes of real fire, were heard beside the version made by code. The author chose: Strike, a burning torch swung quickly; Burst, a blast of a flame thrower; Throw, a fire bottle flying by, made faster; Throw landing, a small muffled explosion.
- They replace the sounds made by code in `src/sound/instruments.ts`; the takes are in `src/sound/recordings/` (about 410 KB), with sources and licence in `CC0.txt`.
- For the next tickets: blows, bodies and wood (07) are likely to have the same problem. The same collections on the Internet Archive have more of them.
- ⚠️ Still open: the wind, the Moves heard during a Journey, and a real phone.

### 2026-12-27 — closed by the author

- Heard on a PC and on a real phone, wind and recorded Moves: it works.
- Verdict: go on, with one change. Continuous sounds (wind, the two fires) are made by code; short ones (blows, wood, bodies, steps) are CC0 recordings from the start, without trying them in code first. ADR 0003 says so now.
- For the tickets that add short sounds: the agent finds and cuts alternatives, the author chooses by ear, sources and licence go in `src/sound/recordings/CC0.txt`.
