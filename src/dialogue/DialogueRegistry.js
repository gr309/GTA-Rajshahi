/**
 * Stores data-driven dialogue trees loaded from JSON or registered programmatically.
 */
export class DialogueRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this._dialogues = new Map();
  }

  registerAll(dialogueMap) {
    if (!dialogueMap || typeof dialogueMap !== 'object') return;
    for (const [id, tree] of Object.entries(dialogueMap)) {
      this._dialogues.set(id, tree);
    }
  }

  async loadFromUrl(url = '/gameplay/dialogues/chapter-01-dialogues.json') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load dialogues (${res.status})`);
    const data = await res.json();
    this.registerAll(data);
    return data;
  }

  get(dialogueId) {
    return this._dialogues.get(dialogueId) ?? null;
  }
}
