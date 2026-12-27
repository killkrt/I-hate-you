# Sound: ambience and effects

Status: ready-for-agent
Branch: `milestone-sound`

Terms in capitals are defined in `docs/GLOSSARY.md`. The design is in `docs/CONCEPT.md` under *Look and sound*; the reason there are no audio files is in `docs/adr/0003-sound-is-generated-by-code.md`.

## Problem Statement

The game is silent. A Journey looks alive and sounds dead: blows have no weight, the Night arrives without being felt, and a Thief emptying the Cart while the Bearer is away goes unnoticed unless the player is looking at the Load.

## Solution

Every Journey is heard: the land, the two fires, the Caravan and the Shades. Sound is made by code while the game runs, comes from the side where things happen, and repeats what the screen already shows, so the game plays the same with the sound off. There is no music yet.

## User Stories

The land

1. As a player, I want to hear wind for the whole Journey, so that the land feels like a place.
2. As a player, I want the wind of Day and of Night to sound different, so that I feel the Night without looking at the sky.
3. As a player, I want dead trees to creak now and then, so that the Road is not one unbroken hiss.
4. As a player, I want a few distant crows by Day, so that the land has a little life left.
5. As a player, I want the crows to fall silent at nightfall, so that the silence itself announces the danger.
6. As a player, I want Hollowmere to sound unlike Ashford, so that each Village has its own air.
7. As a player, I want nightfall to be marked by the land changing (wind dropping and darkening, crows gone), so that the most important moment of the Day is heard.
8. As a player, I want dawn to be marked by the land opening up again, so that surviving a Night feels like relief.

The Fire

9. As a player, I want the Cart's fire to sound full and deep with a large Load, so that I feel rich.
10. As a player, I want it to sound thin and broken with a small Load, so that I feel how close the end is.
11. As a player, I want the Cart's fire to grow fainter as I walk away, so that I hear how far I have wandered.
12. As a player, I want the Cart's fire to come from the side where the Cart is, so that I know which way home is.
13. As a player, I want my Torch to have its own, smaller sound, so that I can tell it from the Cart's fire.
14. As a player, I want the Torch to sputter when it is nearly out, so that a Fall does not surprise me in a fight.
15. As a player, I want the Torch to go quiet when I Fall and return when I rise, so that the Fall is felt.
16. As a player, I want to hear Fire being stolen from the Cart above everything else, so that I run back even when the theft is off the screen.
17. As a player, I want an Ember gathered into the Load to make a small bright sound, so that picking it up is satisfying.
18. As a player, I want Stoking to make the fire roar and the wheels hurry, so that I hear what I paid for.
19. As a player, I want the fire to flare when the Cart arrives, so that reaching the Village feels like a victory.
20. As a player, I want the fire to die into silence when the Fire is lost, so that the defeat is unmistakable.

The Bearer

21. As a player, I want Strike, Burst and Throw to sound different, so that I know by ear which Move came out.
22. As a player, I want to hear a Throw land, so that I know it reached its Shade.
23. As a player, I want a dull, short sound when a Move or an action is refused, so that I know the button was read and why nothing happened.
24. As a player, I want to hear my own steps, so that the Bearer has weight.
25. As a player, I want to hear when the Bearer is struck, so that I notice a Shade behind me.
26. As a player, I want hiring a Wanderer, building a barricade and making or breaking Camp to have a sound each, so that every Fire I spend is acknowledged.

The Caravan

27. As a player, I want the Cart's wheels to be heard while it travels and to stop at Camp, so that Day and Night differ at the Cart too.
28. As a player, I want a Guard's blow and a Slinger's shot to sound different, so that I hear my Followers working.
29. As a player, I want to hear a Follower being hit and dying, so that I notice a loss on the other side of the Cart.
30. As a player, I want to hear a barricade being hit and breaking, so that I know which side is about to give way.
31. As a player, I want none of the people to have a voice, so that the world stays bare.

The Shades

32. As a player, I want each kind of Shade to have its own sound, neither human nor animal, so that I know what is coming.
33. As a player, I want to hear from which side Shades are coming, so that I can choose where to stand.
34. As a player, I want many Shades to sound like more than one, without becoming a wall of noise, so that I can judge the size of an attack.
35. As a player, I want a Lurker's ambush to snap out of silence, so that it startles me as it should.
36. As a player, I want a Shade that is hit, that dies and that burns to sound different, so that I know whether my Move was enough.

