import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Main Menu overlay shown on application launch and after returning to menu.
 */
export class MainMenu {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   onContinue: () => void,
   *   onNewGame: (mapId: string) => void,
   *   onOpenLoad: () => void,
   *   onOpenSettings: () => void,
   *   onOpenControls: () => void,
   *   initialMap?: string,
   *   version?: string,
   * }} callbacks
   */
  constructor(root, callbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this._hasSave = false;
    this._confirmingNew = false;

    this.el = document.createElement('div');
    this.el.className = 'menu-overlay ui-interactive';
    this.el.id = 'main-menu-overlay';
    this.el.style.display = 'none';

    const mapOptions = Object.values(GAME_CONFIG.maps)
      .map(
        (m) =>
          `<option value="${m.id}" ${m.id === (callbacks.initialMap ?? GAME_CONFIG.defaultMap) ? 'selected' : ''}>${m.label}</option>`
      )
      .join('');

    this.el.innerHTML = `
      <div class="menu-card main-menu-card">
        <div class="menu-badge">RAJSHAHI OPEN-WORLD &bull; V${callbacks.version ?? '0.12.0'}</div>
        <h1 class="menu-title">PROJECT PADMA</h1>
        <p class="menu-subtitle" id="mm-subtitle">Shaheb Bazar (Zero Point), Rajshahi</p>

        <div class="mm-buttons">
          <button type="button" class="btn-primary" id="btn-mm-continue" disabled>Continue</button>
          <button type="button" class="btn-secondary" id="btn-mm-new-game">New Game</button>
          <button type="button" class="btn-secondary" id="btn-mm-load-game">Load Game</button>
          <button type="button" class="btn-secondary" id="btn-mm-settings">Settings</button>
          <button type="button" class="btn-secondary" id="btn-mm-controls">Controls</button>
          <button type="button" class="btn-secondary" id="btn-mm-credits">Credits</button>
        </div>

        <label class="menu-field" style="margin-top: 8px;">
          <span>Starting Map (New Game)</span>
          <select id="mm-map-select">${mapOptions}</select>
        </label>

        <div id="mm-confirm-new" class="mm-subpanel" style="display: none;">
          <p class="mm-warn">Starting a New Game will begin a fresh session (existing saved slots remain in Load Game, while Autosave will be updated on new progress). Start New Game?</p>
          <div class="mm-row-actions">
            <button type="button" class="btn-primary" id="btn-mm-confirm-new-yes">Start New Game</button>
            <button type="button" class="btn-secondary" id="btn-mm-confirm-new-no">Cancel</button>
          </div>
        </div>

        <div id="mm-credits-box" class="mm-subpanel" style="display: none;">
          <strong>Project Padma — V${callbacks.version ?? '0.12.0'}</strong>
          <p>Three.js + Vite Open-World Prototype inspired by Rajshahi, Bangladesh.</p>
          <p>Map Data: &copy; OpenStreetMap contributors (ODbL). Character &amp; Vehicle Models: Polyfork (CC BY 4.0). Boro Masjid Reference: Wikimedia Commons (CC BY-SA 4.0). Audio: Procedural Web Audio.</p>
        </div>

        <div class="menu-attribution">
          Project Padma V${callbacks.version ?? '0.12.0'} &bull; Local Browser Persistence (IndexedDB)
        </div>
      </div>
    `;

    this.root.appendChild(this.el);

    this._continueBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-continue'));
    this._newGameBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-new-game'));
    this._loadBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-load-game'));
    this._settingsBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-settings'));
    this._controlsBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-controls'));
    this._creditsBtn = /** @type {HTMLButtonElement} */ (this.el.querySelector('#btn-mm-credits'));
    this._mapSelect = /** @type {HTMLSelectElement} */ (this.el.querySelector('#mm-map-select'));
    this._confirmBox = /** @type {HTMLElement} */ (this.el.querySelector('#mm-confirm-new'));
    this._creditsBox = /** @type {HTMLElement} */ (this.el.querySelector('#mm-credits-box'));

    this._continueBtn.addEventListener('click', () => {
      if (!this._hasSave) return;
      this.callbacks.onContinue();
    });
    this._newGameBtn.addEventListener('click', () => {
      if (this._hasSave && !this._confirmingNew) {
        this._confirmingNew = true;
        this._confirmBox.style.display = 'block';
        return;
      }
      this.callbacks.onNewGame(this._mapSelect.value);
    });
    this.el.querySelector('#btn-mm-confirm-new-yes').addEventListener('click', () => {
      this._confirmingNew = false;
      this._confirmBox.style.display = 'none';
      this.callbacks.onNewGame(this._mapSelect.value);
    });
    this.el.querySelector('#btn-mm-confirm-new-no').addEventListener('click', () => {
      this._confirmingNew = false;
      this._confirmBox.style.display = 'none';
    });
    this._loadBtn.addEventListener('click', () => this.callbacks.onOpenLoad());
    this._settingsBtn.addEventListener('click', () => this.callbacks.onOpenSettings());
    this._controlsBtn.addEventListener('click', () => this.callbacks.onOpenControls());
    this._creditsBtn.addEventListener('click', () => {
      this._creditsBox.style.display = this._creditsBox.style.display === 'none' ? 'block' : 'none';
    });
  }

  /** @param {boolean} hasSave */
  setHasSave(hasSave) {
    this._hasSave = Boolean(hasSave);
    this._continueBtn.disabled = !this._hasSave;
  }

  show() {
    this._confirmingNew = false;
    this._confirmBox.style.display = 'none';
    this.el.style.display = 'flex';
  }

  hide() {
    this.el.style.display = 'none';
  }

  dispose() {
    this.el.remove();
  }
}
