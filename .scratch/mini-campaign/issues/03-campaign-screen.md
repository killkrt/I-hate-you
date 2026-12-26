# 03 — The Campaign: progress, screen and saving

Status: ready-for-agent
Blocked by: 02
Spec: `.scratch/mini-campaign/spec.md`

## What to build

A simple screen between Journeys shows Ashford, Hollowmere and Cairnwick with their best results and lets the player choose where to go. Hollowmere opens when Ashford is relit; Cairnwick is always closed. Best results are saved in the browser. The Campaign can be erased after confirming.

The rules of the Campaign stay free of browser code, like the rest of the simulation; saving lives outside it.

## Done when

- [ ] Arriving at Ashford opens Hollowmere, and this survives closing the page
- [ ] Only a better result replaces the previous one
- [ ] The Fire to spend is shown, computed from the best results
- [ ] After a lost Journey the player can retry, and nothing saved has changed
- [ ] Leaving a Journey for this screen asks for confirmation and gives the Journey up
- [ ] After Hollowmere is relit, the screen says that the Road to Cairnwick is still dark
- [ ] Missing, damaged or refused saves never stop the game; if saving is refused, the player is told
- [ ] The screen works with keyboard, gamepad and touch, and is readable at the size of a phone in landscape
- [ ] Tests cover opening Villages, best results and damaged saves
