# 02 — Sound test page and measured sounds

Status: ready-for-agent
Blocked by: 01
Spec: `.scratch/sound/spec.md`

## What to build

The two tools that stand in for the ears the agent does not have.

**The sound test page.** A development page, opened with an option after `#` like the existing ones. Every sound the game has is there with a button, short ones to play once and continuous ones to switch on and off. Controls set what a sound depends on: Load, Fire in the Torch, side, distance, Village, Day or Night. The author uses it to judge a sound in seconds without playing up to it.

**The measuring command.** One command makes every sound without playing it, in a windowless Chrome, and measures it. It is separate from `npm test` because it needs Chrome; it uses the DevTools protocol as the graphical checks already do, with no package to install, and runs in the background. It says that a sound works, not that it sounds good.

Both must pick up new sounds on their own: a sound added by a later ticket appears on the page and in the measures without touching either.

## Done when

- [ ] The page shows a button for every sound of ticket 01, and the controls change what is heard
- [ ] The page works with mouse and touch, on a PC and on a phone
- [ ] The command prints one line per sound and fails if any check fails
- [ ] For each sound it checks: not silent, not distorted; a short sound ends within its expected time; a continuous one holds its level
- [ ] It checks that a sound placed on the left is louder in the left channel, and on the right in the right
- [ ] A sound added to the game appears on the page and in the command with no change to them
- [ ] The command leaves no Chrome running behind it
- [ ] `docs/DEVELOPMENT.md` says how to open the page and how to run the command
