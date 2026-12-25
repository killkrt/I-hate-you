# Development

Terms in capitals are defined in [GLOSSARY.md](GLOSSARY.md). The design is in [CONCEPT.md](CONCEPT.md).

## Commands

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning (Node 24 or later) |
| `npm run dev` | Play on this computer |
| `npm run phone` | Same, and prints the address to open on a phone on the same Wi-Fi |
| `npm test` | Tests of the rules |
| `npm run check` | Type check |
| `npm run balance` | Plays many Journeys with scripted players and prints how they went |
| `npm run build` | Production build in `dist/` |

## How the code is split

| Folder | Role |
|---|---|
| `src/sim/` | The rules. No graphics, no browser, fixed steps of 1/60 s, seeded randomness: same seed and same input give the same Journey |
| `src/render/` | Draws a Journey. Reads the simulation, never changes it |
| `src/ui/` | Controls (keyboard, touch, gamepad), HUD and screens |
| `tools/` | Scripted players and the balance report |
| `prototype/` | The two throwaway prototypes, kept for reference |

- Every number that shapes the game is in `src/sim/config.ts`.
- Fire enters or leaves a Journey only through `src/sim/fire.ts` and a Fall, and every loss is recorded with its cause. A test checks that gathered Fire always equals Load + Torch + losses.
- The simulation reports what happened as events; graphics react to them, and sound can use the same events later.
- Sprites are composed on the CPU at about 200 pixels tall, then lit by a shader at screen resolution. Soft things (shadows, fog, clouds) are computed at the low resolution so that phones can afford them. If the game stays under 48 fps, it lowers its own resolution.

## Tuning

Try a number without editing the code:

```
npm run balance -- 100 STRIKE.cost=0.3 EMBER_DROP=0.1
```

During development the page accepts options after `#`, for example `#seed=1&bot=skilled&skip=120&speed=4`. `bot` lets a scripted player play, `skip` jumps ahead by that many seconds.
