/**
 * ship.js
 * ---------------------------------------------------------------------------
 * The player's ship: rotation, thrust, drag, screen wrapping, and drawing.
 *
 * The physics here is the same three lines every 2D game uses:
 *
 *     acceleration -> changes velocity
 *     velocity     -> changes position
 *     position     -> gets drawn
 *
 * Everything else is decoration.
 */

import { CONFIG } from './config.js';
import { wrap, randRange } from './utils.js';

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;                    // velocity, pixels per second
    this.vy = 0;
    this.angle = -Math.PI / 2;      // pointing straight up (canvas Y grows downward)
    this.radius = CONFIG.ship.radius;

    this.thrusting = false;
    this.invincibleFor = CONFIG.ship.invincibleTime;

    /** Drives the flickering flame animation. */
    this.flameTimer = 0;
  }

  get isInvincible() {
    return this.invincibleFor > 0;
  }

  /**
   * Advance the ship one frame.
   * @param {number} dt    seconds since the last frame
   * @param {Input} input  keyboard state
   */
  update(dt, input) {
    const { turnSpeed, thrust, friction } = CONFIG.ship;

    // --- Rotation ---------------------------------------------------------
    if (input.isDown('ArrowLeft')  || input.isDown('KeyA')) this.angle -= turnSpeed * dt;
    if (input.isDown('ArrowRight') || input.isDown('KeyD')) this.angle += turnSpeed * dt;

    // --- Thrust -----------------------------------------------------------
    this.thrusting = input.isDown('ArrowUp') || input.isDown('KeyW');
    if (this.thrusting) {
      // Break the thrust into X and Y components using trigonometry.
      // cos gives the horizontal share, sin the vertical share.
      this.vx += Math.cos(this.angle) * thrust * dt;
      this.vy += Math.sin(this.angle) * thrust * dt;
    }

    // --- Drag -------------------------------------------------------------
    // Real space has no friction, but a ship that never slows down is
    // miserable to control. Math.pow keeps the slowdown frame-rate independent:
    // the ship loses the same fraction of speed per SECOND regardless of fps.
    const drag = Math.pow(friction, dt);
    this.vx *= drag;
    this.vy *= drag;

    // --- Move and wrap ----------------------------------------------------
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    wrap(this, CONFIG.width, CONFIG.height);

    // --- Timers -----------------------------------------------------------
    if (this.invincibleFor > 0) this.invincibleFor -= dt;
    this.flameTimer += dt;
  }

  /** Teleport somewhere random. Escapes a bad spot, but you might land worse. */
  hyperspace() {
    this.x = randRange(this.radius, CONFIG.width - this.radius);
    this.y = randRange(this.radius, CONFIG.height - this.radius);
    this.vx = 0;
    this.vy = 0;
    this.invincibleFor = Math.max(this.invincibleFor, 0.6);
  }

  /** Where a new bullet should appear: the very tip of the nose. */
  noseTip() {
    return {
      x: this.x + Math.cos(this.angle) * this.radius,
      y: this.y + Math.sin(this.angle) * this.radius,
    };
  }

  draw(ctx) {
    // While invincible the ship blinks. Math.sin cycling through time gives a
    // smooth on/off pulse without needing a separate counter.
    if (this.isInvincible && Math.sin(this.invincibleFor * 22) < 0) return;

    ctx.save();

    // translate + rotate means we can draw the ship as if it were at the
    // origin pointing right, and the canvas handles placing and turning it.
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.isInvincible ? '#8fd8ff' : '#d8f5ff';

    // Hull: a simple arrowhead with a notched tail.
    const r = this.radius;
    ctx.beginPath();
    ctx.moveTo(r, 0);                 // nose
    ctx.lineTo(-r * 0.75, r * 0.72);  // right rear
    ctx.lineTo(-r * 0.4, 0);          // tail notch
    ctx.lineTo(-r * 0.75, -r * 0.72); // left rear
    ctx.closePath();
    ctx.stroke();

    // Exhaust flame, drawn only while thrusting and flickering in length.
    if (this.thrusting) {
      const flicker = 0.55 + Math.abs(Math.sin(this.flameTimer * 40)) * 0.6;
      ctx.strokeStyle = '#ff9f45';
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, r * 0.36);
      ctx.lineTo(-r * (0.9 + flicker), 0);
      ctx.lineTo(-r * 0.5, -r * 0.36);
      ctx.stroke();
    }

    ctx.restore();
  }
}
