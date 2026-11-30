/**
 * Tabbed Settings Modal for Graphics, Audio, and Gameplay settings.
 */
export class SettingsPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   settingsManager: import('../settings/SettingsManager.js').SettingsManager,
   *   onApplyGraphics?: (gfx: any) => void,
   *   onApplyAudio?: (audio: any) => void,
   *   onApplyGameplay?: (gameplay: any) => void,
   *   onClose?: () => void,
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this._tab = 'graphics';

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'settings-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="gp-modal-card" style="max-width: 660px;">
        <div class="gp-modal-header">
          <div>
            <h2>Settings</h2>
            <p class="gp-modal-sub">Persisted independently from game saves</p>
          </div>
          <button type="button" class="gp-close-btn" id="btn-set-close">&times;</button>
        </div>

        <div class="gp-tabs">
          <button type="button" class="gp-tab active" data-tab="graphics">Graphics</button>
          <button type="button" class="gp-tab" data-tab="audio">Audio</button>
          <button type="button" class="gp-tab" data-tab="gameplay">Gameplay</button>
        </div>

        <div id="set-body" class="set-body"></div>

        <div class="gp-modal-footer">
          <button type="button" class="btn-secondary" id="btn-set-reset">Reset All to Defaults</button>
          <button type="button" class="btn-primary" id="btn-set-done">Done</button>
        </div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._bodyEl = /** @type {HTMLElement} */ (this.el.querySelector('#set-body'));

    this.el.querySelector('#btn-set-close').addEventListener('click', () => this.close());
    this.el.querySelector('#btn-set-done').addEventListener('click', () => this.close());
    this.el.querySelector('#btn-set-reset').addEventListener('click', () => {
      this.deps.settingsManager.resetAll();
      this._notifyAll();
      this.render();
    });

    this.el.querySelectorAll('.gp-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._tab = btn.getAttribute('data-tab') || 'graphics';
        this.el.querySelectorAll('.gp-tab').forEach((b) => b.classList.toggle('active', b === btn));
        this.render();
      });
    });
  }

  open(tab = 'graphics') {
    this._tab = tab;
    this.el.querySelectorAll('.gp-tab').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    this.isOpen = true;
    this.el.style.display = 'flex';
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  _notifyAll() {
    const s = this.deps.settingsManager.settings;
    this.deps.onApplyGraphics?.(s.graphics);
    this.deps.onApplyAudio?.(s.audio);
    this.deps.onApplyGameplay?.(s.gameplay);
  }

  render() {
    const s = this.deps.settingsManager.settings;
    if (this._tab === 'graphics') {
      const g = s.graphics;
      this._bodyEl.innerHTML = `
        <div class="set-grid">
          <label class="menu-field">
            <span>Quality Preset</span>
            <select id="set-gfx-preset">
              <option value="low" ${g.preset === 'low' ? 'selected' : ''}>Low</option>
              <option value="medium" ${g.preset === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${g.preset === 'high' ? 'selected' : ''}>High</option>
              <option value="custom" ${g.preset === 'custom' ? 'selected' : ''}>Custom</option>
            </select>
          </label>
          <label class="menu-field">
            <span>Resolution Scale (${Math.round(g.resolutionScale * 100)}%)</span>
            <input type="range" id="set-gfx-res" min="0.5" max="1.25" step="0.05" value="${g.resolutionScale}" />
          </label>
          <label class="menu-field">
            <span>Max Pixel Ratio (${g.maxDpr}x)</span>
            <input type="range" id="set-gfx-dpr" min="0.5" max="2.0" step="0.25" value="${g.maxDpr}" />
          </label>
          <label class="menu-field">
            <span>Shadow Quality</span>
            <select id="set-gfx-shadowq">
              <option value="low" ${g.shadowQuality === 'low' ? 'selected' : ''}>Low (512px)</option>
              <option value="medium" ${g.shadowQuality === 'medium' ? 'selected' : ''}>Medium (1024px)</option>
              <option value="high" ${g.shadowQuality === 'high' ? 'selected' : ''}>High (2048px)</option>
            </select>
          </label>
          <label class="menu-field">
            <span>View Distance (${g.viewDistance}m)</span>
            <input type="range" id="set-gfx-vd" min="160" max="600" step="20" value="${g.viewDistance}" />
          </label>
          <label class="menu-field">
            <span>Traffic Density</span>
            <select id="set-gfx-traffic">
              <option value="low" ${g.trafficDensity === 'low' ? 'selected' : ''}>Low (6)</option>
              <option value="medium" ${g.trafficDensity === 'medium' ? 'selected' : ''}>Medium (12)</option>
              <option value="high" ${g.trafficDensity === 'high' ? 'selected' : ''}>High (20)</option>
            </select>
          </label>
          <label class="menu-field">
            <span>Pedestrian Density</span>
            <select id="set-gfx-peds">
              <option value="low" ${g.pedestrianDensity === 'low' ? 'selected' : ''}>Low (12)</option>
              <option value="medium" ${g.pedestrianDensity === 'medium' ? 'selected' : ''}>Medium (25)</option>
              <option value="high" ${g.pedestrianDensity === 'high' ? 'selected' : ''}>High (40)</option>
            </select>
          </label>
          <label class="menu-field">
            <span>FPS Limit</span>
            <select id="set-gfx-fps">
              <option value="0" ${g.fpsLimit === 0 ? 'selected' : ''}>Unlimited</option>
              <option value="30" ${g.fpsLimit === 30 ? 'selected' : ''}>30 FPS</option>
              <option value="60" ${g.fpsLimit === 60 ? 'selected' : ''}>60 FPS</option>
            </select>
          </label>
        </div>
        <div class="set-checks">
          <label class="menu-checkbox"><input type="checkbox" id="set-gfx-shadows" ${g.shadowsEnabled ? 'checked' : ''} /><span>Shadows Enabled</span></label>
          <label class="menu-checkbox"><input type="checkbox" id="set-gfx-dev" ${g.showDevStats ? 'checked' : ''} /><span>Show Developer Telemetry HUD</span></label>
          <label class="menu-checkbox"><input type="checkbox" id="set-gfx-aa" ${g.antialias ? 'checked' : ''} /><span>Anti-aliasing (requires reload)</span></label>
        </div>
      `;
      this._bindGraphics();
      return;
    }

    if (this._tab === 'audio') {
      const a = s.audio;
      const sliders = [
        ['masterVolume', 'Master Volume'],
        ['musicVolume', 'Music Volume'],
        ['sfxVolume', 'SFX Volume'],
        ['ambientVolume', 'Ambient Volume'],
        ['vehicleVolume', 'Vehicle Volume'],
        ['uiVolume', 'UI Volume'],
      ];
      this._bodyEl.innerHTML = `
        <div class="set-grid">
          ${sliders
            .map(
              ([key, label]) => `
            <label class="menu-field">
              <span>${label} (${Math.round(a[key] * 100)}%)</span>
              <input type="range" data-audio-key="${key}" min="0" max="1" step="0.05" value="${a[key]}" />
            </label>`
            )
            .join('')}
        </div>
        <div class="set-checks">
          <label class="menu-checkbox"><input type="checkbox" id="set-aud-mute" ${a.muteAll ? 'checked' : ''} /><span>Mute All Audio</span></label>
          <label class="menu-checkbox"><input type="checkbox" id="set-aud-inactive" ${a.muteOnInactive ? 'checked' : ''} /><span>Mute When Tab Inactive</span></label>
        </div>
      `;
      this._bindAudio();
      return;
    }

    const gp = s.gameplay;
    this._bodyEl.innerHTML = `
      <div class="set-grid">
        <label class="menu-field">
          <span>Autosave Interval (${gp.autosaveIntervalSeconds}s)</span>
          <input type="range" id="set-gp-autosave-int" min="30" max="300" step="30" value="${gp.autosaveIntervalSeconds}" />
        </label>
        <label class="menu-field">
          <span>Camera Sensitivity (${gp.cameraSensitivity.toFixed(1)}x)</span>
          <input type="range" id="set-gp-sens" min="0.4" max="2.5" step="0.1" value="${gp.cameraSensitivity}" />
        </label>
      </div>
      <div class="set-checks">
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-autosave" ${gp.autosaveEnabled ? 'checked' : ''} /><span>Autosave Enabled</span></label>
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-hints" ${gp.tutorialHints ? 'checked' : ''} /><span>Tutorial Hints</span></label>
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-prompts" ${gp.interactionPrompts ? 'checked' : ''} /><span>Interaction Prompts</span></label>
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-invert" ${gp.invertY ? 'checked' : ''} /><span>Invert Camera Y</span></label>
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-hud" ${gp.hudVisible ? 'checked' : ''} /><span>HUD Visible</span></label>
        <label class="menu-checkbox"><input type="checkbox" id="set-gp-minimap" ${gp.minimapVisible ? 'checked' : ''} /><span>Minimap Visible</span></label>
      </div>
    `;
    this._bindGameplay();
  }

  _bindGraphics() {
    const mgr = this.deps.settingsManager;
    const apply = (patch) => {
      mgr.updateSection('graphics', patch);
      this.deps.onApplyGraphics?.(mgr.settings.graphics);
      this.render();
    };
    this._bodyEl.querySelector('#set-gfx-preset')?.addEventListener('change', (e) => {
      const val = /** @type {HTMLSelectElement} */ (e.target).value;
      if (val !== 'custom') {
        mgr.applyGraphicsPreset(val);
        this.deps.onApplyGraphics?.(mgr.settings.graphics);
        this.render();
      }
    });
    this._bodyEl.querySelector('#set-gfx-res')?.addEventListener('input', (e) => {
      apply({ resolutionScale: Number(/** @type {HTMLInputElement} */ (e.target).value) });
    });
    this._bodyEl.querySelector('#set-gfx-dpr')?.addEventListener('input', (e) => {
      apply({ maxDpr: Number(/** @type {HTMLInputElement} */ (e.target).value) });
    });
    this._bodyEl.querySelector('#set-gfx-shadowq')?.addEventListener('change', (e) => {
      apply({ shadowQuality: /** @type {HTMLSelectElement} */ (e.target).value });
    });
    this._bodyEl.querySelector('#set-gfx-vd')?.addEventListener('input', (e) => {
      apply({ viewDistance: Number(/** @type {HTMLInputElement} */ (e.target).value) });
    });
    this._bodyEl.querySelector('#set-gfx-traffic')?.addEventListener('change', (e) => {
      apply({ trafficDensity: /** @type {HTMLSelectElement} */ (e.target).value });
    });
    this._bodyEl.querySelector('#set-gfx-peds')?.addEventListener('change', (e) => {
      apply({ pedestrianDensity: /** @type {HTMLSelectElement} */ (e.target).value });
    });
    this._bodyEl.querySelector('#set-gfx-fps')?.addEventListener('change', (e) => {
      apply({ fpsLimit: Number(/** @type {HTMLSelectElement} */ (e.target).value) });
    });
    this._bodyEl.querySelector('#set-gfx-shadows')?.addEventListener('change', (e) => {
      apply({ shadowsEnabled: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gfx-dev')?.addEventListener('change', (e) => {
      apply({ showDevStats: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gfx-aa')?.addEventListener('change', (e) => {
      apply({ antialias: /** @type {HTMLInputElement} */ (e.target).checked });
    });
  }

  _bindAudio() {
    const mgr = this.deps.settingsManager;
    this._bodyEl.querySelectorAll('input[data-audio-key]').forEach((el) => {
      el.addEventListener('input', (e) => {
        const key = el.getAttribute('data-audio-key');
        const val = Number(/** @type {HTMLInputElement} */ (e.target).value);
        mgr.updateSection('audio', { [key]: val });
        this.deps.onApplyAudio?.(mgr.settings.audio);
        const span = el.previousElementSibling;
        if (span) span.textContent = `${span.textContent.split(' (')[0]} (${Math.round(val * 100)}%)`;
      });
    });
    this._bodyEl.querySelector('#set-aud-mute')?.addEventListener('change', (e) => {
      mgr.updateSection('audio', { muteAll: /** @type {HTMLInputElement} */ (e.target).checked });
      this.deps.onApplyAudio?.(mgr.settings.audio);
    });
    this._bodyEl.querySelector('#set-aud-inactive')?.addEventListener('change', (e) => {
      mgr.updateSection('audio', { muteOnInactive: /** @type {HTMLInputElement} */ (e.target).checked });
      this.deps.onApplyAudio?.(mgr.settings.audio);
    });
  }

  _bindGameplay() {
    const mgr = this.deps.settingsManager;
    const apply = (patch) => {
      mgr.updateSection('gameplay', patch);
      this.deps.onApplyGameplay?.(mgr.settings.gameplay);
    };
    this._bodyEl.querySelector('#set-gp-autosave-int')?.addEventListener('input', (e) => {
      apply({ autosaveIntervalSeconds: Number(/** @type {HTMLInputElement} */ (e.target).value) });
      this.render();
    });
    this._bodyEl.querySelector('#set-gp-sens')?.addEventListener('input', (e) => {
      apply({ cameraSensitivity: Number(/** @type {HTMLInputElement} */ (e.target).value) });
      this.render();
    });
    this._bodyEl.querySelector('#set-gp-autosave')?.addEventListener('change', (e) => {
      apply({ autosaveEnabled: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gp-hints')?.addEventListener('change', (e) => {
      apply({ tutorialHints: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gp-prompts')?.addEventListener('change', (e) => {
      apply({ interactionPrompts: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gp-invert')?.addEventListener('change', (e) => {
      apply({ invertY: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gp-hud')?.addEventListener('change', (e) => {
      apply({ hudVisible: /** @type {HTMLInputElement} */ (e.target).checked });
    });
    this._bodyEl.querySelector('#set-gp-minimap')?.addEventListener('change', (e) => {
      apply({ minimapVisible: /** @type {HTMLInputElement} */ (e.target).checked });
    });
  }

  dispose() {
    this.el.remove();
  }
}
