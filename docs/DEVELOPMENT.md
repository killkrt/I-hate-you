# Development

Terms in capitals are defined in [GLOSSARY.md](GLOSSARY.md). The design is in [CONCEPT.md](CONCEPT.md).

## Commands

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning (Node 24 or later) |
| `npm run dev` | Play on this computer |
| `npm run phone` | Same, and prints the address to open on a phone on the same Wi-Fi. Stop `npm run dev` first: only one of the two can run at a time |
| `npm test` | Tests of the rules, of the balance report, of the light of Day and Night, of what is heard and of how sounds are measured |
| `npm run check` | Type check |
| `npm run balance` | Plays many Journeys to Ashford with scripted players and prints how they went |
| `npm run balance -- hollowmere 100` | The same for another Village, with 100 Journeys per player |
| `npm run balance -- hollowmere barricades torch` | The same with some Improvements already bought |
| `npm run balance -- hollowmere slinger` | The same with a Slinger as the Companion |
| `npm run balance -- hollowmere lamplighters` | The same with Lamplighters among the Wanderers, and how often they survive a Night |
| `npm run sounds` | Makes every sound without playing it, in a windowless Chrome, and measures it. Needs Chrome |
| `npm run build` | Production build in `dist/` |
| `npm run art` | Makes all the pictures again; needs Blender 5. Only for changing the art: the pictures are in the repository |
| `npm run art -- cart rock0` | Makes only these pictures again |

## Publishing

Every push to `main` runs the tests, builds the game and publishes it at <https://killkrt.github.io/I-hate-you/> (`.github/workflows/pages.yml`). It can also be started by hand from the *Actions* tab on GitHub.

The pause screen says which version is being played: the number in `package.json`, raised by hand, and the commit it was built from. With `npm run dev` it says *development* instead of the commit.

This needs two settings on GitHub: *General → Default branch* set to `main`, and *Pages → Source* set to *GitHub Actions*.

## How the code is split

| Folder | Role |
|---|---|
| `src/sim/` | The rules. No graphics, no browser, fixed steps of 1/60 s, seeded randomness: same seed and same input give the same Journey |
| `src/render/` | Draws a Journey. Reads the simulation, never changes it |
| `src/sound/` | Makes a Journey heard. Reads the simulation, never changes it |
| `src/art/` | The pictures, made by `tools/art/`. Do not edit them by hand |
| `src/ui/` | Controls (keyboard, touch, gamepad), HUD and screens |
| `src/save.ts` | Keeps the Campaign, the Journey in progress and the player's sound settings in the browser |
| `tools/` | Scripted players and the balance report |
| `tools/sound/` | The sound test page and the command that measures the sounds |
| `tools/art/` | Models of everything that is drawn, as Python scripts for Blender |
| `prototype/` | Throwaway prototypes, kept for reference. `prototype/village-music/` is the page to hear the Song of each Village at chosen moments, or through a whole Night, played by the game's own Instruments: run `npm run dev` and open <http://localhost:5173/prototype/village-music/> |

