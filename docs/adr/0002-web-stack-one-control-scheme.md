---
status: accepted
---

# Web technology with one control scheme for PC and phone

The game must run on PC and phone from the start, so we build it for the browser (TypeScript + WebGL) and give it a single control scheme — two directions, three Move buttons, one action button — that is identical on keyboard, gamepad and touch. A design that needs more inputs than that is rejected rather than given a platform-specific variant.

## Considered Options

- **Godot or Unity.** Rejected: they would mean starting over from the web prototype, and much of the work would move into an editor where changes are harder to script, measure and test automatically. The cost we accept instead is that shader lighting must stay light enough for mobile browsers, and that store releases need a packaging step.
- **A full keyboard scheme on PC and a simplified one on phone.** Rejected: two schemes mean designing and balancing every interaction twice.
- **Tap-to-move on phone.** Rejected: it makes combat indirect and changes how the game feels compared with the keyboard version.

## Consequences

- The single action button always acts on the nearest thing; at the Cart a tap Stokes and a hold makes or breaks Camp. Anything new the player can do must fit this button or one of the three Moves.
- The Torch refills automatically near the Cart because there is no button left for it.
