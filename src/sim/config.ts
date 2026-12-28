// Every number that is the same on every Journey; what changes from Village to
// Village is in villages.ts. Distances are world units (a person is
// about 24 tall), times are seconds, and every cost or loss is an amount of Fire.

export const DT = 1 / 60; // the simulation always advances by this step

export const CFG = {
  DAY: 90,
  NIGHT: 100,
  LAST_WAVE_BEFORE_DAWN: 14,

  // ---- Cart
  CART_SPEED_LIGHT: 10,
  CART_SPEED_HEAVY: 7.3,
  HEAVY_AT: 60, // Load at which the Cart is as slow as it gets
  UP_BASE: 0.8, // climbing: speed x (1 - slope * (UP_BASE + UP_LOAD * load))
  UP_LOAD: 2.0,
  UP_BETTER: 0.6, // with Better wheels a climb takes this share of the speed it usually takes
  DOWN: 1.2,
  MIN_CLIMB: 0.3,
  STOKE_COST: 2,
  STOKE_BOOST: 4,
  STOKE_TIME: 10,

  // ---- light
  LIGHT_BASE: 72,
  LIGHT_PER_FIRE: 0.85,
  LIGHT_HILL: 1.4, // extra radius per pixel the Cart stands above its surroundings
  HILL_SPAN: 98, // how far around "its surroundings" reach

  // ---- Bearer
  BEARER_SPEED: 47,
  TORCH_MAX: 8,
  TORCH_LARGER: 11, // the same, with the larger Torch
  TORCH_REFILL: 2, // Fire per second, taken from the Load
  TORCH_REFILL_RANGE: 36,
  TORCH_DARK_DRAIN: 0.12, // Fire per second outside every light
  STRUCK_MERCY: 0.6, // seconds during which the Bearer cannot be struck again
  FALL_TIME: 3.5,
  FALL_COST: 3, // lost with a Fall
  FALL_TORCH: 3, // taken from the Load to light the Torch again

  STRIKE: { cost: 0.15, damage: 10, cooldown: 0.4, range: 24, targets: 2 },
  BURST: { cost: 1.2, damage: 25, cooldown: 1.2, range: 48 },
  THROW: { cost: 0.8, damage: 25, stronger: 40, cooldown: 0.7, range: 170, speed: 190, splash: 10 }, // stronger: the damage, once bought: enough for a Hurler

  // ---- the action button
  REACH: 16,
  CART_REACH: 24,
  STOKE_TAP: 0.35, // released sooner than this at the Cart: Stoke
  CAMP_HOLD: 0.8, // held this long at the Cart: make or break Camp
  HIRE_TIME: 0.3,
  BUILD_TIME: 0.8,
  CHOP_TIME: 1.8,
  WOOD_FIRE: 3,

  BARRICADE: { cost: 2, repair: 1, hp: 110, sturdier: 2, distance: 64 }, // sturdier: hit points are multiplied by this, once bought

  FOLLOWERS: {
    guard: { cost: 3, hp: 60, damage: 8, rate: 0.8, range: 12, speed: 24, station: 42 },
    slinger: { cost: 4, hp: 30, damage: 6, rate: 1.4, range: 92, speed: 24, station: 18 },
    lamplighter: { cost: 2, hp: 40, damage: 0, rate: 1, range: 0, speed: 24 }, // does not fight, and stands where the barricades are
  },

  LAMPLIGHT: { reach: 45, slow: 0.4, hurts: 1.4 }, // of a Lamplighter, at Night; for the Shades in it, the speed is multiplied by `slow` and the damage they take by `hurts`

  // ---- Rain, in the Villages where it falls
  RAIN: {
    MOST: 3, // in one Journey: from none to this many, each number as likely as the others
    LASTS: 40,
    WARNING: 20, // seconds during which it is seen coming
    FIRST_WARNING: 20, // none comes sooner than this into a Journey
    SPREAD: 600, // about how long a Journey lasts: the Rains are spread over this time
    LOAD: 3, // Fire taken from the Load by a whole Rain
    TORCH: 3, // outside every light the Torch burns down this many times as fast
    SHELTER: 32, // how far from its middle a Shelter keeps the Rain off, on each side
  },

  // ---- Shades. burn = Fire the Bearer loses when struck; steal = Fire taken from the Cart
  SHADES: {
    prowler: { hp: 20, speed: 15, damage: 5, burn: 0.5, rate: 1.0, steal: 1, stealRate: 2.5, weight: 1 },
    lurker: { hp: 30, speed: 15, damage: 5, burn: 0.5, rate: 1.0, steal: 1, stealRate: 2.5, weight: 1 },
    thief: { hp: 12, speed: 26, damage: 3, burn: 0, rate: 1.0, steal: 3, stealRate: 0.6, weight: 0.8 },
    brute: { hp: 80, speed: 9, damage: 14, burn: 1.5, rate: 1.5, steal: 2, stealRate: 2.0, weight: 2.2 },
    hurler: { hp: 40, speed: 13, damage: 14, burn: 1, rate: 3, steal: 1, stealRate: 2.5, weight: 1.2 }, // two Throws; damage and burn are those of its stone
  },
  HURL: {
    distance: 135, // from the Cart, where a Hurler stops: a little beyond the reach of the Slingers at their stations
    windup: 0.9, // seconds its arm goes back
    flight: 1.3, // seconds a stone is in the air, from however far
    hits: 8, // how near to where the stone lands its target must still be
  },
  SHADE_SLOPE: 1.8, // Shades slow down uphill and rush downhill
  STEAL_RANGE: 16,
  ESCAPE_RANGE: 310, // a Thief this far from the Cart is gone with its loot
  SPAWN_MIN: 240,
  SPAWN_SPREAD: 75,
  LURKER_WAKE_CART: 78,
  LURKER_WAKE_BEARER: 36,

  LATE_NIGHT_EXTRA: 2, // Shades added per side for each Night past the last one the Village lists

  // ---- Improvements, in Delivered Fire. The average player brings about 15 from Ashford, enough
  // for about two. A Slinger as the Companion is worth far more than the others, so it costs more.
  // The last two are sold once it has about 22, enough for three. Stronger Throw helps the most in
  // Cairnwick and hardly anywhere else; Better wheels help less there, but in every Village.
  PRICES: { barricades: 6, torch: 4, lamplighters: 6, companion: 10, wheels: 6, throw: 8 },
};
