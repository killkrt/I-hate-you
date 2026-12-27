# Music that follows the Journey

Status: ready-for-agent
Branch: `milestone-music`, from `milestone-sound` once that milestone is closed

Terms in capitals are defined in `docs/GLOSSARY.md`. The design is in `docs/CONCEPT.md` under *Look and sound*; the reason the Music is made by code is in `docs/adr/0004-music-is-generated-by-code.md`.

## Problem Statement

A Journey is heard but has no Music. The tension of a Night, the relief of a dawn and the slow loss of the Fire are told only by single sounds.

## Solution

One piece of dark, modern electronic music, made by code while the game runs, that changes with five things: the time of day, the Shades nearby, the Torch, the Load and the Defence. The author chose it by ear on 2026-12-27: it is **D1 · Steady pulse** in `prototype/adaptive-music/`, on the branch `prototype-adaptive-music`.

## User Stories

1. As a player, I want the Day to have only atmosphere, so that the land stays quiet.
2. As a player, I want a sparse beat to come in at dusk and go on all Night, so that I feel the Night before anything attacks.
3. As a player, I want the drums and the bass to fill as Shades come near, so that I hear the size of an attack.
4. As a player, I want everything to be muffled as my Torch goes out, so that I feel my life leaving.
5. As a player, I want the chords to be warm with a large Load and to shrink to one cold note with a small one, so that I hear how much is left.
6. As a player, I want the drums to fall apart as the Defence gives way, so that I hear that my side is losing.
7. As a player, I want the Music to dissolve at dawn, so that surviving is a relief.
8. As a player, I want to turn the Music off and keep the other sounds, so that I can tire of one without losing the other.
9. As a player, I want the title and the other screens to have a distant atmosphere, so that the game has its own air from the start.
10. As a player, I want to hear a theft and my Torch over the Music, so that it never hides what decides the Journey.
11. As a player with the sound off, I want to miss no information, so that I can play anywhere.
12. As a player on a phone, I want the Music not to slow the game down.

## Implementation Decisions

### Split

The split of the sound milestone holds: the Score decides, the Instruments make.

- The **Score** also says how the Music is now, as a few numbers read from the Journey. All the rules below live there. No browser code.
- The **Music** is made beside the Instruments, from those numbers only. It knows nothing of the rules.
- It starts from `pulse.ts`, `matter.ts` and what they use of `kit.ts` and `music.ts` in the prototype. That code is a sketch: move what D1 needs, rewrite it to the standard of `src/sound/`, leave the rest behind.
- Its chance is its own. It never draws from the Journey's seed and never writes to the Journey.

### What it follows

| What | Read from | Effect |
|---|---|---|
| Time of day | Phase and clock, with the same dusk and dawn as the wind | Harmony; the beat comes in through dusk and goes at dawn |
| Shades | The sum of their `weight`, each counting less with distance, down to nothing about one screen beyond the edge | More blows, a brighter and louder mass of synths, dread |
| Torch | Fire in the Torch | A hint of muffling before `LOW_TORCH`, then quickly down to almost nothing. While the Bearer is fallen it is wholly muffled; it opens again on rising |
| Load | The Load against `HEAVY_AT` | How many notes the chords have, and how warm they are |
| Defence | See below | Blows go missing, come late and sound broken |

- Shades met by Day bring a beat too, softer than at Night.
- New blows come in on the beat; everything else glides.

### The Defence

- It is the hit points left to Followers and barricades together, as a share of **the most they had since nightfall**. Followers who die and barricades that break are removed from the Journey, so a share of those still standing would jump back to full after a massacre.
- Hiring, building and repairing raise it.
- With no Follower and no barricade since nightfall it is full: nothing is giving way. With all of them lost it is zero.
- By Day it is full.
- The highest value is kept by the Score, not in the Journey. A Journey resumes only from a dawn, so nothing has to be saved.

### Beginning and end

- Arriving: the beat stops, the chords open fully and fade with the ending.
- Losing the Fire: the Music sinks and is gone with the last of the Cart's fire.
- Pausing or hiding the page stops the Music of the Journey.
- On the title and every other screen, pause included: only the chords and the air, distant and quiet, under the wind. No drums.

### What stays audible

The Music is below every rank of the sound milestone, ambience included in what it must not hide. It gives way when sounds of the two highest ranks play: the Torch going out, Fire being stolen, the Bearer's Moves.

### Control

Changed by the author on 2026-12-27, after hearing the Music in the game:

- Sounds and Music are independent: each has a switch and a volume of its own, and neither changes the other.
- During a Journey, two buttons on the screen beside the one for pause turn them on and off.
- A `Sound` screen, reached from pause and from both title screens, has the switches and the volumes. The Music is heard there, so that its volume is chosen by ear.
- Both on by default, the sounds at 50% and the Music at 100%. Kept in the browser, and not erased with the Campaign.

### Weight

- The blows, the cloud and the room are computed once, about 0.3 seconds on the author's Mac. It must not freeze the title screen or the first press: do it in pieces, or before it is needed.
- No library and no audio file.

## Testing Decisions

Seam 1, the Score, in `npm test`. Each states something a player would hear:

- No beat by Day without Shades; a beat all Night. For each Village.
- More Shades, or nearer ones, never make the Music calmer; one beyond hearing changes nothing.
- The Torch muffles more as it burns down, wholly while fallen, not at all when full.
- More Load is never colder.
- Defence: full with nobody; falls when a Follower is hurt, dies, or a barricade breaks; does not rise when the dead are removed; rises on building; zero when all are lost; full by Day.
- Music off silences only the Music; sounds off silences only the sounds.
- A Journey stepped with the Score reading it ends exactly like one stepped without.

Seam 2, `npm run sounds`: the Music at each of the prototype's moments is not silent, does not distort, is louder in a battle than by Day, and has almost nothing above 1 kHz with the Torch nearly out.

By ear: the author, on the sound test page and in a Journey, on a PC and on a phone.

## Out of Scope

- A lead or any melody in front: the author heard one and left it out.
- Music of its own for a Village, a Shade or a moment.
- Any change to the rules, the balance or the save of a Journey.

## Further Notes

- The tools cannot listen. Expect rounds between the author's ear and the Music.
- Not heard yet on a phone: small speakers lose most of the kick and the sub, and the weight on a phone's processor is unknown. Ticket 01 is there to find out early.
- Left to tuning: every loudness, the distance at which Shades count, how much the Music gives way.
