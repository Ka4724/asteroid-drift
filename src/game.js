/**
 * game.js
 * ---------------------------------------------------------------------------
 * The Game class ties everything together. It owns:
 *
 *   - the game loop        (when things happen)
 *   - the state machine    (what's allowed to happen right now)
 *   - the entity lists     (what exists)
 *   - collision resolution (what happens when things touch)
 *
 * THE GAME LOOP
 * Every frame we do exactly three things, in this order:
 *
 *   1. read input   — what does the player want?
 *   2. update       — advance the simulation by `dt` seconds
 *   3. draw         — paint the current state onto the canvas
 *
 * `dt` (delta time) is the number of seconds since the previous frame. Every
 * movement is multiplied by it, which means the game runs at the same real
 * speed on a 60Hz laptop and a 144Hz gaming monitor. Skipping this is the #1
 * beginner game-dev bug.
 *
 * THE STATE MACHINE
 * `this.state` is always exactly one of: 'ready' | 'playing' | 'paused' |
 * 'gameover'. Each state answers "which updates run and which input counts?"
 * A single string beats a pile of booleans like isPaused/isDead/hasStarted,
 * because those can contradict each other and a single string cannot.
 */

import { CONFIG } from './config.js';
import { circlesOverlap, randRange, distance } from './utils.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Ship } from './ship.js';
import { Bullet } from './bullet.js';
import { Asteroid } from './asteroid.js';
import { ParticleSystem } from './particle.js';
import { Starfield } from './starfield.js';

