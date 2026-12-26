# 04 — Buy sturdier barricades and a larger Torch

Status: ready-for-agent
Blocked by: 03
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The Campaign screen offers Improvements with their effect and price, starting with two: barricades with twice the hit points, and a Torch that holds 11 Fire instead of 8. A purchase is permanent and counts in every later Journey, replays included. Improvements are fixed when a Journey starts.

Prices are provisional here; ticket 09 settles them. Show Improvements that are not built yet nowhere.

## Done when

- [ ] Buying lowers the Fire to spend, computed as best results minus prices owned and never stored separately
- [ ] A purchase that costs too much, or is already owned, is refused
- [ ] Both effects work in a Journey, and the larger Torch can be seen on the Bearer or its gauge
- [ ] The balance report accepts a list of Improvements
- [ ] The check that gathered Fire equals Load + Torch + losses passes with both on
