# 01 — Music in a Journey

Status: resolved
Blocked by: the sound milestone being closed
Spec: `.scratch/music/spec.md`

## What to build

D1 plays during a Journey and follows the time of day, the Shades, the Torch and the Load. The Defence counts as full for now. This is the first thing to try: give it to the author as soon as it plays, on a PC and on a phone, before the rest of the ticket.

## Done when

- [x] The Score says how the Music is now, and the Music is made from that alone
- [x] Only atmosphere by Day, a sparse beat from dusk, drums and bass that fill with the Shades, relief at dawn
- [x] It is muffled as the Torch goes out, wholly while the Bearer is fallen
- [x] The chords follow the Load
- [x] It stops on pause, on hiding the page and with the Music off
- [x] Preparing it does not freeze the title screen or the first press
- [x] On a real phone the frame rate is the same with and without it
- [x] The tests of the Score in the spec pass, except those of the Defence and of the Music's own switch

## Comments

### 2026-12-27 — ready to be heard, on a PC and on a phone

- The Score says it in `Heard.music` (`Mood`); `src/sound/music.ts` makes it; `src/sound/matter.ts` computes the blows, the cloud, the static and the room, in a worker (`matter-worker.ts`).
- The numbers of the prototype hold in real Journeys: with the scripted players the threat at its usual in the first, second and third Night is about 0.3, 0.5 and 0.7, and its most is 0.97.
- Checked in a windowless Chrome with the processor slowed four times: 60 frames a second with and without the Music. The slowest frame after the first press was 217 ms with it and 183 without, so nearly all of that was there before. Paused, the Music is gone within about 2 seconds, and comes back on resuming.
- Weight: about 7% of one core of the author's Mac beyond the other sounds, half of it the room. If a phone struggles, a shorter room is the first thing to try.
- ⚠️ `npm run sounds` fails 4 of its 52 checks: in the most crowded Night everything together peaks at 0.94 to 0.96, over the limit of 0.92 (0.86 and 0.91 without the Music). It is bent a little, not cut, and thefts and the gasps of the Torch still stand out. Turning the Music down by 40% is not enough: it has to give way, which is ticket 05.
- 🔀 The breath before a new bar ended after the beat in the prototype; now it ends on it.
- 🔀 The Music is about 1 dB quieter than on the page of the prototype.
- When a Journey ends the Music only fades, until ticket 04.
- For ticket 02: the blows that sound broken, come late or go missing were left in the prototype: `ruin` in `kit.ts`, and `crumble` in `blow` in `pulse.ts`.

### 2026-12-27 — accepted

The author tried it on a real phone: all fine.