const STORAGE_KEY = 'asteroid-drift:best';

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} ui  references to the DOM elements we update
   */
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;

    this.input = new Input();
    this.audio = new Audio();
    this.particles = new ParticleSystem();
    this.starfield = new Starfield(CONFIG.width, CONFIG.height);

    this.state = 'ready';
    this.lastTime = 0;
    this.shake = 0;

    this.best = this._loadBest();
    this._resetRun();

    // Bind the loop once so requestAnimationFrame always gets the same
    // function reference with `this` pointing at the Game instance.
    this._loop = this._loop.bind(this);
  }

  // =========================================================================
  //  Lifecycle
  // =========================================================================

  /** Wipe the slate for a brand new run. */
  _resetRun() {
    this.score = 0;
    this.lives = CONFIG.startingLives;
    this.wave = 1;
    this.nextExtraLife = CONFIG.extraLifeEvery;

    this.ship = new Ship(CONFIG.width / 2, CONFIG.height / 2);
    this.bullets = [];
    this.asteroids = [];
    this.particles.clear();

    this.shootCooldown = 0;
    this.respawnTimer = 0;
    this.waveBanner = 0;   // seconds left to show the "WAVE n" text

    this._spawnWave();
    this._syncHud();
  }

  start() {
    this.audio.unlock();
    this._resetRun();
    this.state = 'playing';
    this.ui.overlayStart.classList.add('is-hidden');
    this.ui.overlayOver.classList.add('is-hidden');
    this.ui.overlayPause.classList.add('is-hidden');
  }

  /** Kick off the animation loop. Safe to call once, at page load. */
  run() {
    this.lastTime = performance.now();
    requestAnimationFrame(this._loop);
  }

  _loop(now) {
    // Convert milliseconds to seconds, and clamp: if the player switches tabs
    // for 10 seconds, we do NOT want to simulate a 10-second jump in one frame
    // (everything would teleport straight through everything else).
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    dt = Math.min(dt, CONFIG.maxDeltaTime);

    this._handleGlobalKeys();

    if (this.state === 'playing') this._update(dt);
    else this.starfield.update(dt); // keep the background alive on menus

    this._draw(dt);

    this.input.endFrame();
    requestAnimationFrame(this._loop);
  }

  // =========================================================================
  //  Input
  // =========================================================================

  _handleGlobalKeys() {
    // Mute works in any state.
    if (this.input.wasPressed('KeyM')) {
      const muted = this.audio.toggleMute();
      if (!muted) this.audio.bonus();
    }

    // Pause only toggles between playing and paused.
    if (this.input.wasPressed('KeyP')) {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.ui.overlayPause.classList.remove('is-hidden');
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.ui.overlayPause.classList.add('is-hidden');
      }
    }

    // Enter/Space starts or restarts from the menu screens.
    const confirm = this.input.wasPressed('Enter') || this.input.wasPressed('Space');
    if (confirm && (this.state === 'ready' || this.state === 'gameover')) {
      this.start();
    }
  }

  // =========================================================================
  //  Update
  // =========================================================================

  _update(dt) {
    this.starfield.update(dt);
    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - CONFIG.screenShakeDecay * dt * this.shake);
    if (this.waveBanner > 0) this.waveBanner -= dt;

    // --- Ship (or the pause between dying and respawning) -----------------
    if (this.ship) {
      this.ship.update(dt, this.input);

      // Engine exhaust particles trail behind the ship.
      if (this.ship.thrusting) {
        const backwards = this.ship.angle + Math.PI;
        this.particles.jet(
          this.ship.x + Math.cos(backwards) * this.ship.radius,
          this.ship.y + Math.sin(backwards) * this.ship.radius,
          backwards,
        );
        this.audio.thrust();
      }

      if (this.input.wasPressed('ShiftLeft') || this.input.wasPressed('ShiftRight')) {
        this.particles.burst(this.ship.x, this.ship.y, { count: 14, speed: 90, color: '#8fd8ff' });
        this.ship.hyperspace();
        this.audio.hyperspace();
      }

      this._handleShooting(dt);
    } else {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this._respawnShip();
    }

    // --- Everything else ---------------------------------------------------
    for (const b of this.bullets) b.update(dt);
    for (const a of this.asteroids) a.update(dt);

    this._resolveCollisions();

    // Remove dead entities. Filtering once per frame is cheaper and far less
    // error-prone than splicing inside the collision loops (removing items
    // from an array you're currently looping over skips elements).
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.asteroids = this.asteroids.filter((a) => !a.dead);

    if (this.asteroids.length === 0) this._nextWave();
  }

  _handleShooting(dt) {
    this.shootCooldown -= dt;

    const wantsToShoot = this.input.isDown('Space') || this.input.isDown('KeyJ');
    const canShoot = this.shootCooldown <= 0 && this.bullets.length < CONFIG.bullet.max;

    if (wantsToShoot && canShoot) {
      const nose = this.ship.noseTip();
      this.bullets.push(new Bullet(nose.x, nose.y, this.ship.angle, this.ship.vx, this.ship.vy));
      this.shootCooldown = CONFIG.bullet.cooldown;
      this.audio.shoot();

      // Recoil: a tiny nudge backwards. Barely visible, but it makes firing
      // feel physical rather than free.
      this.ship.vx -= Math.cos(this.ship.angle) * 12;
      this.ship.vy -= Math.sin(this.ship.angle) * 12;
    }
  }

  // =========================================================================
  //  Collisions
  // =========================================================================

  _resolveCollisions() {
    // --- Bullets vs asteroids ---------------------------------------------
    // Nested loop: for each bullet, check every asteroid. That's O(n*m), which
    // sounds alarming but with ~5 bullets and ~11 asteroids it's 55 distance
    // checks a frame — nothing. (If this were 5,000 objects you'd reach for a
    // spatial grid or quadtree instead.)
    const newAsteroids = [];

    for (const bullet of this.bullets) {
      if (bullet.dead) continue;

      for (const asteroid of this.asteroids) {
        if (asteroid.dead) continue;
        if (!circlesOverlap(bullet, asteroid)) continue;

        bullet.dead = true;
        asteroid.dead = true;

        this._addScore(asteroid.points);
        this.audio.bang(asteroid.size);
        this.shake += asteroid.size === 'large' ? 6 : asteroid.size === 'medium' ? 4 : 2.5;

        this.particles.burst(asteroid.x, asteroid.y, {
          count: asteroid.size === 'large' ? 30 : asteroid.size === 'medium' ? 20 : 12,
          speed: 120 + asteroid.radius * 2,
          life: 0.7,
          color: '#9fb6cc',
          size: 2.5,
        });

        newAsteroids.push(...asteroid.split());
        break; // this bullet is spent; stop checking it against other rocks
      }
    }

    // Add fragments AFTER the loop — pushing into an array you're iterating
    // would make the new pieces instantly collide with the same bullet.
    this.asteroids.push(...newAsteroids);

    // --- Ship vs asteroids -------------------------------------------------
    if (this.ship && !this.ship.isInvincible) {
      for (const asteroid of this.asteroids) {
        if (asteroid.dead) continue;
        if (circlesOverlap(this.ship, asteroid)) {
          this._destroyShip();
          break;
        }
      }
    }
  }

  // =========================================================================
  //  Player life cycle
  // =========================================================================

  _destroyShip() {
    this.particles.burst(this.ship.x, this.ship.y, {
      count: 46, speed: 220, life: 1.0, color: '#ff5c7a', size: 3,
    });
    this.audio.playerDeath();
    this.shake += 14;

    this.ship = null;
    this.lives -= 1;
    this._syncHud();

    if (this.lives <= 0) {
      this._gameOver();
    } else {
      this.respawnTimer = CONFIG.ship.respawnDelay;
    }
  }

  _respawnShip() {
    // Don't drop the player straight back into a rock. If the centre isn't
    // clear, wait another moment and try again next frame.
    if (!this._areaIsClear(CONFIG.width / 2, CONFIG.height / 2, CONFIG.asteroid.safeRadius)) {
      this.respawnTimer = 0.25;
      return;
    }
    this.ship = new Ship(CONFIG.width / 2, CONFIG.height / 2);
  }

  _areaIsClear(x, y, radius) {
    return this.asteroids.every((a) => distance(x, y, a.x, a.y) > radius + a.radius);
  }

  _gameOver() {
    this.state = 'gameover';

    if (this.score > this.best) {
      this.best = this.score;
      this._saveBest(this.best);
    }

    this.ui.finalLine.textContent =
      `You scored ${this.score.toLocaleString()} points on wave ${this.wave}.` +
      (this.score >= this.best ? '  New personal best!' : ` Best: ${this.best.toLocaleString()}.`);
    this.ui.overlayOver.classList.remove('is-hidden');
    this._syncHud();
  }

  // =========================================================================
  //  Waves and scoring
  // =========================================================================

  _spawnWave() {
    const count = Math.min(
      CONFIG.asteroid.maxCount,
      CONFIG.asteroid.startCount + (this.wave - 1) * CONFIG.asteroid.perWave,
    );

    for (let i = 0; i < count; i++) {
      let x, y, attempts = 0;

      // Keep picking spots until we find one that isn't on top of the player.
      // The attempt cap stops this from looping forever in a crowded field.
      do {
        x = randRange(0, CONFIG.width);
        y = randRange(0, CONFIG.height);
        attempts++;
      } while (
        attempts < 40 &&
        distance(x, y, CONFIG.width / 2, CONFIG.height / 2) < CONFIG.asteroid.safeRadius
      );

      this.asteroids.push(new Asteroid(x, y, 'large'));
    }
  }

  _nextWave() {
    this.wave += 1;
    this.waveBanner = 1.6;
    this.audio.waveClear();
    this._spawnWave();
    this._syncHud();
  }

  _addScore(points) {
    this.score += points;

    // Extra life at every threshold. A `while` rather than an `if` in case a
    // single big chain somehow crosses two thresholds at once.
    while (this.score >= this.nextExtraLife) {
      this.lives += 1;
      this.nextExtraLife += CONFIG.extraLifeEvery;
      this.audio.bonus();
    }

    this._syncHud();
  }

  // =========================================================================
  //  Persistence  (localStorage can throw in private mode — always guard it)
  // =========================================================================

  _loadBest() {
    try {
      return Number(localStorage.getItem(STORAGE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  _saveBest(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      /* Storage unavailable — the score just won't persist. Not fatal. */
    }
  }

  // =========================================================================
  //  Rendering
  // =========================================================================

  _syncHud() {
    this.ui.score.textContent = this.score.toLocaleString();
    this.ui.best.textContent = Math.max(this.best, this.score).toLocaleString();
    this.ui.wave.textContent = String(this.wave);
    this.ui.lives.textContent = '▲'.repeat(Math.max(0, this.lives));
  }

  _draw() {
    const ctx = this.ctx;

    ctx.save();

    // Screen shake: nudge the whole canvas a few pixels for a frame or two
    // after an explosion. Cheap, and it adds a surprising amount of impact.
    if (this.shake > 0.2) {
      ctx.translate(randRange(-this.shake, this.shake), randRange(-this.shake, this.shake));
    }

    ctx.clearRect(-20, -20, CONFIG.width + 40, CONFIG.height + 40);

    this.starfield.draw(ctx);
    this.particles.draw(ctx);

    for (const a of this.asteroids) a.draw(ctx);
    for (const b of this.bullets) b.draw(ctx);
    if (this.ship) this.ship.draw(ctx);

    if (this.waveBanner > 0 && this.state === 'playing') {
      this._drawWaveBanner(ctx);
    }

    ctx.restore();
  }

  _drawWaveBanner(ctx) {
    // Fade the banner out over its final second.
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.waveBanner);
    ctx.fillStyle = '#45f0c0';
    ctx.font = '600 34px "SF Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`WAVE ${this.wave}`, CONFIG.width / 2, CONFIG.height / 2 - 60);
    ctx.restore();
  }
}
