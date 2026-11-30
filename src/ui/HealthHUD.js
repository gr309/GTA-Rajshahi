/**
 * Displays Player Health bar, Stamina bar, equipped item, and ammunition counter.
 */
export class HealthHUD {
  /**
   * @param {HTMLElement} root
   */
  constructor(root) {
    this.root = root;
    this.el = document.createElement('div');
    this.el.id = 'health-hud';
    this.el.className = 'health-hud';
    this.el.innerHTML = `
      <div class="hh-bars">
        <div class="hh-bar-row">
          <span class="hh-label">HP</span>
          <div class="hh-track"><div class="hh-fill hh-fill-hp" id="hh-hp-fill" style="width:100%"></div></div>
          <span class="hh-val" id="hh-hp-val">100</span>
        </div>
        <div class="hh-bar-row">
          <span class="hh-label">ST</span>
          <div class="hh-track"><div class="hh-fill hh-fill-st" id="hh-st-fill" style="width:100%"></div></div>
          <span class="hh-val" id="hh-st-val">100</span>
        </div>
      </div>
      <div class="hh-equip" id="hh-equip">Unarmed [Q]</div>
    `;
    this.root.appendChild(this.el);

    this._hpFill = this.el.querySelector('#hh-hp-fill');
    this._hpVal = this.el.querySelector('#hh-hp-val');
    this._stFill = this.el.querySelector('#hh-st-fill');
    this._stVal = this.el.querySelector('#hh-st-val');
    this._equipEl = this.el.querySelector('#hh-equip');
  }

  update(info) {
    if (!info) return;
    const hp = Math.max(0, Math.round(info.health ?? 100));
    const maxHp = Math.max(1, info.maxHealth ?? 100);
    const st = Math.max(0, Math.round(info.stamina ?? 100));
    const maxSt = Math.max(1, info.maxStamina ?? 100);

    this._hpFill.style.width = `${Math.round((hp / maxHp) * 100)}%`;
    this._hpVal.textContent = String(hp);
    this._stFill.style.width = `${Math.round((st / maxSt) * 100)}%`;
    this._stFill.style.opacity = info.exhausted ? '0.45' : '1';
    this._stVal.textContent = String(st);

    if (info.equipmentName) {
      const ammoTxt = info.ammo?.requiresAmmo
        ? ` • ${info.isReloading ? 'Reloading...' : `${info.ammo.clip}/${info.ammo.reserve}`}`
        : '';
      this._equipEl.textContent = `${info.equipmentName}${ammoTxt} [Q]`;
    }
  }

  dispose() {
    this.el.remove();
  }
}
