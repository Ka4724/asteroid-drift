/**
 * tests/game.test.mjs
 * ---------------------------------------------------------------------------
 * A smoke test suite using Node's built-in test runner. No dependencies, no
 * config, no install step:
 *
 *     node --test tests/
 *
 * Game code is notoriously hard to test because it's tangled up with the
 * canvas. This suite tests the parts that AREN'T: the pure math helpers, the
 * asteroid split rules, and the ship's physics — none of which need a browser.
 * That's the practical payoff of keeping logic separate from rendering.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { CONFIG } from '../src/config.js';
import { clamp, distance, circlesOverlap, wrap, lerp, randInt } from '../src/utils.js';
import { Asteroid } from '../src/asteroid.js';
import { Bullet } from '../src/bullet.js';
import { Ship } from '../src/ship.js';
import { ParticleSystem } from '../src/particle.js';

/** Minimal stand-in for the Input class — reports whichever keys we name. */
function fakeInput(...heldKeys) {
  const held = new Set(heldKeys);
  return {
    isDown: (code) => held.has(code),
    wasPressed: () => false,
  };
}

// ---------------------------------------------------------------------------
// utils
// ---------------------------------------------------------------------------

test('clamp keeps values inside the range', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(42, 0, 10), 10);
});

test('distance uses Pythagoras', () => {
  assert.equal(distance(0, 0, 3, 4), 5);
  assert.equal(distance(1, 1, 1, 1), 0);
});

test('lerp blends endpoints', () => {
  assert.equal(lerp(0, 10, 0), 0);
  assert.equal(lerp(0, 10, 1), 10);
  assert.equal(lerp(0, 10, 0.5), 5);
});

test('randInt stays within bounds, inclusive', () => {
  for (let i = 0; i < 500; i++) {
    const n = randInt(3, 7);
    assert.ok(n >= 3 && n <= 7, `got ${n}`);
    assert.equal(n, Math.floor(n));
  }
});

test('circlesOverlap detects touching and separated circles', () => {
  const a = { x: 0, y: 0, radius: 10 };
  assert.equal(circlesOverlap(a, { x: 5, y: 0, radius: 10 }), true);
  assert.equal(circlesOverlap(a, { x: 100, y: 0, radius: 10 }), false);
  // Exactly touching counts as NOT overlapping (strict less-than).
  assert.equal(circlesOverlap(a, { x: 20, y: 0, radius: 10 }), false);
});

test('wrap moves entities to the opposite edge', () => {
  const e = { x: -50, y: 300, radius: 10 };
  wrap(e, 900, 600);
  assert.ok(e.x > 800, 'should reappear on the right');

  const f = { x: 950, y: 300, radius: 10 };
  wrap(f, 900, 600);
  assert.ok(f.x < 100, 'should reappear on the left');
});

// ---------------------------------------------------------------------------
// Asteroid
// ---------------------------------------------------------------------------

test('large asteroids split into two mediums', () => {
  const rock = new Asteroid(100, 100, 'large');
  const pieces = rock.split();
  assert.equal(pieces.length, 2);
  assert.ok(pieces.every((p) => p.size === 'medium'));
});

test('small asteroids do not split', () => {
  assert.deepEqual(new Asteroid(0, 0, 'small').split(), []);
});

test('a full split chain yields the expected total score', () => {
  // One large rock, fully destroyed, should be worth:
  //   1 large (20) + 2 medium (50 each) + 4 small (100 each) = 520
  const { large, medium, small } = CONFIG.asteroid.sizes;
  const total = large.points + 2 * medium.points + 4 * small.points;
  assert.equal(total, 520);
});

test('asteroid outlines have a sensible number of vertices', () => {
  for (let i = 0; i < 50; i++) {
    const rock = new Asteroid(0, 0, 'large');
    assert.ok(rock.offsets.length >= 8 && rock.offsets.length <= 14);
    assert.ok(rock.offsets.every((o) => o > 0), 'offsets must stay positive');
  }
});

