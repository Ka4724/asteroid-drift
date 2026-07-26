/**
 * input.js
 * ---------------------------------------------------------------------------
 * Turns raw keyboard events into a simple object the game can ask questions of.
 *
 * The important idea here is the difference between:
 *
 *   isDown('ArrowUp')      -> "is the key held down RIGHT NOW?"  (continuous)
 *   wasPressed('KeyP')     -> "was it pressed since the last frame?" (one-shot)
 *
 * Thrusting should happen every frame the key is held, so it uses isDown().
 * Pausing should happen once per press, so it uses wasPressed(). Getting this
 * distinction right is what stops a single tap of "P" from toggling pause
 * sixty times in one second.
 */

export class Input {
  constructor(target = window) {
    /** Keys currently held down, stored as a Set of KeyboardEvent.code values. */
    this.held = new Set();

    /** Keys that went down since the last endFrame() call. */
    this.pressed = new Set();

    // Bind once and keep the references so we can remove the listeners later.
    this._onKeyDown = (event) => {
      // Stop the page scrolling when the player uses arrows/space.
      if (PREVENT_DEFAULT.has(event.code)) event.preventDefault();

      // event.repeat is true when the OS auto-repeats a held key. We ignore
      // those so "pressed" really means "the moment it went down".
      if (event.repeat) return;

      this.held.add(event.code);
      this.pressed.add(event.code);
    };

    this._onKeyUp = (event) => {
      this.held.delete(event.code);
    };

    // If the user alt-tabs away, we never receive the keyup. Clearing on blur
    // prevents the ship from thrusting forever when they come back.
    this._onBlur = () => this.held.clear();

    this._target = target;
    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
  }

  isDown(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Call once at the END of every frame to clear the one-shot presses. */
  endFrame() {
    this.pressed.clear();
  }

  /** Tidy up if the game is ever torn down. */
  destroy() {
    this._target.removeEventListener('keydown', this._onKeyDown);
    this._target.removeEventListener('keyup', this._onKeyUp);
    this._target.removeEventListener('blur', this._onBlur);
  }
}

/** Keys whose default browser behaviour would get in the way. */
const PREVENT_DEFAULT = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);
