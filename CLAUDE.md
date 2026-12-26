# Project rules

## Language and style
- Write all docs in English.
- Branches name in English.
- UI and code in English.
- Talk to the user in Italian: simple, concise, no jargon.
- Skip the obvious. Report only what matters.
- Mark problems and deviations with an emoji (⚠️ problem, 🔀 deviation).

## Docs
- All docs go in the `docs/` folder (this `CLAUDE.md` stays in the project root).

## Questions
- If something is doubtful, unclear or contradictory, ask.
- Ask every question interactively (`AskUserQuestion` tool).
- Give pros and cons for every answer option.

## Git
- Each milestone has its own branch.

## Tests
- Warn the user before starting any test that runs longer than 5 minutes.
- Run graphical tests in the background when possible, without interrupting the main work.

## Agent skills

### Issue tracker

Specs and tickets are local markdown files under `.scratch/` (the one exception to "all docs go in `docs/`"). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels, unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. The glossary is `docs/GLOSSARY.md`, not the repo root; ADRs are in `docs/adr/`. See `docs/agents/domain.md`.
