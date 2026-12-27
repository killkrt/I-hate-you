# 09 — Screen sounds

Status: resolved
Blocked by: 03
Spec: `.scratch/sound/spec.md`

## What to build

Screens stop feeling switched off. On the title, Campaign, pause and ending screens the wind goes on quietly underneath, and a few quiet sounds answer the player: moving between buttons, pressing one, going back, buying an Improvement, and a purchase refused for lack of Fire.

All of them come from the centre. They are heard with keyboard, gamepad and touch alike, and obey the on or off setting.

## Done when

- [x] Moving, pressing, going back, buying and a refused purchase each have a sound, on every screen
- [x] The wind is heard under every screen, more quietly than in a Journey
- [x] Pausing a Journey silences its sounds and leaves only the wind and the screen sounds
- [x] With sound off, screens are silent
- [x] The sounds are the same with keyboard, gamepad and touch
- [x] The new sounds are on the sound test page, and the measuring command passes

## Comments

### 2026-12-27 — done

- Five CC0 recordings, all quiet and from the centre: two sticks (moving), something put down on a table (pressing), a strap of leather (going back), a match (buying), a dull knock (not enough Fire). About 160 KB more to download.
- The sound test page has a second version of each, B, to compare. The versions in the game were picked from their measures.
- The wind under the screens is that of the Journey behind them, at half its strength, and never so faint that it is lost, even when pausing in the hush of nightfall.
- 🔀 An Improvement that costs too much could not be reached or pressed before. Now it can, with keyboard, gamepad and touch, or its refusal could not be heard. It looks the same as before.
- Opening the pause has no sound, nor has moving past the last button. A Village that is still closed cannot be pressed, as before.
- Tab moves between buttons too, and sounds like the arrows.
- The very first press on the title may not be heard: browsers allow sound only from there on.
- Checked in a windowless Chrome with keyboard, a simulated gamepad and a simulated touch: title, Campaign, pause and ending; with sound off nothing is heard.
- 🔀 No separate review was run, as for the other single tickets.
- ⚠️ Not tried on a real gamepad or phone yet: ticket 11.

### 2026-12-27 — chosen by the author

- On the sound test page the author chose B for moving (a cup set down), going back (a sand bag) and not enough Fire (a flat knock), and kept A for pressing and buying. B is in the game now; the versions not chosen are gone from the page.
