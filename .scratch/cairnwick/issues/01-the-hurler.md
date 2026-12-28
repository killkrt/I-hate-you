# 01 — The Hurler hurls stones

Status: ready-for-agent
Blocked by: none
Spec: `.scratch/cairnwick/spec.md`

## What to build

The rules of the Hurler and of its stone, the new order of targets for a Throw, and a stand-in picture: an existing Shade made taller, with an arm that visibly goes back. No sound yet. This is the first thing to try: give it to the author as soon as it plays, before the Road and the final pictures.

A development option in the page address brings a Hurler at a given second of a Night, so that it can be tried in Ashford.

## Done when

- [x] It stops in the dark, beyond the Slingers, and hits barricades, Followers and the Bearer as in the spec
- [x] A stone can be avoided by moving, and a barricade covers whoever is behind it
- [x] A Throw goes to a Thief with loot, then to a Hurler, then to the nearest Shade
- [x] The scripted players throw at Hurlers and move away from stones
- [x] The balance reports of Ashford and Hollowmere are identical to those before
- [x] The tests of the spec on the Hurler, Throw and Fire pass
- [x] The development option is in `docs/DEVELOPMENT.md`
- [ ] The author has said whether avoiding a stone is readable and fun, on a phone too

## Comments

### 2026-12-28 — built, waiting for the author to try it

- To try it: `npm run dev`, then <http://localhost:5173/#village=ashford&hurler=1>. A Hurler comes on every Night, one second after nightfall, and is in its place about 10 seconds later.
- First numbers, all still to be tuned: the arm goes back for 0.9 seconds, the stone flies for 1.3 seconds from however far, and it misses whoever is more than 8 away from where it lands (a step or two). A stone burns 1 Fire from the Torch or takes 14 from a barricade (110) or a Follower. One stone about every 4 seconds.
- Added to the spec: a barricade also covers who steps back behind it while the stone is in the air.
- The stand-in is a taller Prowler with an arm made of dots. What is seen best is the pale stone lifted over its head; two pale marks on the ground close on the place where the stone will land.
- The scripted players with a Hurler or more on every Night of Ashford, 150 Journeys each: the skilled one arrives in 97 to 99%, as without; the average one in 94% without, 92% with one, 89% with three. Nearly every stone goes to a barricade or a Follower: fewer than one in ten was aimed at the Bearer. Whoever builds barricades seldom has to avoid one.
- Still open: whether avoiding a stone is readable and fun, on a phone too.
- `npm run sounds` fails 6 of 66 checks, all in Journeys that have no Hurler: it gave exactly the same output before this ticket.
