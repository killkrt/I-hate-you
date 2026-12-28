# I Hate You — Game Concept

Status: agreed on 2026-12-25. Terms in **bold** are defined in [GLOSSARY.md](GLOSSARY.md).
Reasons behind the two hardest-to-reverse choices are in [adr/](adr/).

## Pitch

You are the **Bearer**. You escort a **Cart** of **Fire** across a dark land to a **Village** that has lost its light. The Fire is the only thing you own: you spend it to hire, to build, to fight and to stay alive — and whatever you spend never arrives.

Every **Journey** asks one question: *how much of the Fire will you give up so that the rest gets there?*

## At a glance

| | |
|---|---|
| Players | Single player |
| Platforms | PC and phone, both from the start, landscape |
| Session | One Journey: 10–15 minutes, about three **Nights** |
| Campaign | A linear chain of 6 Villages plus a longer final Journey |
| Tone | Dark, epic fantasy. The dark is never explained |
| Look | Realistic and painterly: a dark, misty land in muted greys, lit by the Fire |
| Sound | Ambience and fire sounds, with dark electronic music that follows the scene |
| Technology | Web: TypeScript + WebGL |
| Ambition | Personal project, not for sale |

Inspirations: side-scrolling kingdom defence (one resource, no menus, followers who act on their own) and lane-defence action (a hero who fights in person). It is not a recreation of either.

## Pillars

1. **Fire is everything.** One resource is currency, the Caravan's life, the Bearer's life and the Journey's result. There is no second bar anywhere.
2. **Every spend is a sacrifice.** Nothing is free, not even a Strike. Fire never drains by itself, except under the Rain: every loss has a cause the player can name.
3. **You are one, the fronts are two.** At Night the Shades come from both sides and the Bearer can only stand on one.
4. **Where night finds you matters.** The shape of the Road, the Load and the Camp site decide how hard the Night will be.
5. **Few buttons.** The whole game fits in two directions, three Moves and one action button, identical on PC and phone.

## The Journey

A Journey alternates two phases until the Cart reaches the Village or the Fire goes out.

**Day — the Cart travels.**
- The Cart rolls on by itself. The Bearer scouts ahead and behind: gathers Embers, chops wood, hires **Wanderers**, clears **Lurkers**, visits **Sites**.
- The Bearer can **Stoke** the Cart (burn Fire for a burst of speed) or make **Camp** early.
- A heavy **Load** makes the Cart slow, most of all uphill. A slower Cart means more Nights on the Road.

**Night — the Cart stands still.**
- **Shades** attack in waves from both sides. They want the Fire, not the Bearer.
- The Bearer fights with three **Moves**, builds barricades and relies on **Followers**.
- At dawn the surviving Shades burn away and the Caravan moves on.

**Ending a Journey.**
- *Success:* the Cart arrives with any Fire at all. The Village is relit, and all the **Delivered Fire** becomes what the player can spend on **Improvements**.
- *Failure:* the Fire goes out. The player retries the same Village; nothing permanent is lost.
- *Either way* the last screen shows the **Chronicle** (added on 2026-12-28): the Load through Days and Nights, with Falls, Followers lost and Rains; a few numbers; and all the Fire gathered, split into delivered, spent by the player and taken by the dark.

## Fire

- Fire lives in two places: the Load on the Cart, and the Bearer's **Torch**.
- Fire enters the Load by gathering along the Road; it leaves by spending, by Shades stealing it, by refilling the Torch, and under the **Rain**.
- Fire never drains over time, except under the Rain (changed on 2026-12-28: there used to be no exception). The Rain never takes the last Fire on the Cart, so it cannot end a Journey by itself.
- More Fire on the Cart means a wider light, but also a heavier, slower Cart.

## The Bearer

- **No health.** The Torch is the Bearer's life, strength and reach at once: its flame is as long as the life that is left, and it sputters and smokes when it is about to go out. Near the Cart it visibly drinks from the Cart's fire until it is full. It burns down when the Bearer strikes, is struck, or stays outside the Cart's light, faster still under the Rain.
- Near the Cart the Torch refills by itself, taking Fire from the Load.
- When the Torch goes out the Bearer **Falls** and rises again at the Cart, at a cost in Fire. A Fall never takes more than half of the Load, so it cannot end a Journey by itself.
- **Three Moves, all paid from the Torch:**
  - **Strike** — cheapest; a close blow against the nearest Shades.
  - **Burst** — mid cost; burns every Shade around the Bearer.
  - **Throw** — hurls fire at a distant Shade. A Thief running with loot is targeted first, then a Hurler within range, then the nearest Shade (the Hurler was added on 2026-12-28); with nothing to hit, no Fire is spent.
