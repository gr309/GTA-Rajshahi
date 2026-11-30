import { EquipmentRegistry } from './EquipmentRegistry.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages player equipment ownership, active selection, clip/reserve ammo, and reload state.
 */
export class EquipmentManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;
    this.registry = new EquipmentRegistry();

    /** @type {Record<string, number>} */
    this.clipAmmo = { paint_blaster: 12 };
    this.reloadTimer = 0;
    this.isReloading = false;
  }

  get selectedId() {
    return this.state.combat.selectedEquipment ?? 'unarmed';
  }

  get selectedDef() {
    return this.registry.get(this.selectedId) ?? this.registry.get('unarmed');
  }

  equip(equipId) {
    const def = this.registry.get(equipId);
    if (!def) return { ok: false, reason: 'Unknown equipment' };
    if (!this.state.combat.ownedEquipment.includes(equipId)) {
      return { ok: false, reason: 'Equipment not owned' };
    }
    this.isReloading = false;
    this.reloadTimer = 0;
    this.state.combat.selectedEquipment = equipId;
    this.events.emit(GAMEPLAY_EVENTS.EQUIPMENT_CHANGED, { equipment: def });
    return { ok: true, equipment: def };
  }

  cycleNext() {
    const owned = this.state.combat.ownedEquipment;
    if (owned.length === 0) return null;
    const idx = owned.indexOf(this.selectedId);
    const nextId = owned[(idx + 1) % owned.length];
    this.equip(nextId);
    return nextId;
  }

  getAmmoState(equipId = this.selectedId) {
    const def = this.registry.get(equipId);
    if (!def || !def.requiresAmmo) return { clip: 0, reserve: 0, requiresAmmo: false };
    return {
      clip: this.clipAmmo[equipId] ?? 0,
      reserve: this.state.combat.ammo[equipId] ?? 0,
      requiresAmmo: true,
    };
  }

  consumeRound(equipId = this.selectedId) {
    const def = this.registry.get(equipId);
    if (!def || !def.requiresAmmo) return true;
    const clip = this.clipAmmo[equipId] ?? 0;
    if (clip <= 0) return false;
    this.clipAmmo[equipId] = clip - 1;
    this.events.emit(GAMEPLAY_EVENTS.AMMUNITION_CHANGED, {
      equipmentId: equipId,
      ...this.getAmmoState(equipId),
    });
    return true;
  }

  startReload() {
    const def = this.selectedDef;
    if (!def || !def.requiresAmmo || this.isReloading) return false;
    const clip = this.clipAmmo[def.id] ?? 0;
    const reserve = this.state.combat.ammo[def.id] ?? 0;
    if (clip >= def.maxAmmo || reserve <= 0) return false;

    this.isReloading = true;
    this.reloadTimer = def.reloadSec ?? 1.2;
    return true;
  }

  update(dt) {
    if (!this.isReloading) return;
    this.reloadTimer = Math.max(0, this.reloadTimer - dt);
    if (this.reloadTimer === 0) {
      this._finishReload();
    }
  }

  _finishReload() {
    this.isReloading = false;
    const def = this.selectedDef;
    if (!def || !def.requiresAmmo) return;

    const currentClip = this.clipAmmo[def.id] ?? 0;
    const reserve = this.state.combat.ammo[def.id] ?? 0;
    const needed = Math.max(0, def.maxAmmo - currentClip);
    const load = Math.min(needed, reserve);

    this.clipAmmo[def.id] = currentClip + load;
    this.state.combat.ammo[def.id] = reserve - load;

    this.events.emit(GAMEPLAY_EVENTS.RELOAD_COMPLETED, {
      equipmentId: def.id,
      ...this.getAmmoState(def.id),
    });
    this.events.emit(GAMEPLAY_EVENTS.AMMUNITION_CHANGED, {
      equipmentId: def.id,
      ...this.getAmmoState(def.id),
    });
  }
}