// ---------------------------------------------------------------------------
// Bullet
// ---------------------------------------------------------------------------

test('bullets expire after their configured lifetime', () => {
  const b = new Bullet(0, 0, 0);
  assert.equal(b.dead, false);
  // Step forward in small increments, the way the real loop does.
  for (let t = 0; t < CONFIG.bullet.life + 0.1; t += 0.016) b.update(0.016);
  assert.equal(b.dead, true);
});

test('bullets travel in the direction they were fired', () => {
  const b = new Bullet(400, 300, 0); // angle 0 = straight right
  b.update(0.1);
  assert.ok(b.x > 400);
  assert.ok(Math.abs(b.y - 300) < 0.001);
});

// ---------------------------------------------------------------------------
// Ship
// ---------------------------------------------------------------------------

test('thrust accelerates the ship in the direction it faces', () => {
  const ship = new Ship(450, 300);
  ship.angle = 0; // facing right
  ship.update(0.1, fakeInput('ArrowUp'));
  assert.ok(ship.vx > 0, 'should gain rightward velocity');
  assert.ok(ship.x > 450, 'should have moved right');
});

test('drag slows a coasting ship without reversing it', () => {
  const ship = new Ship(450, 300);
  ship.vx = 200;
  const before = ship.vx;
  ship.update(0.5, fakeInput());
  assert.ok(ship.vx < before, 'should slow down');
  assert.ok(ship.vx > 0, 'should not flip direction');
});

test('drag is frame-rate independent', () => {
  // One 0.5s step should leave roughly the same speed as fifty 0.01s steps.
  const coarse = new Ship(0, 0); coarse.vx = 300;
  const fine   = new Ship(0, 0); fine.vx = 300;

  coarse.update(0.5, fakeInput());
  for (let i = 0; i < 50; i++) fine.update(0.01, fakeInput());

  assert.ok(Math.abs(coarse.vx - fine.vx) < 1, `${coarse.vx} vs ${fine.vx}`);
});

test('the ship starts invincible and loses it over time', () => {
  const ship = new Ship(450, 300);
  assert.equal(ship.isInvincible, true);
  for (let t = 0; t < CONFIG.ship.invincibleTime + 0.2; t += 0.05) {
    ship.update(0.05, fakeInput());
  }
  assert.equal(ship.isInvincible, false);
});

test('hyperspace keeps the ship on screen and kills momentum', () => {
  const ship = new Ship(450, 300);
  ship.vx = 400; ship.vy = -400;
  ship.hyperspace();
  assert.equal(ship.vx, 0);
  assert.equal(ship.vy, 0);
  assert.ok(ship.x >= 0 && ship.x <= CONFIG.width);
  assert.ok(ship.y >= 0 && ship.y <= CONFIG.height);
});

test('the nose tip sits one radius ahead of the ship centre', () => {
  const ship = new Ship(400, 300);
  ship.angle = 0;
  const nose = ship.noseTip();
  assert.ok(Math.abs(nose.x - (400 + ship.radius)) < 0.001);
  assert.ok(Math.abs(nose.y - 300) < 0.001);
});

// ---------------------------------------------------------------------------
// ParticleSystem
// ---------------------------------------------------------------------------

test('the particle pool never grows beyond its capacity', () => {
  const ps = new ParticleSystem(50);
  for (let i = 0; i < 100; i++) ps.burst(0, 0, { count: 20 });
  assert.equal(ps.pool.length, 50, 'pool size must stay fixed');
});

test('particles deactivate once their life runs out', () => {
  const ps = new ParticleSystem(30);
  ps.burst(0, 0, { count: 10, life: 0.2 });
  assert.ok(ps.pool.some((p) => p.active));
  for (let t = 0; t < 2; t += 0.05) ps.update(0.05);
  assert.equal(ps.pool.every((p) => !p.active), true);
});