- A Move the Torch cannot pay for is refused: the Bearer never Falls by using a Move.

## The Caravan

- **Wanderers** are met along the Road and hired for Fire; once hired they are **Followers**.
- Followers act on their own. The player gives no orders: the only decision is whom to hire.
- Followers stay in the Village when the Journey ends. Every Journey starts alone, unless the player has bought the Improvement that adds a **Companion**.
- Kinds so far: **Guard** (close range), **Slinger** (ranged) and **Lamplighter** (does not fight: at Night it stands at the barricade on its side, and its light slows Shades, makes every blow hurt them 40% more and keeps the Torch from burning down).
- Guards and Slingers are on every Road from the start. Every further kind is bought as an Improvement (changed on 2026-12-26: relighting a Village used to add one for free).

## The Dark

- **Shades** come for the Fire. What they are is never explained.
- Kinds so far: **Prowler** (walks in and steals), **Thief** (grabs Fire and flees — it can be caught), **Brute** (large, slow, hard-hitting), **Lurker** (hides along the Road by Day), and from Cairnwick on **Hurler** (stays in the dark and hurls stones; it groans like a huge tree, and its stone is heard in the air and as it lands).
- Ashford has Prowlers, Thieves, Lurkers and a single Brute, on the third Night. From Hollowmere on, Brutes are a regular part of the Night. Each later Village introduces one new kind.
- **Hurler** (agreed on 2026-12-28; the rules are built). In Cairnwick one comes alone on the first Night, and from the second on they are part of the waves. It stops beyond the reach of the Slingers and hurls stones at whatever stands first between it and the Cart: a barricade, a Follower or the Bearer. Its arm goes back before each stone, and the stone flies slowly to the place it was aimed at: the Bearer avoids it by moving, or by standing behind a barricade. With nothing left to hit it walks in and steals. The answers are a Throw, or leaving the light to reach it.

## The Road

- **Hills.** Every Village has its own fixed profile of climbs and descents, so a Road can be learned. Gatherables, Wanderers and Lurkers are placed differently on every attempt.
- **Camp sites.** On **High ground** Shades climb slowly and the light reaches far; in a **Hollow** they rush downhill and the light is short. The player sees where night will fall and can Stoke, lighten the Load or Camp early to change it.
- **Sites.** Special places that offer a reward at a cost in time and Torch — for example ruins with guarded Fire, a bridge where a Camp is exposed on one side only, a shrine that trades Fire for a temporary advantage. No written choices.
- **Weather.** Wind, rain and fog come and go during a Journey, with a short warning visible in the sky, and change how Fire and light behave. Only the Rain is decided so far.
- **Rain** (agreed on 2026-12-28; the rules, the look and the sound are built). It falls from Hollowmere on, by Day and by Night, at moments that change on every attempt. The numbers are those it started with: Hollowmere was adjusted around them (see *What was measured for the first two Villages*).
  - None to three times in a Journey, about 40 seconds each.
  - About 20 seconds of warning: the sky closes, the wind rises, the Rain comes nearer from the horizon and lightning strikes every 5 seconds. A sign on the screen marks its first 3 seconds. No drop falls until the Rain takes Fire, so that the player knows when it begins. It can be read with the sound off.
  - The Cart loses about 3 Fire in a whole Rain, never the last one.
  - Outside the light the Torch burns down three times as fast. The light of the Cart and of the Lamplighters spares it as usual, and it is seen: there the drops go out against a dome of warm air over the Torch, while outside it steams and trembles.
  - Shades, Followers, the cost of the Moves and the reach of the light do not change.
  - When it falls is settled as the Journey starts: resuming from a dawn brings back the same Rain.
  - What it took is named among the losses at the end of the Journey.
