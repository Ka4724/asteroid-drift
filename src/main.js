/**
 * main.js
 * ---------------------------------------------------------------------------
 * Entry point. This file's only job is wiring: find the DOM elements, hand
 * them to the Game, and start the loop.
 *
 * Keeping the entry point this thin is deliberate. Game logic doesn't know or
 * care about `document.getElementById` — it just receives a `ui` object with
 * the elements it needs. That separation is what would let you drop this game
 * into a different page (or a test harness) without rewriting it.
 */

import { Game } from './game.js';

const canvas = document.getElementById('game');

const ui = {
  score:         document.getElementById('score'),
  best:          document.getElementById('best'),
  wave:          document.getElementById('wave'),
  lives:         document.getElementById('lives'),
  finalLine:     document.getElementById('final-line'),
  overlayStart:  document.getElementById('overlay-start'),
  overlayPause:  document.getElementById('overlay-pause'),
  overlayOver:   document.getElementById('overlay-over'),
};

const game = new Game(canvas, ui);

// Both buttons do the same thing: unlock audio (browsers require a user
// gesture first) and begin a fresh run.
document.getElementById('btn-start').addEventListener('click', () => game.start());
document.getElementById('btn-restart').addEventListener('click', () => game.start());

// Auto-pause when the player switches tabs, so they don't come back to a
// ship that drifted into a rock while they weren't looking.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') {
    game.state = 'paused';
    ui.overlayPause.classList.remove('is-hidden');
  }
});

game.run();

// Exposed for tinkering in DevTools — try `game.lives = 99` mid-run.
window.game = game;
