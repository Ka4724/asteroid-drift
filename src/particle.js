/**
 * particle.js
 * ---------------------------------------------------------------------------
 * Tiny short-lived sparks. Individually boring; in groups of thirty they're
 * the difference between "an asteroid disappeared" and "an asteroid EXPLODED".
 *
 * Particles are also the classic place where a game starts creating thousands
 * of objects per second, so the ParticleSystem below reuses a fixed pool of
 * objects instead of allocating new ones. That's called object pooling, and
 * it's a good thing to be able to explain in an interview.
 */

import { TAU, randRange, randInt } from './utils.js';

class Particle {
  constructor() {
    // Every field is set in reset(); the constructor just defines the shape
    // so the JS engine can optimise the object layout.
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.life = 0; this.maxLife = 1;
    this.size = 1;
    this.color = '#fff';
    this.active = false;
  }

  reset(x, y, vx, vy, life, size, color) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.size = size;
    this.color = color;
    this.active = true;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Slow down over time so the burst "settles" instead of flying forever.
    const drag = Math.pow(0.4, dt);
    this.vx *= drag;
    this.vy *= drag;

    this.life -= dt;
    if (this.life <= 0) this.active = false;
  }
}

export class ParticleSystem {
  constructor(capacity = 400) {
    // Pre-allocate the whole pool once, at startup.
    this.pool = Array.from({ length: capacity }, () => new Particle());
    this.nextIndex = 0;
  }

  /** Grab the next slot in the pool, overwriting the oldest if we're full. */
  _acquire() {
    const p = this.pool[this.nextIndex];
    this.nextIndex = (this.nextIndex + 1) % this.pool.length;
    return p;
  }

  /**
   * Spray particles outward from a point.
   *
   * @param {number} x
   * @param {number} y
   * @param {object} [options]
   * @param {number} [options.count]  how many particles
   * @param {number} [options.speed]  base outward speed
   * @param {number} [options.life]   base lifetime in seconds
   * @param {string} [options.color]
   * @param {number} [options.size]
   */
  burst(x, y, { count = 18, speed = 150, life = 0.6, color = '#d8f5ff', size = 2 } = {}) {
    for (let i = 0; i < count; i++) {
      // Spread evenly around the circle, then jitter so it isn't a perfect
      // starburst — regularity reads as artificial.
      const angle = (i / count) * TAU + randRange(-0.25, 0.25);
      const v = speed * randRange(0.35, 1.35);

      this._acquire().reset(
        x, y,
        Math.cos(angle) * v,
        Math.sin(angle) * v,
        life * randRange(0.6, 1.4),
        size * randRange(0.6, 1.5),
        color,
      );
    }
  }

  /** A narrow cone of particles — used for engine exhaust. */
  jet(x, y, angle, { count = 2, speed = 130, life = 0.35, color = '#ff9f45' } = {}) {
    for (let i = 0; i < count; i++) {
      const spread = angle + randRange(-0.4, 0.4);
      const v = speed * randRange(0.5, 1.2);
      this._acquire().reset(
        x, y,
        Math.cos(spread) * v,
        Math.sin(spread) * v,
        life * randRange(0.5, 1),
        randInt(1, 2),
        color,
      );
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.active) p.update(dt);
    }
  }

  draw(ctx) {
    for (const p of this.pool) {
      if (!p.active) continue;
      // Fade with remaining life. Squaring it makes particles hold their
      // brightness a moment longer, then drop off fast — looks punchier.
      const t = p.life / p.maxLife;
      ctx.globalAlpha = t * t;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    for (const p of this.pool) p.active = false;
  }
}