- **Shelters** (agreed on 2026-12-28; built and accepted). Under a Shelter it does not rain, on the Cart or on the Bearer. To stay there the player makes Camp and breaks it afterwards: the price is time. Each Road where it rains has three or four, always in the same places and never on High ground, so that a Night is spent either well placed or dry. In Hollowmere they are ruined arches of the viaduct: four, two at the bottom of a Hollow and two on level ground. In Cairnwick they are overhanging rocks (built on 2026-12-28): three, on the terraces and on the first ledge of the descent.

## The Campaign

- Six Villages in a fixed order, then one longer and harder final Journey.
- The first three Villages are **Ashford**, **Hollowmere** and **Cairnwick**. A Village opens when the one before it is relit.
- Hollowmere takes as long as Ashford but its Road is harsher: long climbs, deep Hollows and little High ground.
- Cairnwick (agreed on 2026-12-28; its Road and its Nights are built and measured) lies beyond a long mountain pass, much higher than any Road before it. On a slope the two sides differ: Shades rush down from above and climb slowly from below. Two terraces break the climb, two ledges break the descent, and the top of the pass is the only High ground. A Shelter stands on each terrace and on the first ledge. It takes as long as the others.
- After Cairnwick the Campaign screen says that the Road beyond is still dark, and names no other Village until one can be reached.
- Delivered Fire buys **Improvements** in four areas: the Cart, the Bearer, new kinds of Wanderers on the Road, and the Companion. The first four:

| Area | Improvement |
|---|---|
| Cart | Sturdier barricades |
| Bearer | A larger Torch |
| Wanderers | Lamplighters can be met and hired along the Road |
| Companion | One Follower of any available kind sets out with the Bearer, chosen before each Journey at no cost |

- Two more are offered once Hollowmere is relit (agreed on 2026-12-28; built; the first costs 6 Fire and the second 8), because by then the average player has earned about 22 Fire and the first four cost 26 in all: **Better wheels** (the Cart slows down less uphill) and **Stronger Throw** (a Throw does more damage at the same cost).
- Improvements are bought for good, on a simple screen between Journeys, and also count when replaying a Village. After Ashford the player can afford about two of the four.
- Improvements help but are never required: a Village can be relit without them.
- A relit Village can be replayed. Only the best result counts: replaying pays just the difference when the player does better.
- Progress is saved locally. A Journey left halfway resumes from its last dawn.

## Controls

The same scheme everywhere; on phone the buttons are on screen.

| Input | Effect |
|---|---|
| Left / right | Move the Bearer |
| Three Move buttons | Strike (repeats while held), Burst, Throw |
| Action button | Does the nearest thing: hire, chop, build, visit a Site. A small arrow in the scene marks what it would act on |
| Action at the Cart, tap | Stoke |
| Action at the Cart, hold | Make or break Camp |

The Torch needs no button: it refills by itself near the Cart.

At the Cart, a press let go halfway between tap and hold does nothing, and walking past the Cart with the button down cannot make Camp.

## Look and sound

- The reference is [art_reference.png](art_reference.png): realistic, painterly dark fantasy. It replaced the pixel art of the first art style test on 2026-12-26.
  - **Characters and objects** have real materials: worn wood, wool, iron, bark, stone. They are modelled in 3D and rendered into pictures, then lit while the game runs.
  - **Light:** the Fire is the visual protagonist. Everything catches light on the side facing a flame and casts soft shadows; wet mud glints under it.
  - **Flames and smoke** are drawn by a shader: turbulent and coloured by their heat.
  - **The land:** wooded hills in layers of mist, a ruined castle, dead trees, heavy clouds; the moon shows only from dusk to dawn.
  - **Colour of the dark:** muted, almost grey, against the orange of the Fire. Day is clearly daylight, with no moon, and its sky changes from one Day to the next: half are sunny, the others half cloudy or overcast (changed on 2026-12-26: it used to be as dark as the reference). This is only a look; Weather that changes the rules is still to come. Night is dark, as in the reference, and slightly blue.
  - **Hollowmere** has the same land in another air: pale green mist that never quite clears, mostly dead trees, a larger moon, and a broken viaduct across a valley instead of the castle. Everything above about light and dark holds there too, but none of its Days is fully clear and its Night is slightly green instead of blue.
  - **Cairnwick** (agreed and built on 2026-12-28) is bare stone in cold, clear, bluish air, with hardly a tree and many stars. A great beacon, long gone out, stands on the pass among cairns.
  - **Scale:** the screen is 200 units tall; a person is about 24.
  - **Lettering:** Cinzel, capitals as if cut in stone, for titles and buttons; EB Garamond for texts and numbers (2026-12-26: they replaced a terminal font).
