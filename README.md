# Asteroid Drift

A retro vector-graphics asteroid shooter built with **vanilla JavaScript** and the **HTML5 Canvas API**. No frameworks, no build step, no dependencies — clone it and open it.

**[▶ Play it live](https://Ka4724.github.io/asteroid-drift/)** ·

>![Gameplay](<Screenshot 2026-07-26 102630.png>)

---

## Controls

| Key | Action |
| --- | --- |
| `←` `→` / `A` `D` | Rotate |
| `↑` / `W` | Thrust |
| `Space` / `J` | Fire |
| `Shift` | Hyperspace (random teleport) |
| `P` | Pause |
| `M` | Mute |

---

## Features

- **Frame-rate independent physics** — all movement is scaled by delta time, so the game plays identically at 60 Hz and 144 Hz
- **Momentum-based flight** — thrust accelerates, drag decays, and shots inherit the ship's velocity
- **Recursive asteroid splitting** — large → 2 medium → 4 small, driven by a data-only config table
- **Procedural asteroid shapes** — each rock is generated from randomized radius offsets, so no two look alike
- **Object-pooled particle system** — a fixed pool of 400 particles is recycled instead of allocating new objects every frame
- **Procedural audio** — every sound effect is synthesized at runtime with the Web Audio API; there are zero audio files in this repo
- **Explicit state machine** — `ready` / `playing` / `paused` / `gameover`, with a tab-visibility auto-pause
- **Persistent high score** via `localStorage`, with safe fallbacks for private browsing
- **Polish pass** — screen shake, thruster exhaust, invincibility blink, twinkling starfield, wave banners, extra life every 5,000 points

---

## Run it locally

The project uses ES modules, which browsers block when loaded straight off the filesystem (`file://`). You need any local server — here are the two easiest options.

**VS Code (recommended)**

1. Install the **Live Server** extension (by Ritwick Dey)
2. Right-click `index.html` → **Open with Live Server**

**Node**

```bash
npx serve
# then open the URL it prints, usually http://localhost:3000
```

**Python**

```bash
python -m http.server 8000
# then open http://localhost:8000
```

---

## Project structure

```
asteroid-drift/
├── index.html          # markup, HUD, and overlay screens
├── styles.css          # themed entirely from CSS custom properties
├── tests/
│   └── game.test.mjs   # 20 unit tests, zero dependencies
└── src/
    ├── main.js         # entry point — DOM wiring only
    ├── game.js         # game loop, state machine, collisions, scoring
    ├── config.js       # every tunable number in one place
    ├── utils.js        # pure math helpers (distance, clamp, wrap, RNG)
    ├── input.js        # keyboard state — held vs. just-pressed
    ├── audio.js        # Web Audio synthesis
    ├── ship.js         # player physics and rendering
    ├── bullet.js       # projectiles
    ├── asteroid.js     # procedural rocks and splitting
    ├── particle.js     # pooled particle system
    └── starfield.js    # decorative background
```

Each module has a single responsibility and a header comment explaining the *why*, not just the *what*.

---

## Tests

Twenty unit tests covering the math helpers, asteroid splitting rules, bullet lifetimes, and ship physics — including a check that drag behaves identically at any frame rate. They use Node's built-in test runner, so there is nothing to install:

```bash
node --test tests/game.test.mjs
```

```
# tests 20
# pass 20
# fail 0
```

---

## Notable implementation details

**Delta time.** The loop measures elapsed seconds between frames and multiplies every movement by it, then clamps the value so a backgrounded tab doesn't cause a huge simulation jump on return.

**Frame-rate independent drag.** Velocity decays with `Math.pow(friction, dt)` rather than a flat multiplier, so the ship loses the same fraction of speed per *second* regardless of how many frames were rendered.

**Circle collision with polygon rendering.** Asteroids are *drawn* as irregular polygons but *tested* as circles. This keeps collision detection to one distance comparison per pair while still looking hand-drawn.

**Deferred mutation.** Split fragments and destroyed entities are collected during collision resolution and applied afterward — mutating an array mid-iteration is a classic source of skipped elements and infinite chains.

**Object pooling.** The particle system pre-allocates its objects and cycles through them, avoiding thousands of allocations per second and the garbage-collection stutter that comes with them.

---

## Tuning it

Open `src/config.js`. Every number that affects feel lives there — ship acceleration, bullet lifetime, asteroid speeds and point values, wave pacing. Change one value, refresh, and see the difference.

---

## Deploy to GitHub Pages

```bash
git init
git add .
git commit -m "Asteroid Drift: vanilla JS canvas game"
git branch -M main
git remote add origin https://github.com/Ka4724/asteroid-drift.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Source: Deploy from a branch → `main` / `root` → Save.**

Your game will be live at `https://Ka4724.github.io/asteroid-drift/` within a minute or two. No build configuration needed — that's the upside of having no build step.

---

## License

MIT — see [LICENSE](LICENSE).
