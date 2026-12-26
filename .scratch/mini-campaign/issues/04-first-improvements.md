# 04 — Buy sturdier barricades and a larger Torch

Status: resolved
Blocked by: 03
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The Campaign screen offers Improvements with their effect and price, starting with two: barricades with twice the hit points, and a Torch that holds 11 Fire instead of 8. A purchase is permanent and counts in every later Journey, replays included. Improvements are fixed when a Journey starts.

Prices are provisional here; ticket 09 settles them. Show Improvements that are not built yet nowhere.

## Done when

- [x] Buying lowers the Fire to spend, computed as best results minus prices owned and never stored separately
- [x] A purchase that costs too much, or is already owned, is refused
- [x] Both effects work in a Journey, and the larger Torch can be seen on the Bearer or its gauge
- [x] The balance report accepts a list of Improvements
- [x] The check that gathered Fire equals Load + Torch + losses passes with both on

## Comments

**2026-12-26** — Done. Checked in a windowless Chrome with keyboard and simulated touch, at 1280 x 720 and at 812 x 375, 667 x 331 and 568 x 320. Not yet tried on a real phone or with a real gamepad (ticket 11).

- Both cost 8 Fire for now, so that both are affordable with the 16 Fire the average player delivers from Ashford.
- The larger Torch is full when the Journey starts, like the ordinary one: that is 3 Fire more to begin with. Ticket 09 should weigh this in its price.
- With the larger Torch the Bearer's flame burns higher and wider, and the gauge has 11 flames.
- Pressing an Improvement that is owned does nothing, and one that is too expensive cannot be pressed; the rules refuse both as well. After a purchase the choice stays on it, so a second press cannot start a Journey by mistake.
- A Journey counts what another tab has bought in the meantime.
- If a price goes up after something was bought, the Fire to spend stops at 0 and never shows a debt.
- On phones the Campaign screen is more compact, and every screen that is still too tall can now be scrolled with a finger. Two more Improvements will need this at 568 x 320.
