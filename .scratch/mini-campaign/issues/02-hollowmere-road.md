# 02 — Hollowmere can be played

Status: resolved
Blocked by: 01
Spec: `.scratch/mini-campaign/spec.md`

## What to build

A second Village with its own fixed Road: about as long in time as Ashford's, three Nights, long climbs, deep Hollows and little High ground. All four kinds of Shades come, Brutes regularly. Until the Campaign screen exists, it is reached with a development option in the page address. It uses Ashford's backdrop for now.

## Done when

- [x] Hollowmere can be played from start to arrival through the development option
- [x] The balance report can be run for a chosen Village
- [x] A Journey lasts about 10 to 11 minutes and three Nights for the average player
- [x] Without Improvements the average player arrives about 55% of the time, over at least 100 Journeys
- [x] Camping in a Hollow is clearly worse than on High ground in the report
- [x] The rules tests run on both Villages, and the new options are in `docs/DEVELOPMENT.md`

## Comments

**2026-12-26** — Done. Measured with 400 Journeys per player: average arrives 54.8% and delivers 9 Fire; skilled arrives 99.5%, never spends 9.3%. A Journey that arrives lasts 10.1 minutes and 3.0 Nights.

- The Road is 2700 long (Ashford: 2400), because long climbs are slow. 9% of it is High ground (Ashford: 24%).
- The three Hollows lie where Night finds the average player; the High ground is the rim before each. This is why the skilled player, who makes Camp early on a rim, arrives so much more often.
- The Hollows are only a little deeper than Ashford's (about 20 below their surroundings against 17) and cover less of the Road (18% against 23%). Deeper ones brought back High ground on their rims. What makes them count is where they are.
- Brutes: one for certain on every Night, 40 to 50 seconds in, and a small share of every wave.
- The report now ends with the same Nights played on High ground and in a Hollow. Third Night: Fire out 21% against 56%, Followers lost 0.4 against 2.2. The Fire lost is about the same on the third Night, because a Caravan cannot lose more than it has. The old line "stolen per Night by ground" is gone: it left out the Nights that ended the Journey, and very little Fire is stolen anyway, since most of it goes into the Torch.
- The minutes column now counts only the Journeys that arrive, like nights and delivered. Over all Journeys Hollowmere would read 9.2 minutes, because the lost ones end early.
- With only 100 Journeys the average player reads 63%: the first hundred happen to be lucky. 200 give 55%.
- Reached with `#village=hollowmere`, in development only. The arrival screen now names the Village.
