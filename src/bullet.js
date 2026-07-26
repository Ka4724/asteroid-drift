/**
 * bullet.js
 * ---------------------------------------------------------------------------
 * A single shot. Travels in a straight line, wraps around the screen, and
 * expires after a fixed lifetime.
 *
 * The lifetime is what makes the game work: bullets that lived forever would
 * loop the screen endlessly and clear the board on their own.
 */

import { CONFIG } from './config.js';
import { TAU, wrap } from './utils.js';

export class Bullet {
  /**
   * @param {number} x      spawn position (the ship's nose)
   * @param {number} y
   * @param {number} angle  direction in radians
   * @param {number} shipVx ship velocity, added so shots inherit momentum
   * @param {number} shipVy
   */
  constructor(x, y, angle, shipVx = 0, shipVy = 0) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.bullet.radius;

    this.vx = Math.cos(angle) * CONFIG.bullet.speed + shipVx * 0.35;
    this.vy = Math.sin(angle) * CONFIG.bullet.speed + shipVy * 0.35;

    this.life = CONFIG.bullet.life;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    wrap(this, CONFIG.width, CONFIG.height);

    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    // Fade out over the last third of the bullet's life so it doesn't just
    // vanish. `alpha` is clamped to 1 so it's fully opaque before that.
    const alpha = Math.min(1, this.life / (CONFIG.bullet.life * 0.34));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#45f0c0';
    ctx.shadowColor = '#45f0c0';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
