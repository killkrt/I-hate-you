// Divine powers. Each one changes the world; the view only shows the result.

export const POWERS = {
  raise: { id: 'raise', label: 'Raise land', key: '1', rate: 7 },
  lower: { id: 'lower', label: 'Dig', key: '2', rate: -7 },
};

/**
 * Apply a power at a point for `dt` seconds.
 * @returns the changed vertex rectangle, or null if nothing changed
 */
export function applyPower(world, powerId, x, z, radius, dt) {
  const power = POWERS[powerId];
  if (!power) throw new Error(`Unknown power: ${powerId}`);
  return world.modifyHeight(x, z, radius, power.rate * dt);
}
