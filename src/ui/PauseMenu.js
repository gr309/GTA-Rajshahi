import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Manages the Start Screen, Loading Indicator, Map Selector, and Pause Menu overlay.
 */
export class PauseMenu {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onStart: () => void,
   *   onResume: () => void,
   *   onResetPlayer: () => void,
   *   onQualityChange: (qualityId: string) => void,
   *   onMapChange: (mapId: string) => void,
   *   onToggleDevStats: (enabled: boolean) => void,
   *   initialQuality: string,
   *   initialMap: string,
   *   initialDevStats: boolean,
   * }} callbacks
   */
  constructor(root, callbacks) {
    this.root = root;
    this.callbacks = callbacks;

    this.el = document.createElement('div');
    this.el.className = 'menu-overlay ui-interactive';
    this.el.style.display = 'none';

    const qualityOptions = Object.values(GAME_CONFIG.qualityPresets)
      .map(
        (preset) =>
          `<option value="${preset.id}" ${
            preset.id === callbacks.initialQuality ? 'selected' : ''
          }>${preset.label}</option>`
      )
      .join('');

    const mapOptions = Object.values(GAME_CONFIG.maps)
      .map(
        (map) =>
          `<option value="${map.id}" ${
            map.id === callbacks.initialMap ? 'selected' : ''
          }>${map.label}</option>`
      )
      .join('');

    this.el.innerHTML = `
      <div class="menu-card">
        <div class="menu-badge">RAJSHAHI OPEN-WORLD PROTOTYPE &bull; V0.5</div>
        <h1 class="menu-title">PROJECT PADMA</h1>
        <p class="menu-subtitle" id="menu-subtitle">Shaheb Bazar (Zero Point), Rajshahi</p>

        <div id="menu-loading" class="menu-loading">
          <div class="spinner" aria-hidden="true"></div>
          <span id="menu-loading-text">Loading Rajshahi map and character...</span>
        </div>

        <div id="menu-content" class="menu-content" style="display: none;">
          <div class="menu-controls-grid">
            <div><kbd>W A S D</kbd> Move / Drive</div>
            <div><kbd>Shift</kbd> Run</div>
            <div><kbd>Space</kbd> Jump / Handbrake</div>
            <div><kbd>F</kbd> Enter / Exit Vehicle</div>
            <div><kbd>C</kbd> Vehicle Camera</div>
            <div><kbd>H</kbd> Horn &bull; <kbd>R</kbd> Recover</div>
          </div>

          <div class="menu-settings">
            <label class="menu-field">
              <span>World Map</span>
              <select id="menu-map-select">${mapOptions}</select>
            </label>
            <label class="menu-field">
              <span>Graphics Quality</span>
              <select id="menu-quality-select">${qualityOptions}</select>
            </label>
            <label class="menu-checkbox">
              <input type="checkbox" id="menu-dev-toggle" ${callbacks.initialDevStats ? 'checked' : ''} />
              <span>Show Telemetry &amp; Debug HUD</span>
            </label>
          </div>

          <div class="menu-actions" id="menu-start-actions">
            <button type="button" class="btn-primary" id="btn-start-game">
              Explore Rajshahi
            </button>
          </div>

          <div class="menu-actions" id="menu-pause-actions" style="display: none;">
            <button type="button" class="btn-primary" id="btn-resume-game">
              Resume
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-save">
              Save Game
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-load">
              Load Game
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-map">
              Map (M)
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-progress">
              Progress &amp; Achievements (P)
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-settings">
              Settings
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-controls">
              Controls
            </button>
            <button type="button" class="btn-secondary" id="btn-reset-player">
              Reset Position (R)
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-restart">
              Restart Session
            </button>
            <button type="button" class="btn-secondary" id="btn-pause-main-menu">
              Return to Main Menu
            </button>
          </div>

          <div class="menu-attribution" id="menu-attribution">
            Map data &copy; OpenStreetMap contributors (ODbL)
          </div>
        </div>
      </div>
    `;

    this.root.appendChild(this.el);

    this._loadingEl = /** @type {HTMLElement} */ (this.el.querySelector('#menu-loading'));
    this._loadingTextEl = /** @type {HTMLElement} */ (this.el.querySelector('#menu-loading-text'));
    this._contentEl = /** @type {HTMLElement} */ (this.el.querySelector('#menu-content'));
    this._subtitleEl = /** @type {HTMLElement} */ (this.el.querySelector('#menu-subtitle'));
    this._startActions = /** @type {HTMLElement} */ (this.el.querySelector('#menu-start-actions'));
    this._pauseActions = /** @type {HTMLElement} */ (this.el.querySelector('#menu-pause-actions'));
    this._attributionEl = /** @type {HTMLElement} */ (this.el.querySelector('#menu-attribution'));

    const startBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-start-game'));
    const resumeBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-resume-game'));
    const resetBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-reset-player'));
    const mapSelect = /** @type {HTMLSelectElement} */ (this.el.querySelector('#menu-map-select'));
    const qualitySelect = /** @type {HTMLSelectElement} */ (this.el.querySelector('#menu-quality-select'));
    const devToggle = /** @type {HTMLInputElement} */ (this.el.querySelector('#menu-dev-toggle'));

    startBtn.addEventListener('click', () => this.callbacks.onStart());
    resumeBtn.addEventListener('click', () => this.callbacks.onResume());
    resetBtn.addEventListener('click', () => this.callbacks.onResetPlayer());
    mapSelect.addEventListener('change', () => {
      this.callbacks.onMapChange(mapSelect.value);
    });
    qualitySelect.addEventListener('change', () => {
      this.callbacks.onQualityChange(qualitySelect.value);
    });
    devToggle.addEventListener('change', () => {
      this.callbacks.onToggleDevStats(devToggle.checked);
    });
    this.el.querySelector('#btn-pause-save')?.addEventListener('click', () => this.callbacks.onSaveGame?.());
    this.el.querySelector('#btn-pause-load')?.addEventListener('click', () => this.callbacks.onLoadGame?.());
    this.el.querySelector('#btn-pause-map')?.addEventListener('click', () => this.callbacks.onOpenMap?.());
    this.el.querySelector('#btn-pause-progress')?.addEventListener('click', () => this.callbacks.onOpenProgress?.());
    this.el.querySelector('#btn-pause-settings')?.addEventListener('click', () => this.callbacks.onOpenSettings?.());
    this.el.querySelector('#btn-pause-controls')?.addEventListener('click', () => this.callbacks.onOpenControls?.());
    this.el.querySelector('#btn-pause-restart')?.addEventListener('click', () => this.callbacks.onRestartSession?.());
    this.el.querySelector('#btn-pause-main-menu')?.addEventListener('click', () => this.callbacks.onReturnToMenu?.());
  }

  /** @param {string | null} attribution */
  setMapMeta(mapName, attribution) {
    this._subtitleEl.textContent = mapName;
    if (attribution) {
      this._attributionEl.textContent = `Map data ${attribution}`;
      this._attributionEl.style.display = 'block';
    } else {
      this._attributionEl.style.display = 'none';
    }
  }

  /** Show loading indicator state. */
  showLoading(message = 'Loading Rajshahi map and character...') {
    this.el.style.display = 'flex';
    this._loadingTextEl.textContent = message;
    this._loadingEl.style.display = 'flex';
    this._contentEl.style.display = 'none';
  }

  /** Transition to Start Game menu once world assets are ready. */
  showStartScreen(mapName = 'Shaheb Bazar (Zero Point)') {
    this.el.style.display = 'flex';
    this._loadingEl.style.display = 'none';
    this._contentEl.style.display = 'flex';
    this._subtitleEl.textContent = mapName;
    this._startActions.style.display = 'flex';
    this._pauseActions.style.display = 'none';
  }

  /** Show Pause menu. */
  showPauseScreen() {
    this.el.style.display = 'flex';
    this._loadingEl.style.display = 'none';
    this._contentEl.style.display = 'flex';
    this._subtitleEl.textContent = 'Game Paused';
    this._startActions.style.display = 'none';
    this._pauseActions.style.display = 'flex';
  }

  /** Hide overlay during active gameplay. */
  hide() {
    this.el.style.display = 'none';
  }

  dispose() {
    this.el.remove();
  }
}