- Sound is ambience first: wind, steps, and a fire whose crackle tells how much Load is left. Dark, modern electronic music follows what is happening rather than playing as a fixed soundtrack. Decided on 2026-12-27:
  - **Never the only way to know something.** The game is fully playable with the sound off; what matters (Load, Torch) is always on the screen.
  - **The wind made by code, nearly everything else from free recordings** (see [ADR 0003](adr/0003-sound-is-generated-by-code.md)).
  - **The two fires speak.** The Cart's fire is full and deep with a large Load, thin and broken with a small one; its crackles are heard in full inside its light, and fade to nothing beyond it. The Torch is the one the player must always hear: it stands out over the Cart's, gets duller as it burns down, gasps faster and faster when it is low, and is heard drinking from the Cart until it is full.
  - **Shades** have sounds that are neither human nor animal, one per kind, so that a kind can be told by ear.
  - **People have no voice:** Bearer, Followers and Wanderers are heard only through bodies and tools.
  - **The land** is wind, creaking trees, the Cart's wheels, and a few distant crows by Day that fall silent at nightfall. Every Village uses the same sounds with its own settings; Day and Night sound different. In Cairnwick the wind is thin and high by Day and gusty at Night, creaks are rare and crows are more frequent (chosen by the author on 2026-12-28).
  - **Left and right.** A sound comes from the side where it happens, as seen from the centre of the screen, and fades with distance, down to silence about one screen beyond the edge.
  - **Nightfall, dawn, arrival and the loss of the Fire** are marked by the sounds of the world changing, and by the Music: a sparse beat comes in at dusk and is gone at dawn. No single note or chord announces them (changed on 2026-12-27: they used to be marked by the world only).
  - **The Music** is made by code (see [ADR 0004](adr/0004-music-is-generated-by-code.md)) and has no melody in front. By Day it is only atmosphere. Shades nearby fill the drums and the bass; a Torch that is going out muffles everything; the Load warms the chords; a **Defence** that gives way makes the drums fall apart. On the screens it is a distant atmosphere, without drums. Each Village has a Song of its own (chosen by the author on 2026-12-28): **Steady pulse**, the first piece the game had, in Ashford; **Embers** in Hollowmere, slow and dark, with a harmonium and skin drums; **Dead beacon** in Cairnwick, fast and hard, with bowed iron and a straight kick.
  - **When sounds pile up**, this order stays audible: the Torch going out and Fire being stolen, the Bearer's Moves, Shades, Followers, ambience.
  - **Screens** have a few quiet sounds, with the wind going on underneath. The player turns sounds and Music on or off, each on its own, with two buttons beside the one for pause, and sets how loud they are on a screen reached from the title and from pause.
- The first Village teaches by playing, without tutorial text.

## What the prototype showed

`prototype/fire-caravan.html` (branch `prototype-fire-caravan`) tested the core loop with a scripted player.

| Question | Result |
|---|---|
| Does the Load change the trip? | About 2 Nights with almost no Fire, 3 with a medium Load, 4–5 with a full one |
| Does the Camp site matter? | Third Night with six Followers: about 1.5 Fire stolen on High ground against about 17 in a Hollow |
| Is spending necessary? | A player who never spends usually loses on the third Night |
| Session length | About 10 minutes |

The prototype predates several decisions and differs from this concept: it has a separate health bar, a free Strike, no Throw, separate keys for interacting and camping, fully random hills, and no Sites, Weather or Campaign.

## What the first Journey showed

The core Journey (branch `milestone-core-journey`, 2026-12-26) plays the agreed rules, without Sites, Weather, Campaign and sound. With the costs of the prototype almost every Journey collapsed: 2 or 3 arrivals in 100, even with good play. The costs were lowered, and `npm run balance` then gave:

| Scripted player | Arrives | Delivers |
|---|---|---|
| Skilled: hires, builds, fights, picks the Camp site | 100% | 23 Fire |
| Average: the same, but camps wherever night falls | 82% | 18 Fire |
| Fights well but never spends | 26% | 10 Fire |
| Spends but never fights | 0% | nothing |

A Journey lasts 10 to 11 minutes and three Nights.

