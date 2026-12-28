# 04 — Shelters keep the Rain off

Status: resolved
Blocked by: 01
Spec: `.scratch/rain/spec.md`

## What to build

The Shelters of Hollowmere with their rules, drawn with a stand-in made from the pictures there are. The author can try whether stopping there is a real choice before the arch is modelled.

The skilled scripted player learns to use them: it stops when the Rain is on it, or about to be, and it is under a Shelter. The report says what that is worth.

⚠️ This is the weak point of the design. In a trial on a copy of the rules (2026-12-28, 600 Journeys, Shelters 48 wide at 430, 1010, 1800 and 2300), a third of the Journeys used one. For the skilled player, stopping every time went from 10.8 to 10.3 Fire on average with 2 Fire lost in a Rain, and from 9.4 to 9.7 with 3, a lost Journey counting as 0. If a Shelter turns out not to be worth a stop, bring it back to the author with the numbers, before ticket 05.

## Done when

- [x] Hollowmere has three or four Shelters, none of them on High ground
- [x] The Cart and the Bearer are each dry under them, and no drops are drawn there
- [x] Making Camp there and breaking it works by Day; the action button names the Shelter
- [x] What a Shelter is worth is measured with 400 Journeys, against no stops and against the same stops with no Rain, and written under Comments
- [x] The tests of the spec on Shelters pass
- [x] The author has tried it and wants the Shelters kept

## Comments

### 2026-12-28 — built, waiting for the author to try it

- To try it: `npm run dev`, then <http://localhost:5173/#village=hollowmere&rain=230>. The Rain comes on the second Day, about when the Cart reaches the second arch. With `rain=70` it comes before the first arch, which the Cart reaches just before the first Night.
- Four Shelters, each 64 wide, at 860, 1230, 1820 and 2420: the first and the last at the bottom of a Hollow, the others on level ground. The places of the trial at 1010 and 1800 touched High ground. These were the best of seven sets tried, then confirmed on other Journeys.
- What a Shelter is worth to the skilled player, 400 Journeys, in Fire delivered, a lost Journey counting as 0. `npm run balance -- hollowmere 400` prints it.

| | Without stopping | Stopping | Gain | Arrives |
|---|---|---|---|---|
| Rain as it is | 11.40 | 12.04 | 0.64 ± 0.17 | 95.0% and 96.5% |
| The same with a Rain that takes nothing | 14.87 | 14.73 | -0.14 ± 0.23 | 97.3% and 96.5% |

- It stops in 25% of the Journeys, and gains 2.6 Fire in those.
- ⚠️ It pays only when the stop is chosen. This player stops unless waiting adds a Night or leaves the next one in a worse place. Stopping in every Rain gained nothing and arrived less often (92.0% against 95.3%); that was measured over 600 Journeys with Shelters 48 wide at 430, 1030, 1815 and 2400, not with these.
- The average player, if it stopped in the same way, would gain 1.13 ± 0.22; 0.68 of it would come from stopping alone. In the report it never stops.
- For ticket 05: the stand-in is one bay of the viaduct on the horizon, cut out of its picture (`SHELTER`, in `src/render/scene.ts`). The Cart passes in front of it, not through it.
- For ticket 06: the average player now arrives 46.5% of the time, 45.3% before the Shelters. A Cart that is neither Stoked nor stopped early often spends the first Night under the first arch: badly placed, but dry without having chosen it.
- Ashford's report over 400 Journeys is byte for byte the one before.
- The Rain sounds the same under a Shelter: not decided.
- Seen in still pictures in a windowless Chrome, by Day, at Night and at the size of a phone. Not played by a person, and the frame time was not measured.

### 2026-12-28 — accepted

The author asked to close the ticket, after asking what a Shelter is good for. The Shelters stay as they are. If they turn out to matter too little in play, the first thing to try is a Rain that takes more than 3 Fire, together with ticket 06.