Where sound comes from

37. As a player, I want every sound to come from the left or the right according to where it happens on the screen, so that ears and eyes agree.
38. As a player, I want sounds to fade with distance and to stop about one screen beyond the edge, so that far events are faint and very far ones are not heard.
39. As a player with one speaker, I want nothing important to depend on left and right, so that a phone loses nothing.
40. As a player, I want the sounds that decide the Journey to stay clear in a crowded Night, so that I hear a theft through the fighting.

Control

41. As a player, I want one switch for sound, on the title screen and on the pause screen, so that I can silence the game without silencing the device.
42. As a player, I want the switch to be remembered, so that I set it once.
43. As a player, I want the switch to work with keyboard, gamepad and touch like every other button, so that nothing changes in how I use screens.
44. As a player with the sound off or the phone on silent, I want to miss no information, so that I can play anywhere.
45. As a player, I want the game sounds to stop when I pause or leave the page, so that it never plays behind my back.
46. As a player, I want screens to have a few quiet sounds, with the wind going on underneath, so that menus do not feel switched off.
47. As a player who erases the Campaign, I want my sound setting kept, so that erasing progress does not turn the sound back on.
48. As a player resuming a Journey from its last dawn, I want it to sound as it would have without the interruption.

The author

49. As the author, I want a page where every sound has a button, so that I can judge each one in seconds without playing up to it.
50. As the author, I want controls on that page for Load, Torch, side, distance, Village and Day or Night, so that I can hear how each sound changes.
51. As the author, I want one command that makes every sound without a window and measures it, so that only sounds that at least work reach my ears.
52. As the author, I want the crow recording to come with its licence beside it, so that the one exception to generated sound is accounted for.
53. As the author, I want a Journey to play out identically with or without sound, so that the balance report and saved Journeys stay valid.

## Implementation Decisions

### Split

Sound gets its own area beside drawing, with the same rule: it reads the Journey and never changes it.

- **Score** — decides what should be heard. Given the Journey, the events of the step, where the listener is and how wide the screen is, it returns a description: the short sounds to start (which one, side, loudness, importance) and the level of every continuous sound. No browser code; runs in Node. This is where every rule below lives.
- **Instruments** — turn that description into sound with the browser's Web Audio. No rule of the game lives here: only how each sound is made. No external library.
- **Sound settings per Village** — one entry per Village, as there is one for its skies and mist. A new Village needs an entry; the tests say so if it is missing.
- **Sound test page** — a development page reached through an option after `#`, like the existing ones.

### What is heard

Continuous sounds, with what drives each:

| Sound | Driven by |
|---|---|
| Wind | Village; Day or Night, blending through dusk and dawn |
| Creaking trees | Village; sparse, at random moments |
| Crows | Day only, rare; none at Night; how often is a Village setting |
| Cart's fire | Load: fuller and deeper as it grows, thin and broken below the Load at which the HUD already warns; silent at zero |
| Torch | Fire in the Torch: sputters when nearly out; silent while the Bearer is fallen |
| Cart's wheels | The Cart moving; faster while Stoked; silent at Camp |
| Bearer's steps | The Bearer walking |
| Shades | One sound per kind and per side, growing with how many there are and how near. Never one voice per Shade |

Short sounds: every event the rules report has one, or is listed in the Score as deliberately silent. When one action reports several events in the same step (Fire spent together with a hire, a barricade built, a Stoke or a rise), only the specific sound plays. A refusal is heard from the centre.

Nightfall, dawn, arrival and the loss of the Fire change the continuous sounds; they have no notes or chords of their own.

### Where it comes from

- The listener is the centre of the screen.
- Side follows the position on the screen; loudness falls with distance and reaches silence about one screen beyond the edge. The exact curve is tuning.
- Screen sounds and refusals are centred.

### What stays audible

Five ranks, most important first: the Torch going out and Fire being stolen; the Bearer's Moves; Shades; Followers and barricades; ambience. While sounds of a higher rank play, lower ranks are turned down. There is a limit on short sounds playing at once; beyond it the least important and farthest are dropped first.

### Control

