/**
 * starfield.js
 * ---------------------------------------------------------------------------
 * A purely decorative background of twinkling stars.
 *
 * The stars are generated once and never move, which costs almost nothing to
 * draw but makes the empty space look far less empty. Small touches like this
 * are what separate a demo from something that looks finished.
 */

import { TAU, randRange, randInt } from './utils.js';

export class Starfield {
  constructor(width, height, count = 90) {
    this.stars = [];
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: randRange(0, width),
        y: randRange(0, height),
        size: randRange(0.5, 1.6),
        // Each star twinkles at its own speed and starts at its own point in
        // the cycle, so they don't all pulse in unison.
        twinkleSpeed: randRange(0.4, 1.8),
        phase: randRange(0, TAU),
        baseAlpha: randRange(0.12, 0.5),
      });
    }
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
  }

  draw(ctx) {
    ctx.fillStyle = '#cfe6ff';
    for (const s of this.stars) {
      // Math.sin oscillates between -1 and 1; the *0.5+0.5 maps it to 0..1.
      const twinkle = Math.sin(this.time * s.twinkleSpeed + s.phase) * 0.5 + 0.5;
      ctx.globalAlpha = s.baseAlpha * (0.45 + twinkle * 0.55);
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }
}
