import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Interactive Inventory & Progression modal toggled via `I`.
 */
export class InventoryPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   inventory: import('../inventory/InventoryManager.js').InventoryManager,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   onNotify: (msg: string, kind?: string) => void,
   *   onClose: () => void
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this.el = document.createElement('div');
    this.el.id = 'inventory-panel';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);
  }

  open() {
    this.isOpen = true;
    this.render();
    this.el.style.display = 'flex';
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  render() {
    const c = GAMEPLAY_CONFIG.currencySymbol;
    const { inventory, gameState } = this.deps;
    const items = inventory.getAllItems();

    const itemsHtml = items.length === 0
      ? `<div class="gp-empty">Your inventory is empty. Visit shops in Shaheb Bazar or accept a delivery job.</div>`
      : items.map(({ item, quantity }) => `
          <div class="gp-card gp-row">
            <div>
              <div class="gp-card-title">${item.name} <span class="gp-qty">x${quantity}</span></div>
              <div class="gp-card-sub">${item.category} &bull; ${item.description}</div>
            </div>
            <div class="gp-row-right">
              ${item.usable ? `<button type="button" class="gp-btn gp-btn-primary" data-use-item="${item.id}">Use</button>` : '<span class="gp-badge">Job Item</span>'}
            </div>
          </div>
        `).join('');

    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2>Inventory &amp; Profile</h2>
            <div class="gp-modal-sub">
              Balance: <strong>${c}${gameState.money}</strong> &bull;
              Lv ${gameState.level} (${gameState.experience} XP) &bull;
              Jobs Done: ${gameState.stats.jobsCompleted} &bull;
              Travelled: ${Math.round(gameState.stats.distanceTravelled)} m
            </div>
          </div>
          <button type="button" class="gp-close-btn" id="btn-close-inv">&times;</button>
        </div>
        <div class="gp-modal-body">${itemsHtml}</div>
        <div class="gp-modal-footer">Press <kbd>I</kbd> or <kbd>Esc</kbd> to close</div>
      </div>
    `;

    this.el.querySelector('#btn-close-inv')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-use-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-use-item');
        const res = this.deps.medicalService
          ? this.deps.medicalService.useConsumable(id)
          : inventory.useItem(id);
        if (res.ok) {
          this.deps.onNotify?.(`Used ${id.replace('_', ' ')}`, 'info');
        }
        this.render();
      });
    });
  }

  dispose() {
    this.el.remove();
  }
}
