# 03 — Music on or off

Status: resolved
Blocked by: 01
Spec: `.scratch/music/spec.md`

## What to build

A switch and a volume for the sounds and for the Music, each on its own: see *Control* in the spec, as the author changed it on 2026-12-27.

## Done when

- [x] Music off leaves every other sound as it is, and sounds off leaves the Music as it is
- [x] Two buttons beside the one for pause turn them on and off during a Journey
- [x] The `Sound` screen, from pause and from both title screens, has switches and volumes
- [x] It works with keyboard, gamepad and touch, and fits on a phone
- [x] It is remembered, and erasing the Campaign does not change it

## Comments

### 2026-12-27 — done

- Checked in a windowless Chrome at 1280 x 720 with mouse and keyboard, and at 667 x 375 with touch. The gamepad goes through the same commands as the keyboard and was not tried by itself.
- Pause has Resume first, then Sound, Start over and Leave in a row below it, then the keys.
- 100% is how the author mixed it; a volume can only be lowered, to 10%. Silence is for the switch, and moving a volume turns its channel on.
- Who had turned the sound off before this finds both off: it used to mean silence.
