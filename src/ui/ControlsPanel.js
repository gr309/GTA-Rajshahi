import {
  DEFAULT_INPUT_BINDINGS,
  INPUT_ACTION_LABELS,
  InputBindings,
  formatBindingCode,
} from '../input/InputBindings.js';

/**
 * Interactive Control Customization modal allowing key/mouse rebinding with
 * conflict detection and reset-to-defaults.
 */
export class ControlsPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   settingsManager: import('../settings/SettingsManager.js').SettingsManager,
   *   onBindingsChanged?: (bindings: Record<string, string>) => void,
   *   onClose?: () => void,
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this._listeningAction = null;

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'controls-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="gp-modal-card" style="max-width: 620px;">
        <div class="gp-modal-header">
          <div>
            <h2>Controls &amp; Key Bindings</h2>
            <p class="gp-modal-sub">Click a key button and press a new key to rebind (Esc cancels)</p>
          </div>
          <button type="button" class="gp-close-btn" id="btn-ctrl-close">&times;</button>
        </div>

        <div id="ctrl-status" class="sl-status" style="display: none;"></div>
        <div id="ctrl-list" class="gp-list"></div>

        <div class="gp-modal-footer">
          <button type="button" class="btn-secondary" id="btn-ctrl-reset">Reset to Defaults</button>
          <button type="button" class="btn-primary" id="btn-ctrl-done">Done</button>
        </div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._statusEl = /** @type {HTMLElement} */ (this.el.querySelector('#ctrl-status'));
    this._listEl = /** @type {HTMLElement} */ (this.el.querySelector('#ctrl-list'));

    this.el.querySelector('#btn-ctrl-close').addEventListener('click', () => this.close());
    this.el.querySelector('#btn-ctrl-done').addEventListener('click', () => this.close());
    this.el.querySelector('#btn-ctrl-reset').addEventListener('click', () => {
      this._listeningAction = null;
      this.deps.settingsManager.updateSection('controls', { ...DEFAULT_INPUT_BINDINGS });
      this.deps.onBindingsChanged?.(this.deps.settingsManager.settings.controls);
      this._setStatus('Controls reset to defaults.', false);
      this.render();
    });

    this._onCaptureKey = this._onCaptureKey.bind(this);
  }

  open() {
    this.isOpen = true;
    this._listeningAction = null;
    this._statusEl.style.display = 'none';
    this.el.style.display = 'flex';
    window.addEventListener('keydown', this._onCaptureKey, true);
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._listeningAction = null;
    window.removeEventListener('keydown', this._onCaptureKey, true);
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  _setStatus(msg, isError = false) {
    this._statusEl.textContent = msg;
    this._statusEl.className = isError ? 'sl-status sl-error' : 'sl-status sl-ok';
    this._statusEl.style.display = 'block';
  }

  _onCaptureKey(e) {
    if (!this._listeningAction) return;
    e.preventDefault();
    e.stopPropagation();

    if (e.code === 'Escape') {
      this._listeningAction = null;
      this.render();
      return;
    }

    const action = this._listeningAction;
    const mgr = this.deps.settingsManager;
    const ib = new InputBindings(mgr.settings.controls);
    const res = ib.setBinding(action, e.code, false);

    if (!res.ok) {
      this._setStatus(res.reason || 'Key conflict detected.', true);
      this._listeningAction = null;
      this.render();
      return;
    }

    mgr.updateSection('controls', ib.toJSON());
    this.deps.onBindingsChanged?.(mgr.settings.controls);
    this._setStatus(`Bound "${INPUT_ACTION_LABELS[action] ?? action}" to ${formatBindingCode(e.code)}.`, false);
    this._listeningAction = null;
    this.render();
  }

  render() {
    const bindings = this.deps.settingsManager.settings.controls;
    this._listEl.innerHTML = '';

    for (const action of Object.keys(DEFAULT_INPUT_BINDINGS)) {
      const code = bindings[action] ?? DEFAULT_INPUT_BINDINGS[action];
      const row = document.createElement('div');
      row.className = 'gp-row';
      const isListening = this._listeningAction === action;
      const isMouse = code.startsWith('Mouse');

      row.innerHTML = `
        <div class="gp-row-info">
          <strong>${INPUT_ACTION_LABELS[action] ?? action}</strong>
          <span>Action: ${action}</span>
        </div>
        <div class="gp-row-actions">
          <button type="button" class="${isListening ? 'btn-primary' : 'btn-secondary'}" ${isMouse ? 'disabled title="Mouse button fixed"' : ''}>
            ${isListening ? 'Press Key...' : formatBindingCode(code)}
          </button>
        </div>
      `;

      const btn = row.querySelector('button');
      if (!isMouse) {
        btn.addEventListener('click', () => {
          this._listeningAction = action;
          this.render();
        });
      }
      this._listEl.appendChild(row);
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onCaptureKey, true);
    this.el.remove();
  }
}
