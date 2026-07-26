/**
 * config.js
 * ---------------------------------------------------------------------------
 * Every tunable number in the game lives here.
 *
 * Why bother? Because when you want the ship to feel faster, you change ONE
 * number in ONE file instead of hunting through the whole codebase. This is
 * called "separating configuration from logic" and it's a habit that scales
 * well beyond little games.
 */

export const CONFIG = {
  // ---- World -------------------------------------------------------------
  width: 900,
  height: 600,

  // ---- Ship --------------------------------------------------------------
  ship: {
    radius: 12,              // used for drawing AND collision
    turnSpeed: 4.2,          // radians per second
    thrust: 320,             // pixels per second, per second (acceleration)
    friction: 0.72,          // velocity kept per second (space isn't frictionless here — it feels better)
    invincibleTime: 2.5,     // seconds of mercy after respawning
    respawnDelay: 1.2,       // seconds between exploding and reappearing
  },

  // ---- Bullets -----------------------------------------------------------
  bullet: {
    speed: 560,
    radius: 2.5,
    life: 1.1,               // seconds before it disappears
    max: 5,                  // classic Asteroids limit — forces you to aim
    cooldown: 0.16,          // seconds between shots
  },

  // ---- Asteroids ---------------------------------------------------------
  asteroid: {
    // Each size tier: how big it is, how fast, what it's worth, what it splits into.
    sizes: {
      large:  { radius: 46, speed: 46,  points: 20, splitsInto: 'medium', splitCount: 2 },
      medium: { radius: 26, speed: 72,  points: 50, splitsInto: 'small',  splitCount: 2 },
      small:  { radius: 14, speed: 104, points: 100, splitsInto: null,    splitCount: 0 },
    },
    startCount: 4,           // asteroids in wave 1
    perWave: 1,              // extra asteroids added each wave
    maxCount: 11,            // don't let it get truly impossible
    jaggedness: 0.36,        // 0 = perfect circle, 1 = very lumpy
    vertices: 11,            // points around each asteroid's outline
    safeRadius: 140,         // asteroids won't spawn this close to the ship
  },

  // ---- Player ------------------------------------------------------------
  startingLives: 3,
  extraLifeEvery: 5000,      // bonus life at every N points

  // ---- Feel --------------------------------------------------------------
  maxDeltaTime: 0.05,        // clamp big frame gaps (e.g. after tab switch)
  screenShakeDecay: 4.5,
};
