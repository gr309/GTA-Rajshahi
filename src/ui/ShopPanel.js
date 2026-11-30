import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { ShopRegistry } from '../shops/ShopRegistry.js';
import { REFUEL_FEE } from '../vehicles/GarageManager.js';

/**
 * Interactive Shop & Vehicle Service menu opened via `E` near a shop entrance.
 */
export class ShopPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   shopManager: import('../shops/ShopManager.js').ShopManager,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   getActiveVehicle: () => any,
   *   vehicleManager: import('../vehicles/VehicleManager.js').VehicleManager,
   *   onNotify: (msg: string, kind?: string) => void,
   *   onClose: () => void
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this.activeShop = null;

    this.el = document.createElement('div');
    this.el.id = 'shop-panel';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);
  }

  open(shop) {
    this.activeShop = shop;
    this.isOpen = true;
    this.render();
    this.el.style.display = 'flex';
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.activeShop = null;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  render() {
    const shop = this.activeShop;
    if (!shop) return;
    const c = GAMEPLAY_CONFIG.currencySymbol;
    const balance = this.deps.economy.getBalance();
    const curHour = this.deps.shopManager.getCurrentHour ? this.deps.shopManager.getCurrentHour() : 12;
    const isOpenNow = ShopRegistry.isOpenAtHour(shop, curHour);
    const hoursLabel = (shop.openHour === 0 && shop.closeHour === 24) || shop.openHour == null
      ? 'Open 24h'
      : `Hours ${String(shop.openHour).padStart(2, '0')}:00–${String(shop.closeHour).padStart(2, '0')}:00`;

    const productsHtml = shop.products.map((p) => {
      const def = ItemRegistry.get(p.itemId);
      if (!def) return '';
      const canBuy = balance >= p.price;
      return `
        <div class="gp-card gp-row">
          <div>
            <div class="gp-card-title">${def.name}</div>
            <div class="gp-card-sub">${def.description}</div>
          </div>
          <div class="gp-row-right">
            <span class="gp-badge">${c}${p.price}</span>
            <button type="button" class="gp-btn gp-btn-primary" data-buy-item="${p.itemId}" ${canBuy ? '' : 'disabled'}>Buy</button>
          </div>
        </div>
      `;
    }).join('');

    let serviceHtml = '';
    if (shop.category === 'service') {
      const fee = shop.serviceFee ?? GAMEPLAY_CONFIG.shops.serviceFee;
      const veh = this.deps.getActiveVehicle?.();
      const repairCost = veh && this.deps.repairManager ? this.deps.repairManager.estimateCost(veh) : 0;
      serviceHtml = `
        <div class="gp-card gp-card-active">
          <div class="gp-card-title">Vehicle Road Recovery, Repair &amp; Service</div>
          <div class="gp-card-sub">${veh ? `Active: ${veh.config.name} (Condition: ${veh.condition?.currentCondition ?? 100}%)` : 'Enter a vehicle first to service or repair it.'}</div>
          <div class="gp-actions" style="display:flex; gap:8px;">
            <button type="button" class="gp-btn gp-btn-primary" id="btn-service-vehicle" ${veh && balance >= fee ? '' : 'disabled'}>
              Recover (${c}${fee})
            </button>
            <button type="button" class="gp-btn gp-btn-primary" id="btn-repair-vehicle" ${veh && repairCost > 0 && balance >= repairCost ? '' : 'disabled'}>
              ${repairCost > 0 ? `Repair (${c}${repairCost})` : 'Healthy (100%)'}
            </button>
            <button type="button" class="gp-btn gp-btn-primary" id="btn-refuel-vehicle" ${veh && (veh.fuel?.getPercent?.() ?? 100) < 100 ? '' : 'disabled'}>
              ${balance >= REFUEL_FEE ? `Refuel/Charge (${c}${REFUEL_FEE})` : 'Emergency Reserve (Free)'}
            </button>
          </div>
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2>${shop.name}</h2>
            <div class="gp-modal-sub">Category: ${shop.category.toUpperCase()} &bull; ${hoursLabel} ${isOpenNow ? '' : '<strong style="color:#f87171;">(CLOSED)</strong>'} &bull; Balance: <strong>${c}${balance}</strong></div>
          </div>
          <button type="button" class="gp-close-btn" id="btn-close-shop">&times;</button>
        </div>
        <div class="gp-modal-body">
          ${serviceHtml}
          ${productsHtml}
        </div>
        <div class="gp-modal-footer">Press <kbd>Esc</kbd> to close</div>
      </div>
    `;

    this.el.querySelector('#btn-close-shop')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-service-vehicle')?.addEventListener('click', () => {
      const veh = this.deps.getActiveVehicle?.();
      const res = this.deps.shopManager.serviceVehicle(shop.id, veh, this.deps.vehicleManager, true);
      if (res.ok) {
        this.deps.onNotify?.(`Vehicle serviced (-${c}${res.fee})`, 'success');
      } else {
        this.deps.onNotify?.(res.reason || 'Service failed', 'error');
      }
      this.render();
    });
    this.el.querySelector('#btn-repair-vehicle')?.addEventListener('click', () => {
      const veh = this.deps.getActiveVehicle?.();
      const res = this.deps.repairManager?.repairVehicle(veh, this.deps.vehicleManager);
      if (res?.ok) {
        this.deps.onNotify?.(`Vehicle repaired to 100% (-${c}${res.cost})`, 'success');
      } else {
        this.deps.onNotify?.(res?.reason || 'Repair failed', 'error');
      }
      this.render();
    });
    this.el.querySelector('#btn-refuel-vehicle')?.addEventListener('click', () => {
      const veh = this.deps.getActiveVehicle?.();
      const res = this.deps.garageManager?.refuelVehicle(veh);
      if (res?.ok) {
        this.deps.onNotify?.(res.emergency ? `Emergency ${res.label} reserve added (Free)` : `${res.label} restored to 100% (-${c}${res.fee})`, 'success');
      } else {
        this.deps.onNotify?.(res?.reason || 'Refuel failed', 'error');
      }
      this.render();
    });
    this.el.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-buy-item');
        const res = this.deps.shopManager.purchaseItem(shop.id, itemId, 1);
        if (!res.ok) {
          this.deps.onNotify?.(res.reason || 'Purchase failed', 'error');
        }
        this.render();
      });
    });
  }

  dispose() {
    this.el.remove();
  }
}
