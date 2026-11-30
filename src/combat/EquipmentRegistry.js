import { COMBAT_CONFIG } from '../config/combat.config.js';

/**
 * Data-driven registry of fictional arcade equipment.
 */
export class EquipmentRegistry {
  constructor() {
    this._defs = new Map();
    for (const def of Object.values(COMBAT_CONFIG.equipment)) {
      this._defs.set(def.id, { ...def });
    }
  }

  get(id) {
    return this._defs.get(id) ?? null;
  }

  list() {
    return [...this._defs.values()];
  }
}