- One setting: sound on or off. On by default. Kept in the browser apart from the Campaign and the Journey, and not erased with the Campaign. If the browser refuses to keep it, the game plays on with the default.
- The switch is a button on the title and pause screens, steered like every other button (ADR-0002: no new control during a Journey).
- Browsers allow sound only after the player's first press: sound starts with the first press on the title screen, or on the screen that offers to resume a Journey.
- Pausing or hiding the page stops the sounds of the Journey. On the pause screen and the other screens the wind goes on, quietly.
- A phone's silent switch does not silence the game (changed by the author on 2026-12-27: a silent game seemed broken). With sounds and Music both off, what other apps play is left alone.

### Chance

- Variations in sound (pitch, timing, which crow) use a random source of their own. Sound never draws from the Journey's seed, never calls the rules and never writes to the Journey.
- Everything continuous is derived from the Journey as it is now, so a Journey resumed from a dawn sounds right without anything about sound being saved.

### The crow recording

- The only audio file. CC0, short, mono, in a format every target browser decodes, with its licence and source beside it, as the fonts have theirs.
- The agent finds candidates; the author chooses by ear.
- If the file fails to load, the game plays without crows and says nothing.

### Documentation

`docs/DEVELOPMENT.md` gains: the new area in the table of folders, how to open the sound test page, the command that measures the sounds, and where a new Village's sound settings go.

## Testing Decisions

A good test here states something a player would hear ("a theft to the left of the screen is heard on the left") and checks it on what the Score returns. It never looks at how the Score or the Instruments are built.

### Seam 1 — the Score, in `npm test`

Prior art: the tests of the light of Day and Night, which check a Village's look from a Journey without a browser; `testEachVillage` and `emptyJourney` in the test helpers.

- Every kind of event either starts a sound or is on the list of silent ones.
- Side: an event left of the listener is heard on the left, right on the right, at the centre in the middle.
- Distance: nearer is louder; about one screen beyond the edge is silent.
- Cart's fire: fuller with more Load, never the reverse; broken below the warning Load; silent at zero.
- Torch: sputters when nearly out; silent while fallen; back after rising.
- Crows: possible by Day, never at Night. For each Village.
- Wind differs between Day and Night. For each Village.
- Every Village has sound settings, and Hollowmere's differ from Ashford's.
- Shades: more of a kind on one side is louder on that side; the other side is unaffected; a kind with no Shade is silent.
- Ranks: a theft keeps its loudness in a crowded Night while ambience is turned down.
- Limit: beyond it, the least important and farthest sounds are the ones dropped.
- Sound off: nothing is heard.
- A Journey stepped with the Score reading it at every step ends exactly like one stepped without.
- A Journey resumed from a saved dawn gives the same continuous sounds as the one that was never interrupted.

### Seam 2 — the real sounds, measured, on demand

A separate command, not part of `npm test`: it needs Chrome. Prior art: the windowless Chrome driven over the DevTools protocol already used for graphical checks, with no package to install. It runs in the background.

Each sound is made without being played and measured:

- It is not silent and does not distort.
- A short sound ends within its expected time; a continuous one holds its level.
- The Cart's fire is louder and deeper at a large Load than at a small one.
- Left is louder in the left channel, right in the right.
- The command prints one line per sound and fails if any check fails.

This says a sound works, not that it sounds good.

### By ear

The author, on the sound test page and then in a Journey, on a PC with headphones and on a real phone's speaker. This is the only judgement of quality, and the reason for a ticket that waits for a person.

## Out of Scope

- Music of any kind, and any note or chord marking a moment.
- Volume sliders and separate volumes.
- Voices for people.
- Recordings other than the crows, unless the author rejects a generated sound by ear; each such case is a new exception under ADR 0003.
- Sounds only one Village has.
- Sites, Weather and their sounds.
- Vibration on phones.
- Any change to the rules, the balance or the save of a Journey.

## Further Notes

- The tools cannot listen. Expect several rounds between the author's ear and the Instruments; the sound test page exists to make each round short.
- The main risk is written in `docs/CONCEPT.md`: steps, wood and blows made by code may sound false next to a realistic look.
- Left to tuning: every loudness, the distance curve, the Load and Torch levels at which the fires change, how often crows and creaks come, each Village's settings, the limit on sounds at once.
- Phone speakers barely separate left and right; the game already tells the side on the screen, so nothing is lost there.
- Changed on 2026-12-27, after the first listen (ticket 04): short sounds are CC0 recordings from the start, continuous ones stay made by code. This replaces what is said above about the crows being the only audio file and about other recordings being out of scope. See ADR 0003.
