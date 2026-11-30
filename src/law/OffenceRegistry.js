import { POLICE_CONFIG } from '../config/police.config.js';

/**
 * Extensible registry of fictional gameplay offences.
 */
export class OffenceRegistry {
  constructor() {
    this._defs = new Map();
    for (const def of Object.values(POLICE_CONFIG.offences)) {
      this._defs.set(def.id, { ...def });
    }
  }

  register(def) {
    if (def?.id) this._defs.set(def.id, { ...def });
  }

  get(offenceId) {
    return this._defs.get(offenceId) ?? null;
  }

  list() {
    return [...this._defs.values()];
  }
}
