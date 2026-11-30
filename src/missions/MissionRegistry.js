/**
 * Stores data-driven mission definitions loaded from JSON or registered in tests.
 */
export class MissionRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this._missions = new Map();
    /** @type {string[]} */
    this._order = [];
  }

  registerAll(list) {
    if (!Array.isArray(list)) return;
    for (const def of list) {
      if (!def?.id) continue;
      if (!this._missions.has(def.id)) {
        this._order.push(def.id);
      }
      this._missions.set(def.id, def);
    }
  }

  async loadFromUrl(url = '/gameplay/missions/chapter-01-missions.json') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load missions (${res.status})`);
    const data = await res.json();
    this.registerAll(data);
    return data;
  }

  get(missionId) {
    return this._missions.get(missionId) ?? null;
  }

  list() {
    return this._order.map((id) => this._missions.get(id)).filter(Boolean);
  }
}
