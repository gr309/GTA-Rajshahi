import { InputBindings } from './InputBindings.js';

/**
 * Handles keyboard state, mouse movement/wheel deltas, action bindings, and Pointer Lock lifecycle
 * with graceful fallback when pointer lock is unavailable or rejected.
 */
export class InputManager {
  /**
   * @param {HTMLElement} targetElement
   * @param {Record<string, string>} [initialBindings]
   */
  constructor(targetElement, initialBindings = {}) {
    this.targetElement = targetElement;
    this.bindings = new InputBindings(initialBindings);
    this.mouseSensitivity = 1.0;
    this.invertY = false;

    /** @type {Set<string>} */
    this._keysDown = new Set();
    /** @type {Set<string>} */
    this._keysJustPressed = new Set();
    /** @type {Set<number>} */
    this._mouseDown = new Set();
    /** @type {Set<number>} */
    this._mouseJustPressed = new Set();

    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
    this._wheelDelta = 0;
    this.isPointerLocked = false;
    this.pointerLockSupported = 'pointerLockElement' in document;

    /** @type {((locked: boolean) => void) | null} */
    this.onPointerLockChange = null;
    /** @type {((err: Event) => void) | null} */
    this.onPointerLockError = null;
    /** @type {(() => void) | null} */
    this.onPauseRequested = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onPointerLockError = this._onPointerLockError.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('pointerlockerror', this._onPointerLockError);
  }

  /** Request browser pointer lock safely. */
  requestPointerLock() {
    if (!this.pointerLockSupported || this.isPointerLocked) return;
    try {
      const result = this.targetElement.requestPointerLock();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {
          // Pointer lock rejection (e.g. headless browser or user gesture timing) is non-fatal
        });
      }
    } catch {
      // Ignore synchronous pointer lock errors gracefully
    }
  }

  /** Exit browser pointer lock if active. */
  exitPointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  /** @param {Record<string, string>} bindingsMap */
  setBindings(bindingsMap) {
    this.bindings = new InputBindings(bindingsMap);
  }

  /** @param {string} action */
  isActionDown(action) {
    const code = this.bindings.getCode(action);
    if (!code) return false;
    if (code.startsWith('Mouse')) {
      const btn = Number(code.slice(5));
      return this.isMouseDown(btn);
    }
    if (action === 'sprint' && code === 'ShiftLeft') {
      return this.isKeyDown('ShiftLeft') || this.isKeyDown('ShiftRight');
    }
    return this.isKeyDown(code);
  }

  /** @param {string} action */
  consumeActionPress(action) {
    const code = this.bindings.getCode(action);
    if (!code) return false;
    if (code.startsWith('Mouse')) {
      const btn = Number(code.slice(5));
      return this.consumeMousePress(btn);
    }
    return this.consumeKeyPress(code);
  }

  /** @param {string} code */
  isKeyDown(code) {
    return this._keysDown.has(code);
  }

  /**
   * Returns true once per key press and clears the latch.
   * @param {string} code
   */
  consumeKeyPress(code) {
    if (this._keysJustPressed.has(code)) {
      this._keysJustPressed.delete(code);
      return true;
    }
    return false;
  }

  /**
   * Read and reset accumulated mouse movement since the last frame.
   * @param {{ x: number, y: number }} out
   */
  consumeMouseDelta(out) {
    out.x = this._mouseDeltaX * this.mouseSensitivity;
    out.y = this._mouseDeltaY * this.mouseSensitivity * (this.invertY ? -1 : 1);
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
  }

  /** Read and reset accumulated mouse-wheel zoom delta. */
  consumeWheelDelta() {
    const val = this._wheelDelta;
    this._wheelDelta = 0;
    return val;
  }

  isMouseDown(button) {
    return this._mouseDown.has(button);
  }

  consumeMousePress(button) {
    if (this._mouseJustPressed.has(button)) {
      this._mouseJustPressed.delete(button);
      return true;
    }
    return false;
  }

  /** Clear buffered one-shot presses and deltas across mode transitions. */
  clearPendingPresses() {
    this._keysJustPressed.clear();
    this._mouseJustPressed.clear();
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
    this._wheelDelta = 0;
  }

  /** Clear held inputs (e.g. when pausing or losing focus). */
  clear() {
    this._keysDown.clear();
    this._mouseDown.clear();
    this.clearPendingPresses();
  }

  /** @param {KeyboardEvent} e */
  _onKeyDown(e) {
    const pauseCode = this.bindings.getCode('pause') ?? 'Escape';
    if (e.code === pauseCode || e.code === 'Escape') {
      if (this.onPauseRequested) this.onPauseRequested();
      return;
    }

    if (!this._keysDown.has(e.code)) {
      this._keysJustPressed.add(e.code);
    }
    this._keysDown.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
    }
  }

  /** @param {KeyboardEvent} e */
  _onKeyUp(e) {
    this._keysDown.delete(e.code);
  }

  /** @param {MouseEvent} e */
  _onMouseDown(e) {
    if (!this.isPointerLocked) return;
    if (!this._mouseDown.has(e.button)) {
      this._mouseJustPressed.add(e.button);
    }
    this._mouseDown.add(e.button);
  }

  /** @param {MouseEvent} e */
  _onMouseUp(e) {
    this._mouseDown.delete(e.button);
  }

  /** @param {MouseEvent} e */
  _onMouseMove(e) {
    if (!this.isPointerLocked) return;
    this._mouseDeltaX += Math.max(-120, Math.min(120, e.movementX));
    this._mouseDeltaY += Math.max(-120, Math.min(120, e.movementY));
  }

  /** @param {WheelEvent} e */
  _onWheel(e) {
    if (!this.isPointerLocked) return;
    this._wheelDelta += Math.max(-150, Math.min(150, e.deltaY));
  }

  _onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.targetElement;
    if (this.onPointerLockChange) {
      this.onPointerLockChange(this.isPointerLocked);
    }
  }

  /** @param {Event} e */
  _onPointerLockError(e) {
    this.isPointerLocked = false;
    if (this.onPointerLockError) {
      this.onPointerLockError(e);
    }
  }

  _onBlur() {
    this.clear();
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('pointerlockerror', this._onPointerLockError);
  }
}
