/**
 * utils.js
 * ---------------------------------------------------------------------------
 * Small, pure helper functions used all over the game.
 *
 * "Pure" means: same input always gives the same output, and nothing outside
 * the function is changed. Pure functions are the easiest kind of code to
 * reason about and to test, so it's worth pulling them out like this.
 */

const TAU = Math.PI * 2; // one full turn in radians — nicer than writing 2*PI everywhere
export { TAU };

/** Random float between min (inclusive) and max (exclusive). */
export function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/** Random integer between min and max, both inclusive. */
export function randInt(min, max) {
  return Math.floor(randRange(min, max + 1));
}

/** Randomly returns +1 or -1. Handy for "pick a direction". */
export function randSign() {
  return Math.random() < 0.5 ? -1 : 1;
}

/** Pick a random element from an array. */
export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** Force a number to stay between min and max. */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Straight-line distance between two points.
 * Classic Pythagoras: the hypotenuse of the triangle formed by dx and dy.
 */
export function distance(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Circle-vs-circle hit test.
 *
 * Every object in this game is treated as a circle for collision purposes,
 * even though we DRAW them as jagged polygons. Two circles overlap when the
 * distance between their centres is less than the sum of their radii —
 * that's a single subtraction, which is why almost every 2D game starts here.
 */
export function circlesOverlap(a, b) {
  return distance(a.x, a.y, b.x, b.y) < a.radius + b.radius;
}

/**
 * Wrap a position around the screen edges (Pac-Man style).
 * Fly off the right, come back on the left.
 *
 * We mutate the object in place because this runs for every entity, every
 * frame — allocating a new object 60 times a second per asteroid would create
 * needless garbage for the browser to clean up.
 */
export function wrap(entity, width, height) {
  const r = entity.radius;
  if (entity.x < -r) entity.x = width + r;
  else if (entity.x > width + r) entity.x = -r;

  if (entity.y < -r) entity.y = height + r;
  else if (entity.y > height + r) entity.y = -r;
}

/** Linear interpolation: blend from a to b by t (0 = a, 1 = b). */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
