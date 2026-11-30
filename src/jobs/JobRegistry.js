import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Extensible registry of job archetypes so future activities register declaratively.
 */
export class JobRegistry {
  constructor() {
    this._types = new Map();
    for (const def of Object.values(GAMEPLAY_CONFIG.jobs.types)) {
      this._types.set(def.id, { ...def });
    }
  }

  register(def) {
    this._types.set(def.id, { ...def });
  }

  get(typeId) {
    return this._types.get(typeId) ?? null;
  }

  list() {
    return [...this._types.values()];
  }
}
