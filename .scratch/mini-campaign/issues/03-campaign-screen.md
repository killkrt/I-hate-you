# 03 — The Campaign: progress, screen and saving

Status: resolved
Blocked by: 02
Spec: `.scratch/mini-campaign/spec.md`

## What to build

A simple screen between Journeys shows Ashford, Hollowmere and Cairnwick with their best results and lets the player choose where to go. Hollowmere opens when Ashford is relit; Cairnwick is always closed. Best results are saved in the browser. The Campaign can be erased after confirming.

The rules of the Campaign stay free of browser code, like the rest of the simulation; saving lives outside it.

## Done when

- [x] Arriving at Ashford opens Hollowmere, and this survives closing the page
- [x] Only a better result replaces the previous one
- [x] The Fire to spend is shown, computed from the best results
- [x] After a lost Journey the player can retry, and nothing saved has changed
- [x] Leaving a Journey for this screen asks for confirmation and gives the Journey up
- [x] After Hollowmere is relit, the screen says that the Road to Cairnwick is still dark
- [x] Missing, damaged or refused saves never stop the game; if saving is refused, the player is told
- [x] The screen works with keyboard, gamepad and touch, and is readable at the size of a phone in landscape
- [x] Tests cover opening Villages, best results and damaged saves

## Comments

**2026-12-26** — Done. Checked with keyboard, a simulated gamepad and simulated touch in a windowless Chrome, at 812 x 375, 667 x 331 and 568 x 320. Not yet tried on a real phone or with a real gamepad (ticket 11).

- The title now leads to the Campaign screen, and so does every arrival. After a lost Journey the player chooses between trying again and the Campaign.
- A Journey is left from the pause screen. "Start over" there still restarts without asking, as before.
- A Village relit with less than one whole Fire counts as relit, with a best result of 0.
- A Village that is lit stays open even if the save lost the result of the one before.
- The result is saved the moment the Cart arrives. It is first compared with what another tab may have saved.
- If the browser refuses to save, the Campaign screen says so before the first Journey.
- The gamepad could not press any button on the screens before; now it works on all of them.
- In development, `#village=` starts the Journey at once, because the title no longer leads straight to it.