- A Village's own numbers are in `src/sim/villages.ts`: starting Load, Ember drops, Nights and their Shades, and its Road. Every number that is the same everywhere is in `src/sim/config.ts`.
- Fire enters or leaves a Journey only through `src/sim/fire.ts` and a Fall, and every loss is recorded with its cause. A test checks that gathered Fire always equals Load + Torch + losses.
- The simulation reports what happened as events; graphics and sound react to them.
- The rules of the Campaign are in `src/sim/campaign.ts`: which Villages are open, best results, purchases, Fire to spend, the choice of the Companion. It only holds the best results, the Improvements owned and the last Companion chosen; everything else is computed from them.
- The Improvements and what they do are in `src/sim/improvements.ts`; their prices and numbers are in `src/sim/config.ts`. A Journey copies the ones owned when it starts, so read them from the Journey (`torchSize`, `barricadeHp`, `climbDrag`, `throwDamage`), never from the Campaign. One that is not on sale from the start is named in `SOLD_AFTER`, in `src/sim/campaign.ts`, with the Village that has to be relit first.
- What a Hurler does is in `hurls` and `updateStones`, in `src/sim/shades.ts`; its numbers are in `HURL` and `SHADES.hurler`, in `src/sim/config.ts`. A stone keeps the place it was aimed at and whom it was aimed at, by name (`StoneTarget`), so that it can be saved.
- When it rains is in `src/sim/rain.ts`: `rainsOf` settles the moments as the Journey starts, with a chance of their own, and they are kept in `Journey.rains`. Every number of the Rain is in `RAIN`, in `src/sim/config.ts`; `rains`, in `src/sim/villages.ts`, says whether a Village has it. What it takes is a loss of its own, `rain`: for the Torch, only what burns beyond the usual.
- Where the Shelters stand is in `shelters`, in each Village's Road; how far they reach is `RAIN.SHELTER`, in `src/sim/config.ts`. `rainsOn` says whether the Rain falls on a place: ask it apart for the Cart and for the Bearer. Where there are Shelters, the balance report also says what stopping there is worth. How they are drawn is under *Changing the art*.
- The kinds of Followers are listed once, as `FOLLOWER_KINDS` in `src/sim/followers.ts`. A kind that needs an Improvement is named in `KIND_NEEDS`, beside it. Wanderers, the choice of the Companion and the save use `availableKinds`, which leaves out what the player cannot have yet.
- Where it is light is decided in `src/sim/light.ts`: `inLight` is where the Torch does not burn down, `inLamplight` where Shades are slowed and hurt more. The reach and the strength of a Lamplighter's light are in `LAMPLIGHT`, in `src/sim/config.ts`; the scene draws it as wide as it reaches.
- Whatever a save contains, the game starts: results, Improvements and a Companion that make no sense are dropped, and if the browser refuses to save, the Campaign screen says so.
- The Journey in progress is saved apart from the Campaign, when it starts and at every dawn, and is dropped when it ends or is given up. It is saved whole, so anything added to `Journey` must survive `JSON.stringify`: no `Map`, no `Infinity`, no object that is reached from two places and changed later. If the browser refuses to save only the Journey, a message says so during play; if it refuses everything, the Campaign screen does.
- A saved Journey is dropped if it is damaged or if the rules have changed since. New numbers, Villages, Improvements and fields of `Journey` are noticed on their own. When only the code of the rules changes, raise `RULES_VERSION` in `src/save.ts`.
- On a screen, arrows or the gamepad's cross choose a button, Enter or A presses it, Escape or B goes back; on a slider, left and right move it. `Screens.show`, in `src/ui/hud.ts`, does this for every screen; where going back makes sense, tell it what that means.
- The pictures of the Improvements on the Campaign screen are not files: `src/render/previews.ts` stages a moment for each one, and the Scene photographs it once, before the first frame. They follow the art and the light of the game by themselves. A new Improvement needs an entry there, or `npm run check` complains.
- The Chronicle, on the last screen, is in two parts: `src/sim/chronicle.ts` takes note of the Journey at every step, reading only its Load and its events, and `src/ui/chronicle.ts` draws it. No rule reads it. A new `LossCause` or kind of Shade needs its name in `src/ui/chronicle.ts`; for a kind of Shade the type check says so.
- The button for the full screen is `offerFullScreen`, in `src/ui/hud.ts`. It is one button for every screen and for a Journey, and it stays hidden where the browser has no full screen for a page, as on an iPhone. Chrome without a window refuses the full screen to any page, so try it in a real one.
- A rule that holds everywhere is tested once per Village: write it with `testEachVillage`, in `test/helpers.ts`.

## How a Journey is heard

The wind and the refill of the Torch are made by code while the game runs; the Rain, the two fires, the Cart's wheels, the Shades and every short sound are CC0 recordings ([ADR 0003](adr/0003-sound-is-generated-by-code.md)).

