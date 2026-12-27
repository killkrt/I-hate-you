# 03 — Sound on or off

Status: resolved
Blocked by: 01
Spec: `.scratch/sound/spec.md`

## What to build

The player's one control over sound: a button on the title screen and on the pause screen that turns it on or off. It is on by default and remembered. The setting is kept in the browser apart from the Campaign and the Journey, so erasing the Campaign does not turn the sound back on.

The button is steered like every other button on a screen, with keyboard, gamepad and touch (ADR-0002: no new control during a Journey).

Pausing or hiding the page stops the sounds of the Journey; resuming brings them back. A phone's silent switch silences the game and nothing works around it.

## Done when

- [x] The button is on the title and pause screens and says whether sound is on or off
- [x] It can be reached and pressed with keyboard, gamepad and touch
- [x] With sound off, the Score gives nothing to hear (test)
- [x] The setting survives closing the page and erasing the Campaign (test, with the fake browser storage of the save tests)
- [x] If the browser refuses to keep it, the game plays on with sound on
- [x] Pausing and hiding the page silence the Journey; resuming restores it
- [x] On a phone in landscape the two screens still fit

## Comments

### 2026-12-27 — done

- The button is the last one on the title screen, on the screen that offers to resume a Journey (it takes the title's place) and on pause. It says `Sound: on` or `Sound: off`, and pressing it changes only its words.
- The setting is `on` in the Score, kept by `SoundSave` in `src/save.ts`. If the browser refuses to keep it, it holds until the page is closed, and sound is on the next time.
- Found on the way: a short sound already started went on to its end on pause or with the page hidden, up to about 3 seconds for a creaking tree. It is now cut (`cut`, in the Instruments).
- For ticket 09: the Score with sound off gives nothing at all, so the sounds of the screens are silenced too if they go through it.
- Checked in a windowless Chrome: keyboard, a simulated gamepad and a simulated touch; the three screens fit at 812x375, 667x375 and 568x320.
- ⚠️ Not tried yet: a real gamepad, a real phone, and its silent switch (nothing in the game works around it). Ticket 11 is the listen on a real phone.