## What was measured for the first two Villages

Taking the regular Brutes out of Ashford made spending pointless, so Ashford also gives less Fire. Measured on 2026-12-26 with 100 Journeys per scripted player, on a trial copy of the rules:

| Ashford | Average arrives | Never spends arrives | Average delivers |
|---|---|---|---|
| Before, with regular Brutes (200 Journeys) | 82% | 26% | 18 Fire |
| One Brute on the third Night, nothing else changed | 97% | 97% | 36 Fire |
| One Brute, start with 20 Fire instead of 30, Shades leave half as many Embers | 95% | 52% | 16 Fire |

Hollowmere's three deep Hollows lie where Night finds a player who does not plan, and the little High ground is on the rim just before each of them.

**These numbers turned out to be too kind.** On 2026-12-27 the average scripted player was found to walk back and forth in front of a barricade or a Wanderer without acting. Once that was corrected, it arrived 99% of the time in Ashford (81% without spending) and 82% in Hollowmere. Both Villages were made harder to get back to the targets: Ashford starts with 19 Fire instead of 20 and has larger waves on the second and third Night; Hollowmere has larger waves with a few more Brutes on the third.

**Then the Rain came to Hollowmere** and brought the average player from 56% to 47% there. It takes about 4 or 5 Fire in a Journey. The Brutes of the third Night went from 8% of the Shades to 6.5% to make up for it (2026-12-28). Starting with 4 Fire more brought back the same arrivals, but a heavier Cart is slower and finds Night elsewhere: stopping under a Shelter was then worth almost nothing.

Measured with 400 Journeys per scripted player, without Improvements: Ashford on 2026-12-27, Hollowmere on 2026-12-28 with Rain and Shelters.

| Player | Ashford: arrives | delivers | Hollowmere: arrives | delivers |
|---|---|---|---|---|
| Skilled: picks the Camp site | 99% | 17 Fire | 97% | 13 Fire |
| Average: camps wherever night falls | 96% | 15 Fire | 56% | 7 Fire |
| Fights well but never spends | 53% | 15 Fire | 5% | 12 Fire |

A Journey that arrives lasts about 10 minutes and three Nights. In Hollowmere the same third Night, with the same Caravan, puts the Fire out 18 times in 100 on High ground and 57 in a Hollow, where it also costs three Followers instead of less than one.

How much luck decides, for the average player in Hollowmere without Improvements, over 1600 Journeys:

| Rains in the Journey | None | One | Two | Three |
|---|---|---|---|---|
| Arrives | 62% | 61% | 54% | 54% |
| Delivers | 9 Fire | 8 Fire | 7 Fire | 6 Fire |

The skilled player arrives 95 to 98% of the time whatever the number, over 400 Journeys.

### Improvements and prices

The average player in Hollowmere under the Rain, 400 Journeys each, measured on 2026-12-28. Where there is a Companion, the first number is with a Slinger and the second with a Guard.

| Improvements | Price | Arrives | Delivers |
|---|---|---|---|
| None | | 56% | 7 |
| Larger Torch | 4 | 63% | 5 |
| Sturdier barricades | 6 | 72% | 10 |
| Lamplighters | 6 | 91% | 4 |
| Companion | 10 | 93% / 65% | 15 / 9 |
| Barricades + Torch | 10 | 72% | 9 |
| Torch + Lamplighters | 10 | 95% | 3 |
| Barricades + Lamplighters | 12 | 92% | 5 |
| Torch + Companion | 14 | 94% / 69% | 14 / 8 |
| Barricades + Companion | 16 | 94% / 79% | 19 / 12 |
| Lamplighters + Companion | 16 | 98% / 94% | 11 / 5 |

The six pairs arrive 87% of the time on average, over every kind of Companion. It was 79% before the light of the Lamplighters made blows hurt more: the rows with Lamplighters were measured again on 2026-12-28, with that rule.