- `src/sound/score.ts` is the Score: it decides what should be heard. Given the Journey, the events of the step and the listener (the centre of the screen and how wide the screen is), it returns the short sounds to start, each with its side, loudness and pitch, and how every continuous sound is now: its level, its side, how full it is (`body`), how much it comes and goes in gasps (`broken`) how fast it goes (`pace`) and how close it is (`near`: what is far is dull). It has no browser code, so `npm test` checks it.
- `src/sound/instruments.ts` has the Instruments: they make what the Score describes, with the browser's Web Audio and no library. No rule of the game lives there, only how each sound is made.
- Sound reads the Journey and never changes it: it never calls a rule that does and never draws from the Journey's seed. What varies from one sound to the next comes from a chance of the Score's own. A test plays a whole Journey with and without the Score and checks that both end the same.
- Every sound is named once, in `SHORT_SOUNDS` or `CONTINUOUS_SOUNDS` in the Score. A new one needs its name there, how it is made in `SHORT` or `CONTINUOUS` in the Instruments (the type check says so if it is missing), and, for a short one, the event that starts it in `SOUND_OF`, or in `soundFor` when the event sounds different from one time to the next, as the blow of a Guard and the shot of a Slinger do. One that answers the player on a screen goes in `SCREEN_SOUNDS`. A short sound that comes by itself, such as a creaking tree, goes in `BY_CHANCE` instead: its moments are drawn from the Score's own chance, never at regular intervals. One that is never heard at Night, as the crows, is in `ONLY_BY_DAY` too. The steps of the Bearer have no event either: the Score starts one every so much of the Road walked, in time with the walk that is drawn. Nor has what the Torch says of itself: see below.
- The recordings are in `src/sound/recordings/`, with their sources and licence in `CC0.txt`: a new one is added there. A short sound lists its takes in `SHORT`, and they are played in turn, so that a sound is not the same twice in a row. The game downloads them when it opens; one that is not ready, or cannot be had, is simply not heard.
- Every kind of event either starts a sound or is in `SILENT_EVENTS`, in the Score, with the reason why it is silent; a test checks it.
- What kills is heard only as the death, not as a hit too, for Shades and for Followers. When the same thing happens to many Shades at once, as when dawn burns them all, one sound is heard on each side.
- A stone is heard twice: as it leaves the hand, from the side of the Hurler (`stoneFlies`), and as what it lands on (`stoneLands` says which: wood, a person or the ground). The usual blow on a barricade or a Follower is not heard on top of it (`isBlowOf`); what breaks, who dies and a Bearer who loses Fire are.
- Shades never have one voice each. Every kind has two continuous sounds, one for each side of the screen (`prowlerLeft`, `prowlerRight` and so on): louder with how many there are and above all how near, dull when far, fuller when they are many. They fade with distance much faster than anything else (`SHADE_FALL_OFF`), so that many far away do not sound like one that is near. What they are played from is in `LOOPS`, in the Instruments. A hidden Lurker is not a Shade yet, so nothing is heard of it until it wakes.
- The wheels go as fast as the Cart does, uphill and while Stoked too, and are silent whenever it stands still.
- A sound is heard from the side of the screen where it happens, and fainter with distance, down to nothing about one screen beyond the edge. How far to one side the edge of the screen is, and the curve of distance, are at the top of the Score; the Instruments place a sound where the Score says.
- What makes each Village sound different is in `src/sound/places.ts`: how strong, how dark and how gusty its wind is by Day and at Night, and how often, how loud and how low what comes by itself is heard. A new Village needs an entry there; the type check says so if it is missing. The sounds are the same everywhere, only these settings change.
- Nightfall and dawn have no sound of their own: they are heard in the wind, and in the crows, which fall silent for the whole Night. It darkens through dusk, drops to almost nothing just after nightfall and comes back as the wind of Night; at dawn it swells, then settles into the wind of Day. How long this takes is at the top of the Score.
- The Rain is part of the ambience. It is heard only while it falls, coming in and going out little by little (`RAIN`, in the Score): in the warning it is silent, as no drop is seen then. What announces it is the wind, whatever the Village and the time of day: it rises at once when the warning begins, goes on rising until the Rain falls, gives way to it and settles afterwards (`GALE`). Like everything of the Journey but its wind, the Rain is not heard under a screen.
- The Cart's fire follows the Load and the Torch follows its own Fire. Both break below the levels at which the screen warns too: `LOW_LOAD` and `LOW_TORCH`, in `src/sim/fire.ts`. The Torch is always the louder of the two. The Torch is a recording of a real one, always the same but for a filter that takes away more and more of its high part as it burns down, so that how bright it is tells how much is left; below its warning it gets louder instead of fainter and gasps (`torchLow`), faster and faster. The Cart's fire is heard in full wherever its light spares the Torch; beyond that it fades and dulls, down to nothing (`HEARTH`). Beside the Cart the refill is heard for as long as it lasts, and its end too (`torchFull`), unless next to nothing was missing. The arrival and the loss of the Fire have no sound of their own: the Cart's fire flares or goes silent.
- Every sound has a rank, from 1 to 5: what decides the Journey (a theft, the Torch going out), the Bearer's Moves, the Shades, the Caravan, the ambience. While a sound plays, the ranks below its own are turned down at once, and come back little by little: how much of each is left is in `LEAVES`, in the Score, and how fast they come back in `BACK_IN`. A far or faint sound turns the others down less, except in the first rank. Of the continuous sounds only the Shades do so: the fires and the wheels are nearly always there. An ending and the screens are heard whole.
- At most `MOST_AT_ONCE` short sounds play together. Beyond that the least important are dropped, then the faintest, which are the farthest, then the oldest, even if they had already started.
- The rank of a new sound, and for a short one the seconds within which it ends, go in `SHORT` or `CONTINUOUS` in the Score; the type check says so if they are missing.
- Fire spent has no sound, because it always comes with what it was spent on, and that is what is heard. A theft carries farther than any other sound (`FALL_OFF_OF`, in the Score), so that it is noticed off the screen.
- A whole Journey is heard only while it is played out, the seconds of its ending included. Under every screen, the pause included, only its wind goes on, at half its strength, with the Music as a distant atmosphere without a beat (`onScreen`, in the Score, with `UNDER_SCREENS` and `MUSIC_UNDER_SCREENS`); while the page is hidden the game plays `silence()`. `listen`, in `src/main.ts`, chooses among the three, and cuts the short sounds of the Journey still going when it stops being heard.
- The clock of a Journey stops when it ends, so `listen` tells the Score how much of the ending has passed. From that the Music opens and fades on arrival, or sinks when the Fire is lost (`FAREWELL` and `SINKS`, in the Score), and is gone before the next screen.
- The answers of the screens are the short sounds in `SCREEN_SOUNDS`: moving to another button, pressing one, going back, buying an Improvement and not having the Fire for it. They come from the centre and are kept quiet. `Screens`, in `src/ui/hud.ts`, reports them from the few places where keyboard, gamepad and touch all end up, so a new screen has them at once. A button is heard as a press; what it does can return another sound instead.
- An Improvement that costs too much can still be reached and pressed, so that the refusal is heard: it is `aria-disabled`, not `disabled`.
- The Music is made by code ([ADR 0004](adr/0004-music-is-generated-by-code.md)), from a few numbers in which the Score says how it is now (`Mood`), and it knows nothing of the rules. Each Village has a Song of its own, named in `src/sound/places.ts`: `pulse`, `embers`, `beacon`. What the last two share (clock, drums, room, echo, and what the Journey does to them) is in `src/sound/music.ts`; `pulse`, the first the game had, does it all by itself and is kept as it was; the synths, chords and patterns of each are in `src/sound/songs/`. `src/sound/matter.ts` computes the blows, the textures and the room of a Song once (those of `pulse` are in `pulse-matter.ts`), in a worker (`matter-worker.ts`), when a Journey first needs it, so that the game never waits for them. When the Village changes, one Song fades while the next begins (`prepare`, in the Instruments). To add a Song, name it in `SONGS`: the type check says what is missing. No high plucks and no melody in front: the author heard and rejected them.
- The Music gives way as a rank does: while a sound of the first two ranks plays, only `music` in `LEAVES` is left of it. The Shades and the Caravan do not turn it down.
- The Defence is heard in the Music: its drums fall apart as Followers and barricades give way (`crumble`, in the Score; `FALLEN`, in `src/sound/music.ts`, says what happens to the blows). It is counted against the most there was since nightfall. The dead and the broken are gone from the Journey, so the Score remembers that number itself, with the Music off too. Nothing of it is saved, because a Journey resumes only from a dawn.
- The player decides about the sounds and the Music each on its own, as a switch and a volume (`src/sound/settings.ts`). The switches are `on` in the Score, which leaves out what is off; the volumes are the two channels of the Instruments (`mix`), apart from how loud the Score wants each sound. Both are on the Sound screen, reached from pause and from both title screens, and the switches are also beside the button for pause; all of them end up in `changeSound`, in `src/main.ts`. While that screen is open the Music of the Journey is heard, to choose its volume by ear. `SoundSave`, in `src/save.ts`, keeps it all apart from the Campaign and the Journey, so erasing the Campaign leaves it as it is. If the browser refuses to keep it, it holds until the page is closed.
- Browsers allow sound only after a press, so it starts with the player's first one, on the title screen or on the screen that offers to resume a Journey: that press itself may not be heard. Where the browser gives no sound, or its sound fails, the game plays on in silence.
- An iPhone in silent mode silences what a page makes with Web Audio, in every browser, because they all use WebKit. The Speakers ask for a `playback` audio session, so that the game is heard all the same; it stops what other apps play, so it is given back when sounds and Music are both off. While the page is hidden the whole context is suspended.

