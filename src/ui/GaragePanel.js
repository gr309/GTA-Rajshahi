import { GARAGE_VEHICLE_CATALOG, REFUEL_FEE } from '../vehicles/GarageManager.js';

/**
 * Modal UI for purchasing, summoning, repairing, and refueling/recharging vehicles at fictional Rajshahi Garages.
 */
export class GaragePanel {
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this.activeGarage = null;

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'garage-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="gp-modal-card" style="max-width: 640px;">
        <div class="gp-modal-header">
          <div>
            <h2 id="gar-title">Rajshahi Garage</h2>
            <p class="gp-modal-sub" id="gar-sub">Buy, store, summon, and service owned vehicles</p>
          </div>
          <button type="button" class="gp-close-btn" id="btn-gar-close">&times;</button>
        </div>
        <div id="gar-body" class="gp-list"></div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._titleEl = /** @type {HTMLElement} */ (this.el.querySelector('#gar-title'));
    this._subEl = /** @type {HTMLElement} */ (this.el.querySelector('#gar-sub'));
    this._bodyEl = /** @type {HTMLElement} */ (this.el.querySelector('#gar-body'));
    this.el.querySelector('#btn-gar-close').addEventListener('click', () => this.close());
  }

  open(garage) {
    this.activeGarage = garage;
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

  render() {
    const gm = this.deps.garageManager;
    const eco = this.deps.economy;
    const activeVeh = this.deps.getActiveVehicle?.();
    this._titleEl.textContent = this.activeGarage?.name ?? 'Municipal Garage';
    this._subEl.textContent = `Balance: ৳${eco.getBalance()} • Owned Vehicles: ${gm.state.garage.ownedVehicles.length}`;
    this._bodyEl.innerHTML = '';

    if (activeVeh) {
      const serviceRow = document.createElement('div');
      serviceRow.className = 'gp-row';
      const energyPct = activeVeh.fuel?.getPercent?.() ?? 100;
      const energyLbl = activeVeh.fuel?.label ?? 'Fuel';
      serviceRow.innerHTML = `
        <div class="gp-row-info">
          <strong>Active: ${activeVeh.config.name}</strong>
          <span>${energyLbl}: ${energyPct}% • Condition: ${activeVeh.condition?.currentCondition ?? 100}%</span>
        </div>
        <div class="gp-row-actions">
          <button type="button" class="btn-primary" id="btn-gar-refuel">${energyLbl === 'Battery' ? 'Recharge' : 'Refuel'} (৳${REFUEL_FEE})</button>
        </div>
      `;
      serviceRow.querySelector('#btn-gar-refuel').addEventListener('click', () => {
        const res = gm.refuelVehicle(activeVeh);
        this.deps.onNotify?.(res.ok ? `${res.label} restored to 100% (-৳${res.fee})` : res.reason, res.ok ? 'success' : 'warn');
        this.render();
      });
      this._bodyEl.appendChild(serviceRow);
    }

    for (const owned of gm.state.garage.ownedVehicles) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.innerHTML = `
        <div class="gp-row-info">
          <strong>${owned.name} (Owned)</strong>
          <span>Condition: ${owned.condition}% • Energy: ${owned.fuel}%</span>
        </div>
        <div class="gp-row-actions">
          <button type="button" class="btn-secondary">Summon</button>
        </div>
      `;
      row.querySelector('button').addEventListener('click', async () => {
        await gm.summonVehicle(owned.id, this.activeGarage?.location);
        this.deps.onNotify?.(`${owned.name} summoned outside garage.`, 'success');
        this.close();
      });
      this._bodyEl.appendChild(row);
    }

    for (const item of GARAGE_VEHICLE_CATALOG) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.innerHTML = `
        <div class="gp-row-info">
          <strong>Buy ${item.name}</strong>
          <span>Full ownership • Stored in Rajshahi Garages</span>
        </div>
        <div class="gp-row-actions">
          <button type="button" class="btn-primary">Buy ৳${item.price}</button>
        </div>
      `;
      row.querySelector('button').addEventListener('click', () => {
        const res = gm.buyVehicle(item.category);
        this.deps.onNotify?.(res.ok ? `Purchased ${item.name}!` : res.reason, res.ok ? 'success' : 'warn');
        this.render();
      });
      this._bodyEl.appendChild(row);
    }
  }

  dispose() {
    this.el.remove();
  }
}
