# Mini-campaign: two Villages and the first Improvements

Status: ready-for-agent
Branch: `milestone-mini-campaign`

Terms in capitals are defined in `docs/GLOSSARY.md`; the design is in `docs/CONCEPT.md`.

## Problem

The game is a single Journey. Delivered Fire is shown at the end and then forgotten, so bringing more of it home changes nothing, and closing the page loses everything.

## Solution

The first two Villages of the Campaign, joined by a screen where Delivered Fire buys Improvements. Progress survives closing the game.

## What the player can do

1. Relight Ashford, which opens Hollowmere.
2. See Cairnwick after Hollowmere, closed and marked as not reachable yet.
3. Spend Delivered Fire on four Improvements, able to afford about two after Ashford.
4. Choose a Companion before each Journey, once that Improvement is bought.
5. Replay a relit Village and gain only the difference when the result is better.
6. Retry a Village after the Fire goes out, losing nothing permanent.
7. Close the game during a Journey and resume from its last dawn.
8. Erase the Campaign and start again, after confirming.

## Rules

### Villages

| | Ashford | Hollowmere | Cairnwick |
|---|---|---|---|
| State | Open from the start | Opens when Ashford is relit | Shown, always closed |
| Road | Unchanged | About the same duration, three Nights; long climbs, deep Hollows, little High ground | None |
| Shades | Prowler, Thief, Lurker; one Brute on the third Night only | All four; Brutes come regularly | None |
| Backdrop | Unchanged, with the castle | Same pieces with other hills, skies and mist; a broken viaduct replaces the castle | None |

- Ashford starts with 19 Fire (was 30; 20 until ticket 09), and a dying Shade leaves an Ember with probability 0.1 (was 0.2).
- Starting Load, Ember drops, Nights and Shades therefore belong to the Village and are no longer global numbers. Hollowmere's values come from tuning.
- Ashford's Brute comes from a random side, about 40 seconds into the Night.

### Improvements

| Improvement | Effect |
|---|---|
| Sturdier barricades | Barricades have twice the hit points |
| Larger Torch | The Torch holds 11 Fire instead of 8 |
| Lamplighters | Lamplighters appear among the Wanderers of every Road |
| Companion | One Follower of any available kind starts with the Caravan, at no cost; Lamplighter included if bought |

- Improvements are permanent, cannot be sold back and also count when replaying a Village.
- They are fixed when a Journey starts.
- Fire to spend = the best result of each Village, added up, minus the prices of the Improvements owned. Compute it; do not store it as a separate amount.

### Lamplighter

- It does not fight. At Night it stands at the barricade position on its side, whether or not a barricade is built.
- Shades inside its light move more slowly, Thieves running away included. Two lights on the same side do not add up.
- The Torch does not burn down inside its light. The Torch does not refill there: that still happens only near the Cart.
- Its light is lit at Night only. The Cart's own light does not slow Shades.
- Like any Follower it can be struck, and it is lost for the Journey when it dies.

### Between Journeys

- One simple screen shows the three Villages with their best results, the Fire to spend, the Improvements with effect and price, and the Companion choice.
- It must be usable with keyboard, gamepad and touch, and readable on a phone in landscape.
- After Hollowmere is relit, the screen says that the Road to Cairnwick is still dark. Purchases and replays stay open.

### Saving

- Saved in the browser: best results, Improvements owned, last Companion chosen, and the Journey in progress.
- The Journey is saved when it starts and at every dawn, and cleared when it ends.
- Only one Journey can be in progress. Leaving it for the Campaign screen gives it up, after confirming.
- A Journey saved by a version with different rules is dropped; the Campaign is kept.
- If the browser refuses to save, the game still plays and says that progress will not be kept.

## Constraints

- ADR-0001: no second currency. Prices are in Delivered Fire only.
- ADR-0002: no new control during a Journey.
- `src/sim/` stays free of browser code. Saving lives outside it.
- New pictures are limited to the Lamplighter with its animations and the viaduct.

## Balance targets

Scripted players, at least 100 Journeys each.

| Village | Player | Arrives |
|---|---|---|
| Ashford, no Improvements | Average | about 95% |
| Ashford, no Improvements | Never spends | about 50% |
| Hollowmere, no Improvements | Average | about 55% |
| Hollowmere, any two Improvements | Average | about 80% |

- Prices follow what the average player delivers from Ashford (about 16 Fire in the trial), so that about two of the four are affordable.
- No pair of Improvements should be clearly the best one. (Not fully met: with a Slinger as the Companion a pair is stronger. The user chose a higher price over a weaker Companion, ticket 09.)
- Report how often the Lamplighter survives a Night. If it is not worth its price, bring it back to the user: its place at the barricade was their choice.

## Tests

- **Rules:** each Improvement's effect; the Lamplighter's slowing and Torch protection; Ashford's single Brute; the existing check that gathered Fire equals Load + Torch + losses, with every Improvement on.
- **Campaign:** opening Villages, best result only, Fire to spend, purchases refused when too expensive.
- **Saving:** a Journey resumed from a dawn continues exactly like one never interrupted; damaged or outdated saves do not break the game.
- **Balance report:** choose the Village and the Improvements from the command line.
- **By hand:** both Villages on a PC and on a real phone.

## Out of scope

Sites, Weather, sound and music, a playable Cairnwick, other Improvements, a real ending.

## Left to tuning

Hollowmere's exact Road and Nights, all prices, the cost of hiring a Lamplighter, its hit points, the reach of its light and how much it slows Shades.