### Judging a sound

The tools cannot listen. Two of them stand in for ears: a page to hear each sound on its own, and a command that says whether each sound at least works.

- The sound test page: run `npm run dev` and open <http://localhost:5173/#sound>. If the game is already open in that tab, reload after adding `#sound`. The game does not start; the page is not part of the production build.
- Every sound has a button there: a short one plays once, a continuous one is switched on and off. The controls set what a sound depends on: side and distance from the centre of the screen (0.5 screens is the edge), Load, Fire in the Torch, how much of the Defence is left, how many Shades of each kind there are on each side, Village, Day or Night and the time of day, the sky (dry, the end of the warning of a Rain, or the Rain itself), whether the Cart is Stoked, and whether the Journey is under way, arrived or lost. The page also shows what the Score says of what was just played.
- *Music* switches the Music on: the Song of the Village chosen there. It follows the time of day, the Load, the Torch, the Shades and the Defence, which counts at Night only. It does not give way there: that is heard in a Journey.
- *Burn the Torch down* switches the Torch on and empties it in 20 seconds.
- *Let a Rain come and go* plays the wind and the Rain of a whole Rain in Hollowmere, from the start of its warning, as long as in a Journey: a little more than a minute.
- To change a recording the game plays, put its files in `src/sound/recordings/`, name them in `SHORT` or `LOOPS`, in the Instruments, and write where they come from in its `CC0.txt`.
- A control changes a sound only once the Score reads what it sets. Side and distance change the short sounds, the wheels and the Cart's fire, which the Load changes too; distance also changes the Shades, which are always on both sides; Fire in the Torch changes the Torch and its refill, which is silent when the Torch is full; Village, Day or Night and the sky change the wind, and Village the creaking trees and the crows, which are silent at Night. To hear nightfall or dawn in a Journey, play up to it: <http://localhost:5173/#village=ashford&bot=skilled&skip=60>, or `skip=175` for dawn.
- `npm run sounds` measures its parts side by side, each in a page of its own (`PARTS`, in `tools/sound/measure.ts`). It gives up after two minutes, which can happen when the computer is busy with something else.
- It prints one line per sound and fails if any of them does not work:

