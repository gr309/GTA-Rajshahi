import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Simple arrest & release screen transition showing fine paid and station release.
 */
export class ArrestPanel {
  /**
   * @param {HTMLElement} root
   * @param {{ onContinue: () => void }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this.el = document.createElement('div');
    this.el.id = 'arrest-panel';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);
  }

  open(summary, stationName) {
    this.isOpen = true;
    const c = GAMEPLAY_CONFIG.currencySymbol;
    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2 style="color:#f87171;">ARRESTED</h2>
            <div class="gp-modal-sub">${summary?.reason ?? 'Apprehended by law enforcement'}</div>
          </div>
        </div>
        <div class="gp-modal-body">
          <div class="gp-card">
            <div class="gp-card-title">Fictional Citation Summary</div>
            <div class="gp-card-sub">Wanted Level: <strong>${summary?.wantedLevel ?? 1} Star(s)</strong></div>
            <div class="gp-card-sub">Fine Paid: <strong>${c}${summary?.paidFine ?? 0}</strong> (Configured: ${c}${summary?.configuredFine ?? 0})</div>
            <div class="gp-card-sub">Remaining Balance: <strong>${c}${summary?.balanceAfter ?? 0}</strong></div>
            <div class="gp-card-meta">Released at: ${stationName ?? 'Fictional Civic Post'}</div>
          </div>
          <div class="gp-actions">
            <button type="button" class="gp-btn gp-btn-primary" id="btn-arrest-continue">Continue Playing</button>
          </div>
        </div>
      </div>
    `;
    this.el.style.display = 'flex';
    this.el.querySelector('#btn-arrest-continue')?.addEventListener('click', () => this.close());
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onContinue?.();
  }

  dispose() {
    this.el.remove();
  }
}
