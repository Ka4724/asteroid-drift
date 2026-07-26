/**
 * asteroid.js
 * ---------------------------------------------------------------------------
 * A drifting rock. Comes in three sizes; shooting one splits it into two
 * smaller ones until there's nothing left to split.
 *
 * Note the trick used for the shape: rather than storing a list of points,
 * each asteroid stores a list of RADIUS OFFSETS — one per vertex. At draw
 * time we walk evenly around a circle and push each point in or out by its
 * offset. That gives every rock a unique lumpy silhouette from a handful of
 * numbers, and it keeps the collision maths simple because the underlying
 * shape is still a circle.
 */

import { CONFIG } from './config.js';
import { TAU, randRange, randInt, randSign, wrap } from './utils.js';

export class Asteroid {
  /**
   * @param {number} x
   * @param {number} y
   * @param {'large'|'medium'|'small'} size
   */
  constructor(x, y, size = 'large') {
    const spec = CONFIG.asteroid.sizes[size];

    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = spec.radius;
    this.points = spec.points;

    // Drift in a random direction, at roughly the speed for this size.
    const heading = randRange(0, TAU);
    const speed = spec.speed * randRange(0.7, 1.3);
    this.vx = Math.cos(heading) * speed;
    this.vy = Math.sin(heading) * speed;

    // Slow tumble, either clockwise or anticlockwise.
    this.angle = randRange(0, TAU);
    this.spin = randRange(0.25, 0.9) * randSign();

    this.dead = false;

    // --- Build the silhouette --------------------------------------------
    const vertexCount = randInt(CONFIG.asteroid.vertices - 3, CONFIG.asteroid.vertices + 3);
    this.offsets = [];
    for (let i = 0; i < vertexCount; i++) {
      // Each offset is a multiplier: 1 = exactly on the circle,
      // 0.7 = dented inward, 1.3 = bulging outward.
      this.offsets.push(1 + randRange(-1, 1) * CONFIG.asteroid.jaggedness);
    }
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.spin * dt;
    wrap(this, CONFIG.width, CONFIG.height);
  }

  /**
   * Break into smaller asteroids.
   * @returns {Asteroid[]} the fragments (empty array for the smallest size)
   */
  split() {
    const spec = CONFIG.asteroid.sizes[this.size];
    if (!spec.splitsInto) return [];

    const pieces = [];
    for (let i = 0; i < spec.splitCount; i++) {
      const piece = new Asteroid(this.x, this.y, spec.splitsInto);
      // Fragments keep some of the parent's momentum so the break looks
      // like it was caused by the impact rather than a fresh spawn.
      piece.vx += this.vx * 0.4;
      piece.vy += this.vy * 0.4;
      pieces.push(piece);
    }
    return pieces;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.strokeStyle = '#9fb6cc';
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();

    const step = TAU / this.offsets.length;
    for (let i = 0; i < this.offsets.length; i++) {
      const theta = i * step;
      const r = this.radius * this.offsets[i];
      const px = Math.cos(theta) * r;
      const py = Math.sin(theta) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }

    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}