```
ok    strike       peak 0.42, ends at 0.19 s, left on the left, right on the right
ok    wind         peak 0.18, holds its level: 0.022 to 0.044
```

- For every sound it checks that it is not silent and does not distort (a peak above 1). A short sound must end within the time the Score gives it (`lasts`); a continuous one must hold its level: once it has come up, its quietest second is at least a quarter of its loudest. A sound the Score gives a side to is made at both edges of the screen, and must be louder on the left at the left edge and on the right at the right one. A sound that follows the Load is also made with a small Load and with a large one, and must be louder and deeper with the large one. The Shades of one side are made on that side only. A sound that changes with the Village, the Night, the Rain or the number of Shades is made as it is in each of them, and must work everywhere, except where the Score itself says it is silent.
- The Song of each Village is made at the moments the author chose the Music on (`musicMoments`, in `tools/sound/stage.ts`). It must not be silent nor distort, must be louder in a battle than on a quiet Day, and must have almost nothing above 1 kHz with the Torch nearly out.
- Then it plays the most crowded Night of each Village, under a dry sky and, where it can rain, under the Rain and in its warning too, among a few Journeys of the scripted players, with Fire stolen at its worst moment and the Torch almost out just after (`tools/sound/night.ts`). Where Hurlers are part of the waves, stones fly and land all through it. Each time, the theft and the gasps of the Torch must be louder than everything else together, leaving out what is low, and the whole must stay below `UNBENT`, in the Instruments: up to there the sounds together come out exactly as they are.
- It says that a sound works, not that it sounds good. It is not part of `npm test` because it needs Chrome, found where it is usually installed, or where `CHROME=/path/to/chrome` says. It takes a few seconds, installs nothing, and stops its Chrome however it ends.
- Neither tool knows a rule of the game or a list of sounds. `tools/sound/stage.ts` sets a Journey as asked and has the Score read it; the game's own Instruments make what the Score says. So a sound added to `SHORT_SOUNDS` or `CONTINUOUS_SOUNDS` is on the page and among the measures at once.
- What makes a sound work is in `tools/sound/measures.ts`, and `npm test` checks it on samples made by hand. If a new short sound is started by an event of a kind that is not in `EVENTS`, in `tools/sound/stage.ts`, a test says so.

