# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`docs/GLOSSARY.md`**: the project's vocabulary.
- **`docs/CONCEPT.md`**: the agreed game design, its open risks and the build order. Read it before designing anything.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.

## File structure

This is a single-context repo. All docs live in `docs/`, the glossary included:

```
/
├── CLAUDE.md
├── docs/
│   ├── GLOSSARY.md
│   ├── CONCEPT.md
│   ├── DEVELOPMENT.md
│   ├── adr/
│   └── agents/
└── src/
```

When a skill says `GLOSSARY.md` or "the glossary at the repo root", it means `docs/GLOSSARY.md`. Update that file; never create a `GLOSSARY.md` at the root.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `docs/GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0001 (fire is the only resource), but worth reopening because…_
