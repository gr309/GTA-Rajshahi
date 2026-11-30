import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Non-graphic defeat & clinic respawn transition modal.
 */
export class DefeatPanel {
  /**
   * @param {HTMLElement} root
   * @param {{ onRespawn: () => void }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this.el = document.createElement('div');
    this.el.id = 'defeat-panel';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);
  }

  open(info, clinicName) {
    this.isOpen = true;
    const c = GAMEPLAY_CONFIG.currencySymbol;
    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2 style="color:#f87171;">INCAPACITATED</h2>
            <div class="gp-modal-sub">Medical treatment required at ${clinicName ?? 'Fictional Clinic'}</div>
          </div>
        </div>
        <div class="gp-modal-body">
          <div class="gp-card">
            <div class="gp-card-title">Recovery Summary</div>
            <div class="gp-card-sub">Cause: <strong>${info?.category ?? 'Injury'}</strong></div>
            <div class="gp-card-sub">Medical Treatment Fee: <strong>${c}${info?.fee ?? 100}</strong> (capped to affordable balance)</div>
          </div>
          <div class="gp-actions">
            <button type="button" class="gp-btn gp-btn-primary" id="btn-respawn-continue">Respawn at Clinic</button>
          </div>
        </div>
      </div>
    `;
    this.el.style.display = 'flex';
    this.el.querySelector('#btn-respawn-continue')?.addEventListener('click', () => this.close());
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onRespawn?.();
  }

  dispose() {
    this.el.remove();
  }
}