## How a frame is drawn

1. `scene.ts` lists every sprite of the frame, from far to near, together with lights and flames.
2. The graphics card draws them without light into three pictures: colour, relief (which way each pixel faces) and air (mist, glow, wetness).
3. A small picture collects shadows and fog, which are soft anyway.
4. One shader puts it all together at screen resolution: sky, moon, light, mist, flames and smoke.
5. Sparks, smoke, steam, the drops of the Rain, numbers and signs go on top.

Small screens load the pictures at half size. If the game stays under 48 fps, it lowers its own resolution.

## Changing the art

- `people.py` has the Bearer, the Followers and the Shades; `props.py` the Cart, trees and the Village; `land.py` the ground, the hills, the castle, the viaduct, the arch that is Hollowmere's Shelter, and the mountains, the cairns, the dead beacon and the overhanging rock of Cairnwick; `kit.py` what they share.
- Every file ends with the list of its sprites. A new entry there becomes available in the game as `sprite('name')`.
- Things face right and stand on (0, 0). One Blender unit is one unit of the game.
- A material with `glow` becomes a separate picture, `nameGlow`, so that the game can light it up or put it out. Its `mid` colour is what is seen when it is out, black for none.
- The Lamplighter carries its light in `lamplighter0` and `lamplighterWalk`: the glow is the glass of the lantern, and the point `flame` is where its light comes from.
- Which picture a Village has for its Shelters is `shelter`, in `src/render/places.ts`: `far` is drawn before the ground, which hides its feet; `near`, if there is any, in front of whoever passes; `roof` is where the drops end. Every other one along a Road is mirrored.
- Hollowmere's arch is three pictures, so that whoever passes is drawn between its two sides: `archFar`, the whole far side; `archNear`, the one pier of the near side that still stands; `archStump`, the fallen one. When someone is behind the near pier, its lower part lets them through (`open`, in `src/render/batch.ts`).
- Cairnwick's overhanging rock is one picture, `overhang`: it stands behind the Road and nothing of it is in front, so it never hides anyone. Its underside rises towards the viewer, or it would not be seen, nor take the light of the flames below. The sky shows under its free end, so that it is read as a roof from far away.
- A Shelter is drawn as wide as it reaches: `half` of `ARCH` and of `OVERHANG`, in `land.py`, goes with `RAIN.SHELTER`, and a test checks the pictures. `deck` of the first and `top` of the second go with `roof`.
- What makes each Village's Road look different is in `src/render/places.ts`: the skies a Day can have and the order they come in, dusk and Night, fog, moon, hills, how many of the trees are pines, the Shelters, and the landmark, the one picture on the horizon that no other Village has. A new Village needs an entry there. `bare` makes a land of stone, as in Cairnwick: few trees, stones and cairns along the Road, and earth and grass in the colours of stone, which the `SPRITE` shader gives them, so no other picture of the ground is needed. A Lurker hides there behind a rock, as a bush would give it away. Cairnwick's beacon stands over the pass because the `x` of its landmark is the pass (1600) times its `parallax`: change them together. `src/render/look.ts` only blends these colours through the Day and the Night, closes the sky for a Rain and says how thick its drops fall (`dropsOf`), how near it has come in the distance (`farOf`), when lightning strikes (`boltOf`), how hard its wind blows (`windOf`) and how wet the Road is (`wetOf`).
- On a steep Road the view goes below the lower edge of the nearest hills and of the ground: there `src/render/backdrop.ts` draws the same picture again, upside down. After changing a Road, look at its steepest climb and descent, on a view as wide as a phone's.
- No picture is made for the Rain: the drops, where they land and the steam of the Cart's fire are drawn by `src/render/scene.ts`, each in the light of the flames around it (`reaching`, in `src/render/gpu.ts`); the wet Road, the front of the Rain in the distance and the lightning are in the `LIGHT` shader. The wind bends drops, flames and smoke. With all of these at 0 a frame comes out as if there were no Rain, save for the rounding of the graphics card, and it must stay so: Ashford depends on it.
- Whether the Rain is burning the Torch down is shown by `soaked` and `spared`, in `src/render/scene.ts`: steam and a trembling flame, or the dome (`AURA`) where the drops go out. They follow the same conditions as `updateBearer`, in `src/sim/bearer.ts`: change them together.
- The sign of a coming Rain is `#rain`, in the HUD; how long it stays is `SIGN`, in `src/sim/rain.ts`. No drop falls in the warning: on the screen a drop means that the Rain takes Fire.
- `npm test` checks that every Village's Day is bright and has no moon.
- The lettering is Cinzel for titles and buttons and EB Garamond for everything else, numbers in the scene included. The two files are in `src/ui/fonts/`, each beside its licence (SIL Open Font License), and hold Latin letters only. They are named once, at the top of `src/ui/style.css`.
- Movements are functions of time in `people.py`, listed with `cycle` (repeats) or `action` (runs once) and a number of frames. The game plays however many frames it finds; when lowering a number, delete the frames left over in `node_modules/.cache/art`.
- The Hurler has three movements: `hurler` (it walks), `hurlerRaise` (its arm goes back) and `hurlerThrow`. The first picture of `hurlerRaise` is also the Hurler standing, and the end of `hurlerThrow`, there and back, is how it steals. How long they last is in `HURLER`, in `src/render/scene.ts`: `raiseTime` must stay below `HURL.windup`, so that the arm is seen waiting before the stone leaves.
- The stone is a picture of its own, `stone0`. While the Hurler holds it, it is drawn on the point `hand` of the picture. The Hurler gets paler as its arm goes back (`paleness`), or it could not be seen in the dark.
- All the pictures are packed into one, 4096 wide, and it should stay below 4096 in height too, the most that some devices can load: `npm run art` prints its size. It is now 3896 tall.
- How long the Followers' blows last is in `FIGHT`, in `src/render/scene.ts`. A kind that does not fight, such as the Lamplighter, is not there.

