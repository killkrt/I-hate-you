import { CFG } from './config.ts';
import type { Journey, LossCause } from './types.ts';

// The only places where Fire enters or leaves a Journey. Everything else goes
// through here, so gathered = Load + Torch + losses always holds.

export function gain(j: Journey, fire: number, x: number): void {
  j.load += fire;
  j.gathered += fire;
  j.events.push({ type: 'gain', x, fire });
}

// Below these the player is warned, by the HUD, the pictures and the sound alike. They change
// nothing in a Journey, so they are not in CFG: a saved one does not depend on them.
export const LOW_LOAD = 8;
export const LOW_TORCH = CFG.TORCH_MAX * 0.3;

/** A choice of the player's. Never allowed to put the Fire out. */
export function spend(j: Journey, fire: number, cause: LossCause, x: number): boolean {
  if (!canSpend(j, fire)) {
    j.events.push({ type: 'refused', reason: 'load' });
    return false;
  }
  j.load -= fire;
  j.losses[cause] += fire;
  j.events.push({ type: 'spend', x, fire });
  return true;
}
export const canSpend = (j: Journey, fire: number): boolean => j.load - fire >= 1;

/** Fire taken from the Cart by a Shade. This is what ends a Journey. */
export function steal(j: Journey, fire: number): number {
  const taken = Math.min(fire, j.load);
  j.load -= taken;
  j.losses.stolen += taken;
  j.events.push({ type: 'steal', x: j.cart.x, fire: taken });
  if (j.load <= 1e-6) {
    j.load = 0;
    j.outcome = 'lost';
    j.events.push({ type: 'lost' });
  }
  return taken;
}

export function burnTorch(j: Journey, fire: number, cause: LossCause): void {
  const burnt = Math.min(fire, j.bearer.torch);
  j.bearer.torch -= burnt;
  j.losses[cause] += burnt;
  if (j.bearer.torch < 1e-6) j.bearer.torch = 0;
}

/** What the Rain takes from the Cart. Never the last Fire, so it cannot end a Journey by itself. */
export function rainOnLoad(j: Journey, fire: number): void {
  const taken = Math.max(0, Math.min(fire, j.load - 1));
  j.load -= taken;
  j.losses.rain += taken;
}

export function refillTorch(j: Journey, wanted: number): void {
  const moved = Math.max(0, Math.min(wanted, j.load - 1)); // the last Fire stays on the Cart
  j.load -= moved;
  j.bearer.torch += moved;
}

/** A Shade's blow lands on the Torch, because the Bearer has no other life. */
export function strikeBearer(j: Journey, fire: number): void {
  if (j.bearer.mercy > 0 || fire <= 0) return;
  j.bearer.mercy = CFG.STRUCK_MERCY;
  burnTorch(j, fire, 'struck');
  j.events.push({ type: 'struck', x: j.bearer.x });
}
