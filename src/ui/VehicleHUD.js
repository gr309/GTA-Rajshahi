/**
 * Dedicated HUD cluster for vehicle interaction prompts, digital speedometer,
 * active vehicle name, direction gear indicator, and camera mode pill.
 */
export class VehicleHUD {
  /**
   * @param {HTMLElement} root
   */
  constructor(root) {
    this.root = root;

    this._promptEl = document.createElement('div');
    this._promptEl.id = 'vehicle-prompt';
    this._promptEl.className = 'vehicle-prompt';
    this._promptEl.style.display = 'none';

    this._panelEl = document.createElement('div');
    this._panelEl.id = 'vehicle-panel';
    this._panelEl.className = 'vehicle-hud-panel';
    this._panelEl.style.display = 'none';
    this._panelEl.innerHTML = `
      <div class="vehicle-hud-top">
        <span class="vehicle-hud-name" id="vehicle-hud-name">Electric Auto-Rickshaw</span>
        <span class="vehicle-hud-cam" id="vehicle-hud-cam">Chase [C]</span>
      </div>
      <div class="vehicle-hud-speed-row">
        <span class="vehicle-hud-speed" id="vehicle-hud-speed">0</span>
        <span class="vehicle-hud-unit">km/h</span>
        <span class="vehicle-hud-gear" id="vehicle-hud-gear">NEU</span>
      </div>
      <div class="vehicle-hud-hints">
        <span><kbd>WASD</kbd> Drive</span>
        <span><kbd>Space</kbd> Brake</span>
        <span><kbd>H</kbd> Horn</span>
        <span><kbd>R</kbd> Reset</span>
        <span><kbd>F</kbd> Exit</span>
      </div>
    `;

    this.root.appendChild(this._promptEl);
    this.root.appendChild(this._panelEl);

    this._nameEl = /** @type {HTMLElement} */ (this._panelEl.querySelector('#vehicle-hud-name'));
    this._camEl = /** @type {HTMLElement} */ (this._panelEl.querySelector('#vehicle-hud-cam'));
    this._speedEl = /** @type {HTMLElement} */ (this._panelEl.querySelector('#vehicle-hud-speed'));
    this._gearEl = /** @type {HTMLElement} */ (this._panelEl.querySelector('#vehicle-hud-gear'));

    this._toastMessage = '';
    this._toastTimer = 0;
  }

  /**
   * Show temporary feedback toast (e.g., "Slow below 12 km/h to exit").
   * @param {string} msg
   * @param {number} [duration=1.8]
   */
  showToast(msg, duration = 1.8) {
    this._toastMessage = msg;
    this._toastTimer = duration;
  }

  /**
   * Update prompt pill and driving speedometer.
   * @param {{
   *   dt: number,
   *   isDriving: boolean,
   *   activeVehicle: import('../vehicles/Vehicle.js').Vehicle | null,
   *   nearbyVehicle: import('../vehicles/Vehicle.js').Vehicle | null,
   *   cameraMode: string
   * }} info
   */
  update(info) {
    const dt = info.dt ?? 0;
    if (this._toastTimer > 0) {
      this._toastTimer = Math.max(0, this._toastTimer - dt);
      if (this._toastTimer === 0) {
        this._toastMessage = '';
      }
    }

    if (this._toastMessage) {
      this._promptEl.textContent = this._toastMessage;
      this._promptEl.style.display = 'block';
    } else if (!info.isDriving && info.nearbyVehicle) {
      this._promptEl.innerHTML = `Press <kbd>F</kbd> to enter <strong>${info.nearbyVehicle.config.name}</strong>`;
      this._promptEl.style.display = 'block';
    } else {
      this._promptEl.style.display = 'none';
    }

    if (info.isDriving && info.activeVehicle) {
      const v = info.activeVehicle;
      const kmh = Math.abs(Math.round(v.speedKmh));
      const gear = v.isHandbraking ? 'HOLD' : v.gearLabel;

      this._nameEl.textContent = v.config.name;
      const condPct = v.condition ? `${v.condition.currentCondition}%` : '100%';
      const energyTxt = v.fuel ? `${v.fuel.label[0]}:${v.fuel.getPercent()}%` : 'F:100%';
      this._camEl.textContent = `C:${condPct} • ${energyTxt} • ${info.cameraMode} [C]`;
      this._speedEl.textContent = String(kmh);
      this._gearEl.textContent = gear;
      this._gearEl.dataset.gear = gear;
      this._panelEl.style.display = 'flex';
    } else {
      this._panelEl.style.display = 'none';
    }
  }

  hideAll() {
    this._promptEl.style.display = 'none';
    this._panelEl.style.display = 'none';
  }

  dispose() {
    this._promptEl.remove();
    this._panelEl.remove();
  }
}