## Tuning

Try a number without editing the code:

```
npm run balance -- hollowmere 100 STRIKE.cost=0.3 hollowmere.emberDrop=0.2 hollowmere.nights.2.to=6
```

- The words can come in any order. A Village's name chooses the Village; without one it is Ashford. An Improvement's name (`barricades`, `torch`, `lamplighters`, `companion`, `wheels`, `throw`) plays with it; without any, none is owned. A Follower's kind (`guard`, `slinger`, `lamplighter`) plays with that Companion, every Improvement it needs included; `companion` alone means a Guard.
- A Village's own numbers start with its name; lists count from 0, so `nights.2` is the third Night.
- With Lamplighters, each player that has any gets a line more: how many of those with the Caravan at nightfall are alive at dawn. Those of a Night in which the Fire goes out are counted apart.
- The Rain has a column only for a Village where it falls.
- Minutes, nights and delivered describe the Journeys that arrive; the other columns are averages over all of them.
- 100 Journeys can be 5 to 10 points off in the arrivals; use 400 to compare two settings.
- The scripted players are in `tools/bot.ts`. They decide only a few times per second, so they cannot aim closer than half a step: `goTo` allows for that, otherwise they walk back and forth for ever. After changing them, measure everything again.
- The report ends with what the Camp site is worth: every Night of the average player is played again, with the same Caravan, on the highest ground of the Road and in its deepest Hollow.

During development the page accepts options after `#`, for example `#village=hollowmere&seed=1&bot=skilled&skip=120&speed=4&rain=130&hurler=20&improvements=torch,companion&companion=slinger`. `village` starts a Journey there at once, even if the Campaign has not opened it yet; `bot` lets a scripted player play, `skip` jumps ahead by that many seconds; `rain` has a single Rain start to fall at that second of every Journey, in Ashford too, in place of its own ones, with the warning in the 20 seconds before; `hurler` brings a Hurler from a random side at that second of every Night, in any Village: it takes about 10 seconds more to reach its place; `improvements` replaces the ones owned, without buying them, and `companion` the one chosen; a kind whose Improvement is not in the list becomes a Guard. Journeys played this way are saved like any other, and take the place of the one in progress. `#sound` alone opens the sound test page instead of the game (see *Judging a sound*).
