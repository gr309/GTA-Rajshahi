const LOADING_TIPS = [
  'Tip: Press [M] at any time to open the full-screen Rajshahi map and set custom waypoints.',
  'Tip: Press [J] for Jobs or [K] for Chapter 1 Story Missions.',
  'Tip: Save your progress in the Pause Menu ([Esc]) or rely on automatic milestone saves.',
  'Tip: Visit Zero Point Vehicle Service to repair damaged vehicles for ৳150.',
  'Tip: You can customize graphics quality, audio channels, and key bindings in Settings.',
];

/**
 * Reusable staged Loading Screen displaying real stage progress (or indeterminate bar),
 * map/asset/save status, gameplay tips, and recoverable error messages.
 */
export class LoadingScreen {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root;
    this.el = document.createElement('div');
    this.el.className = 'menu-overlay ui-interactive';
    this.el.id = 'loading-screen-overlay';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="menu-card loading-card">
        <div class="menu-badge">PROJECT PADMA &bull; LOADING SESSION</div>
        <h2 class="loading-stage-title" id="ls-stage">Initializing game systems...</h2>
        <div class="ls-progress-track">
          <div class="ls-progress-fill" id="ls-progress-fill" style="width: 0%;"></div>
        </div>
        <div class="ls-meta-row">
          <span id="ls-percent">0%</span>
          <span id="ls-detail">Preparing engine...</span>
        </div>
        <div class="ls-tip" id="ls-tip"></div>
        <div class="ls-error" id="ls-error" style="display: none;"></div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._stageEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-stage'));
    this._fillEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-progress-fill'));
    this._percentEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-percent'));
    this._detailEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-detail'));
    this._tipEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-tip'));
    this._errorEl = /** @type {HTMLElement} */ (this.el.querySelector('#ls-error'));
  }

  /**
   * @param {string} stageTitle
   * @param {number | null} percent Null uses indeterminate styling instead of fabricated percentages
   * @param {string} [detail='']
   */
  show(stageTitle = 'Initializing...', percent = null, detail = '') {
    this.el.style.display = 'flex';
    this._errorEl.style.display = 'none';
    this._stageEl.textContent = stageTitle;
    this._detailEl.textContent = detail;
    const tipIdx = Math.floor(Date.now() / 5000) % LOADING_TIPS.length;
    this._tipEl.textContent = LOADING_TIPS[tipIdx];

    if (typeof percent === 'number' && Number.isFinite(percent)) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      this._fillEl.classList.remove('ls-indeterminate');
      this._fillEl.style.width = `${clamped}%`;
      this._percentEl.textContent = `${clamped}%`;
    } else {
      this._fillEl.classList.add('ls-indeterminate');
      this._fillEl.style.width = '40%';
      this._percentEl.textContent = 'Working...';
    }
  }

  showError(message) {
    this.el.style.display = 'flex';
    this._errorEl.textContent = message;
    this._errorEl.style.display = 'block';
  }

  hide() {
    this.el.style.display = 'none';
  }

  dispose() {
    this.el.remove();
  }
}
