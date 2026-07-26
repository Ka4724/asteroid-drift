/**
 * audio.js
 * ---------------------------------------------------------------------------
 * Sound effects generated at runtime with the Web Audio API — no .mp3 files,
 * no downloads, nothing to load. Every sound is a short oscillator tone shaped
 * by a volume envelope.
 *
 * The pattern for one sound is always the same three steps:
 *   1. Create an oscillator (the raw tone) and a gain node (the volume knob).
 *   2. Schedule the volume to fall to silence over a few hundred milliseconds.
 *   3. Start the oscillator and stop it when the envelope finishes.
 *
 * Browsers refuse to play audio until the user interacts with the page, so we
 * only create the AudioContext after the first click or keypress.
 */

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Called after the first user gesture (clicking "Start Game"). */
  unlock() {
    if (this.ctx) {
      // Browsers can suspend the context when a tab is backgrounded.
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) this.ctx = new Ctx();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /**
   * Play a single shaped tone.
   *
   * @param {object} options
   * @param {number} options.freq      starting frequency in Hz
   * @param {number} [options.endFreq] frequency to slide to (for pew/zap sounds)
   * @param {string} [options.type]    oscillator waveform
   * @param {number} [options.duration] length in seconds
   * @param {number} [options.volume]  peak volume, 0..1
   */
  tone({ freq, endFreq = null, type = 'square', duration = 0.12, volume = 0.14 }) {
    if (!this.ctx || this.muted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      // A smooth glide from one pitch to another — this is what makes a
      // laser sound like a laser instead of a beep.
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + duration);
    }

    // Envelope: snap up to full volume, then decay to (near) silence.
    // We ramp to 0.0001 rather than 0 because exponential ramps can't reach zero.
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  /** Short burst of filtered noise — used for explosions. */
  noise({ duration = 0.3, volume = 0.2 } = {}) {
    if (!this.ctx || this.muted) return;

    const now = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Fill the buffer with random samples (white noise) that fade out.
    for (let i = 0; i < sampleCount; i++) {
      const fade = 1 - i / sampleCount;
      data[i] = (Math.random() * 2 - 1) * fade * fade;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    // A low-pass filter removes the high frequencies, turning a harsh hiss
    // into something that reads as a rumble.
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(200, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter).connect(gain).connect(this.ctx.destination);
    source.start(now);
  }

  // ---- Named sound effects -------------------------------------------------
  // Naming these keeps the game code readable: `audio.shoot()` says what it
  // means; a raw `tone({freq: 880, ...})` call in the middle of game logic
  // does not.

  shoot()      { this.tone({ freq: 820, endFreq: 220, type: 'square',   duration: 0.10, volume: 0.09 }); }
  thrust()     { this.tone({ freq: 90,  endFreq: 70,  type: 'sawtooth', duration: 0.08, volume: 0.04 }); }
  hyperspace() { this.tone({ freq: 180, endFreq: 1200, type: 'sine',    duration: 0.28, volume: 0.10 }); }
  bonus()      { this.tone({ freq: 660, endFreq: 1320, type: 'triangle', duration: 0.30, volume: 0.12 }); }
  waveClear()  { this.tone({ freq: 440, endFreq: 880,  type: 'triangle', duration: 0.40, volume: 0.12 }); }

  bang(size) {
    const volumes = { large: 0.26, medium: 0.20, small: 0.14 };
    const lengths = { large: 0.42, medium: 0.30, small: 0.20 };
    this.noise({ duration: lengths[size] ?? 0.25, volume: volumes[size] ?? 0.18 });
  }

  playerDeath() {
    this.noise({ duration: 0.7, volume: 0.3 });
    this.tone({ freq: 300, endFreq: 40, type: 'sawtooth', duration: 0.7, volume: 0.12 });
  }
}
