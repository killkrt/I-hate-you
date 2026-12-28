# Rain and Shelters

Status: ready-for-agent
Branch: `milestone-rain`

Terms in capitals are defined in `docs/GLOSSARY.md`; the design is in `docs/CONCEPT.md`, under *The Road*.

## Problem

Once a Road is learned, every Journey along it asks the same questions. Hollowmere differs from Ashford in its shape and its Shades, but nothing there changes a plan halfway.

## Solution

Rain falls in Hollowmere at moments that change on every attempt. It eats away at the Load and at a Torch carried in the dark. A few Shelters, always in the same places, keep it off, at the price of time.

## What the player can do

1. See the Rain coming about 20 seconds ahead, with the sound off too.
2. Answer with what is already there: stay in the light, spend before it falls, Stoke, make Camp.
3. Wait under a Shelter by Day, making Camp there and breaking it afterwards.
4. Choose for a Night between High ground and a Shelter.
5. Read at the end of the Journey how much Fire the Rain took.

## Rules

### Rain

| | Starting value |
|---|---|
| Where | Hollowmere and every Village after it; never in Ashford |
| How often | 0 to 3 times in a Journey, each number as likely as the others |
| How long | 40 seconds |
| Warning | 20 seconds |
| Taken from the Load | 3 Fire over a whole Rain, at a steady pace |
| Torch outside the light | Burns down 3 times as fast |

- It falls by Day and by Night, and can go on through nightfall or dawn.
- Its moments are spread over the usual length of a Journey, about 10 minutes. The first warning never comes in the first seconds, and a Rain has ended before the warning of the next one starts.
- The moments are settled when the Journey starts and kept in it, so resuming from a dawn brings back the same Rain. They have a chance of their own, drawn from the seed the Journey started from: they must not change what lies along the Road.
- The Rain leaves 1 Fire on the Cart, as spending and refilling the Torch do. It never ends a Journey by itself.
- In the light of the Cart or of a Lamplighter the Torch is spared, as now.
- Everything it takes is recorded as a loss of its own, the Rain. For the Torch that is only what burns beyond the usual; the usual part stays with the dark.
- The warning changes no rule: it is only seen and heard.
- Nothing else changes: Shades, Followers, barricades, the cost of the Moves, the speed of the Cart, the reach of the light.

### Shelters

- Hollowmere has three or four, in fixed places, on level ground or in a Hollow, never on High ground. Ashford has none.
- What is under a Shelter is dry. It is judged apart for the Cart and for the Bearer: the Cart loses nothing there, and a Torch outside the light burns down at the usual pace.
- Passing under one is enough to be dry for that moment. To stay, the player makes Camp as anywhere else, and breaks it to leave.
- It does nothing against Shades and gives no reward. By Night the Cart is dry there as by Day.

## What is seen and heard

- **Warning:** the sky closes within a few seconds, the wind rises, bending the flames, and the Rain is seen in the distance: a front that crosses the horizon from the right until it is here. After the sign, lightning strikes every 5 seconds; the last one comes as the Rain begins. No drop falls before that: a drop on the screen means that the Rain takes Fire (decided by the author on 2026-12-28, in place of the first drops). By Night lightning, front and flames must be enough, with the sound off too.
- **Rain:** drops lit by the flames, a wet Road, a Cart's fire that hisses and smokes. A rainy Day is still daylight, with no sun and no moon.
- **Torch under the Rain:** outside every light it steams and trembles, because the Rain is burning it down. In a light that spares it, a dome of warm air stands over it and the drops go out against it (asked by the author on 2026-12-28).
- **Shelter:** a ruined arch of the viaduct standing across the Road, seen from far enough to plan for it. The Cart passes through it, and no drops fall beneath.
- **HUD:** when the warning begins, a cloud with drops is shown for 3 seconds (changed on 2026-12-28: the author had not noticed the warning). No words and no gauge for the Rain. The Load going down is already on the screen. Where the action button offers Camp, it names the Shelter instead of the ground.
- **End of the Journey:** the losses list the Rain.
- **Sound:** the Rain is a CC0 recording, chosen by the author among lettered alternatives; the wind stays made by code. It belongs to the ambience, so a theft and the gasps of the Torch stay audible over it. The Music does not change.

## Constraints

- ADR-0001: no wetness, warmth or any other quantity. The Rain takes Fire and nothing else.
- ADR-0002: no new control.
- ADR-0003: recordings for everything but the wind.
- Fire leaves a Journey only through `src/sim/fire.ts`; `src/sim/` stays free of browser code.
- Graphics and sound read the Journey and never change it.
- One new picture: the arch.
- The frame rate on a phone stays as it is without Rain.

## Balance targets

Scripted players, 400 Journeys each, with Rain and Shelters.

| Village | Player | Arrives |
|---|---|---|
| Ashford | All | Exactly as before |
| Hollowmere, no Improvements | Average | about 56%, as before the Rain |
| Hollowmere, two Improvements | Average | about 80%, as before the Rain |

- The starting Fire or the waves of Hollowmere are adjusted to get there, not the prices.
- Report what a Shelter is worth. Compare with the same stops and no Rain: in the trial, stopping alone helped the average player as much, because it moved where Night fell.

## Tests

- **Rules, once per Village:** no Rain in Ashford; the number, length and distance of the Rains; the same seed gives the same Rains; what lies along the Road is the same as without them.
- **Fire:** `Fire never drains by itself` becomes *except under the Rain*. The Rain stops at the last Fire. Gathered Fire still equals Load + Torch + losses.
- **Torch:** faster in the dark under the Rain; spared in both lights; at the usual pace under a Shelter.
- **Shelters:** never on High ground; dry for the Cart and for the Bearer apart; Camp made and broken there.
- **Saving:** a Journey resumed from a dawn meets the same Rain and ends like one never interrupted.
- **Look:** a rainy Day is bright and has no moon; the sky does not jump when the Rain starts or ends.
- **Score:** the Rain is heard while it falls and never in Ashford; the wind rises in the warning.
- **By hand:** on a PC and on a real phone, with the sound off too.

## Out of scope

Wind and fog as Weather, Rain in Ashford, Sites, Improvements against the Rain, Shelters that help in a fight, a playable Cairnwick.

## Left to tuning

Every number in the table of the Rain, how wide a Shelter is, exactly where the Shelters of Hollowmere stand, its starting Fire and its waves.