- **Prices.** The average player delivers 15 Fire from Ashford, half of the times 15 or more: enough for two Improvements, but not for the two pairs that cost 16. The Rain did not change the prices.
- **The Companion is the strongest Improvement** when it is a Slinger: alone it brings more Fire than any pair without it, and only the pairs with Lamplighters arrive as often. The Rain hardly changes how often it arrives, but takes a third of what it delivers when it falls three times. A higher price makes up for this only in part. It was chosen over making the Companion weaker (2026-12-27), so the target "no pair is clearly the best" is not fully met.
- **Lamplighters save Journeys, not Fire.** They take the place of a third of the fighters, so the Bearer fights more; their light makes up for it. Alone they arrive almost as often as a Slinger as the Companion, but deliver 4 Fire against 15. A Lamplighter as the Companion arrives 98% of the time and delivers 8 Fire. With Lamplighters alone the average player arrives 94% of the time when it never rains and 85% with three Rains.
- **In Ashford they cost Fire:** the average player arrives 98% of the time instead of 96%, and delivers 11 Fire instead of 15.
- **A Lamplighter survives.** Of those with the Caravan at nightfall, almost all are alive at dawn on every Night, in Hollowmere as in Ashford. Nights in which the Fire goes out are left out of this count.

## What was measured for Cairnwick

Measured on 2026-12-28 with 400 Journeys per scripted player, with Rain and Shelters and without Improvements. The numbers of the first two Villages did not change.

| Player | Arrives | Delivers |
|---|---|---|
| Skilled: picks the Camp site | 67% | 7 Fire |
| Average: camps wherever night falls | 41% | 4 Fire |
| Fights well but never spends | 0% | |

- **It is much harder than Hollowmere for good play too:** there the skilled player arrives 97% of the time. Improvements are not required, but they are missed.
- **Two numbers were settled.** The waves of the third Night grow to 10 Shades per side (9 before), and the descent has a second ledge. Without it Better wheels were worth nothing: they carried the Cart to the worst place of the Road just as the third Night fell.

What the same Night costs the average player's Caravan, by where it camps (about 95 Journeys):

| Camp | Fire lost, third Night | Followers lost | The Fire goes out |
|---|---|---|---|
| On a slope | 24.8 | 3.1 | 54% |
| On a terrace or a ledge | 24.5 | 2.9 | 47% |
| On the pass | 25.0 | 0.7 | 15% |

- **A slope and a terrace hardly differ.** The gap is 7 points on the third Night, about 1 Fire on the second and next to nothing on the first. Only the pass is clearly better, and on the first two Nights it saves Followers, not Fire. A terrace is worth stopping on for its Shelter, not for its level ground.

### The six Improvements in Cairnwick

The average player, 400 Journeys each. Where there is a Companion, the first number is with a Slinger and the second with a Guard.

| Improvement | Price | Arrives | Delivers |
|---|---|---|---|
| None | | 41% | 4 |
| Larger Torch | 4 | 47% | 4 |
| Sturdier barricades | 6 | 53% | 6 |
| Lamplighters | 6 | 42% | 2 |
| Companion | 10 | 82% / 53% | 8 / 6 |
| Better wheels | 6 | 59% | 4 |
| Stronger Throw | 8 | 73% | 8 |

With three Improvements, 200 Journeys for each set and each kind of Companion:

| Sets of three | Arrives |
|---|---|
| All twenty | 80% |
| The ten without Lamplighters | 85% |
| The ten with Lamplighters | 76% |

What the two new ones do where they count in replays, 400 Journeys each:

| Improvement | Ashford: arrives | delivers | Hollowmere: arrives | delivers |
|---|---|---|---|---|
| Neither | 96% | 15 | 56% | 7 |
| Better wheels | 99% | 25 | 84% | 7 |
| Stronger Throw | 95% | 16 | 64% | 8 |

- **Prices.** With 22 Fire every set of three can be bought except the three that cost 24: Companion and Stronger Throw together with Sturdier barricades, Lamplighters or Better wheels.
- **Neither of the two new ones is clearly the best buy.** Stronger Throw is the better one for going straight to Cairnwick, and does little elsewhere. Better wheels help in every Village: in Ashford the Cart often arrives before the third Night, so a replay there brings about 9 Fire more, which is more than they cost.
- **Lamplighters no longer do harm in Cairnwick** (changed on 2026-12-28). They take the place of a third of the fighters met on the Road, and their light, which only slowed Shades, did not make up for it: the average player arrived 22% of the time with them and 41% without, and the ten sets with them 53%. Now every blow hurts a Shade in their light 40% more, whoever strikes it. With them alone the average player arrives as often as without, though with less Fire, and the skilled one 88% of the time instead of 67%.
- **What else was tried.** Meeting Lamplighters in addition to the fighters, not in their place, was not enough by itself (27%, over 200 Journeys), nor with their price halved as well (36%, over 400).
- **The sets of three arrive a little more often than planned:** 80% against a target of 75%. Those with Lamplighters are on target; those without are at 85%, as before.

