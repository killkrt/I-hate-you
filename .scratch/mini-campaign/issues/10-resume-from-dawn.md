# 10 — Resume a Journey from its last dawn

Status: ready-for-agent
Blocked by: 03
Spec: `.scratch/mini-campaign/spec.md`

## What to build

The Journey is saved when it starts and at every dawn, and the save is cleared when it ends or is given up. Opening the game with a saved Journey offers to continue it. A Journey saved by a version with different rules is dropped, while the Campaign is kept.

## Done when

- [ ] Closing the page at Night and coming back resumes from that Day's dawn
- [ ] A test shows that a resumed Journey continues exactly like one never interrupted, given the same input
- [ ] After arriving or losing there is nothing to resume
- [ ] A damaged or outdated Journey is dropped without touching the Campaign
- [ ] Improvements and the Companion are those the Journey started with
