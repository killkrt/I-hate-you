# 03 — Sound on or off

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/sound/spec.md`

## What to build

The player's one control over sound: a button on the title screen and on the pause screen that turns it on or off. It is on by default and remembered. The setting is kept in the browser apart from the Campaign and the Journey, so erasing the Campaign does not turn the sound back on.

The button is steered like every other button on a screen, with keyboard, gamepad and touch (ADR-0002: no new control during a Journey).

Pausing or hiding the page stops the sounds of the Journey; resuming brings them back. A phone's silent switch silences the game and nothing works around it.

## Done when

- [ ] The button is on the title and pause screens and says whether sound is on or off
- [ ] It can be reached and pressed with keyboard, gamepad and touch
- [ ] With sound off, the Score gives nothing to hear (test)
- [ ] The setting survives closing the page and erasing the Campaign (test, with the fake browser storage of the save tests)
- [ ] If the browser refuses to keep it, the game plays on with sound on
- [ ] Pausing and hiding the page silence the Journey; resuming restores it
- [ ] On a phone in landscape the two screens still fit
