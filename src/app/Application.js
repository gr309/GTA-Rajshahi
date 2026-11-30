import { APP_STATES, canTransitionAppState } from './ApplicationState.js';

/**
 * Centralized application lifecycle & browser visibility/focus coordinator.
 * Separates top-level app state (BOOTING, MAIN_MENU, LOADING, PLAYING, PAUSED, DEFEATED, RETURNING_TO_MENU, ERROR)
 * from world simulation so the world never updates while in Main Menu.
 */
export class Application {
  /**
   * @param {{
   *   onStateChange?: (next: string, prev: string) => void,
   *   onVisibilityHidden?: () => void,
   *   onVisibilityRestored?: () => void,
   * }} [opts]
   */
  constructor(opts = {}) {
    this.state = APP_STATES.BOOTING;
    this.onStateChange = opts.onStateChange ?? null;
    this.onVisibilityHidden = opts.onVisibilityHidden ?? null;
    this.onVisibilityRestored = opts.onVisibilityRestored ?? null;
    this._bound = false;

    this._onVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        this.onVisibilityHidden?.();
      } else {
        this.onVisibilityRestored?.();
      }
    };
    this._onWindowBlur = () => {
      this.onVisibilityHidden?.();
    };
    this._onWindowFocus = () => {
      this.onVisibilityRestored?.();
    };
  }

  bindBrowserEvents() {
    if (this._bound || typeof window === 'undefined' || typeof document === 'undefined') return;
    this._bound = true;
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('blur', this._onWindowBlur);
    window.addEventListener('focus', this._onWindowFocus);
  }

  /**
   * @param {string} nextState
   * @returns {boolean}
   */
  transitionTo(nextState) {
    if (!canTransitionAppState(this.state, nextState)) {
      return false;
    }
    const prev = this.state;
    this.state = nextState;
    if (prev !== nextState) {
      this.onStateChange?.(nextState, prev);
    }
    return true;
  }

  isPlaying() {
    return this.state === APP_STATES.PLAYING;
  }

  isMenu() {
    return this.state === APP_STATES.MAIN_MENU;
  }

  dispose() {
    if (!this._bound || typeof window === 'undefined' || typeof document === 'undefined') return;
    this._bound = false;
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    window.removeEventListener('blur', this._onWindowBlur);
    window.removeEventListener('focus', this._onWindowFocus);
  }
}