## Open risks

- **Core rule judged by one person only.** The author played the first Journey and finds that "every Move costs Fire" together with "the Torch is the Bearer's life" works (2026-12-26). Nobody else has tried it yet.
- **One action button.** It may pick the wrong thing when several are close; tap versus hold at the Cart may be confused on a phone.
- **The balance rests on scripted players.** They never miss and never panic, and a mistake in one of them had made both Villages too easy. Only people playing can say whether the new numbers are fair.
- **Size.** Seven hand-shaped Roads, about eight kinds of Followers, eight to ten kinds of Shades, Weather, Sites, modelled art and shaders on two platforms is a lot for a personal project. Build in layers and expect to cut.
- **Random Weather on a learnable Road.** Weather that changes without the player's doing can undo a plan; the warning must be early and readable.
- **Shelters are worth a stop only when it is well chosen, and not by much.** Measured on 2026-12-28 with Hollowmere settled: over 400 Journeys the skilled scripted player gains 0.8 Fire on average by stopping when the wait does not spoil the next Night, and nothing from the same stops with a Rain that takes nothing. It stops in a quarter of the Journeys and gains about 3 Fire in those. The places of the Shelters were chosen on those same Journeys; on others, with almost the same waves, the gain is about 0.4. With 5 Fire lost in a Rain instead of 3 it would be about 0.8. Whether a person sees when it pays is to be watched in play.
- **Rain can weigh on who is already short of Fire.** Without Improvements it moves the arrivals of the average player by about 8 points, from none to three Rains, in Hollowmere, and with Lamplighters by about 9. In Cairnwick it weighs far more: from 53% to 27% without Improvements, and from 63% to 19% with Lamplighters.
- **Shaders on phones.** Full-resolution lighting must stay cheap enough for mobile browsers.
- **Two sources of sound.** Recordings sit beside a wind made by code (decided on 2026-12-27, after blows and then fires made by code sounded false). They may not seem to belong to one place, and only the author's ear can judge that.

- **A stone out of the dark.** The Hurler is the first Shade that strikes from a distance. If its arm going back is not seen at Night on a phone, its blows will seem unfair. It is built and tried before anything else in Cairnwick.

## Not decided yet

- The kinds of Followers and Shades beyond those listed, and which Village introduces which.
- The Improvements beyond the first six.
- The names of the Villages after Cairnwick.
- The exact Sites, and the effects of wind and fog.
- What makes the final Journey different, beyond being longer and harder.

## Build order

1. **Art style test** — done: one still scene with pixel-art sprites and shader lighting. Its look was later replaced (step 3).
2. **Core Journey** — built: one complete Journey with the new rules, on the code base the real game will use (see [DEVELOPMENT.md](DEVELOPMENT.md)). Played by a person on a PC and on a real phone, as part of step 4.
3. **Realistic art** — built: the whole core Journey in the look of the reference, described under *Look and sound*. Seen on a real phone as part of step 4.
4. **Mini-campaign** — built: Ashford, Hollowmere and the first four Improvements. Cairnwick is shown but closed. No Sites, Weather or sound. Played by a person on a PC and on a real phone on 2026-12-27.
5. **Sound** — built: ambience and effects as described under *Look and sound*, with a sound test page to judge them by ear. No music. Every sound that was in doubt was chosen by the author, by ear, on 2026-12-27. Branch `milestone-sound`.
6. **Music** — specified in `.scratch/music/spec.md`, chosen by ear on a prototype. Branch `milestone-music`, after step 5.
7. **Rain** — done, specified in `.scratch/rain/spec.md`: Rain and Shelters as described under *The Road*. The Rain is built, with its look and its sound; the Shelters have their rules and their arch; Hollowmere is settled again under it. Closed by the author on 2026-12-28. Branch `milestone-rain`.
8. **Cairnwick** — planned on 2026-12-28, specified in `.scratch/cairnwick/spec.md`: the third Village, the Hurler and two more Improvements. Branch `milestone-cairnwick`.
9. Everything after that is to be planned.
