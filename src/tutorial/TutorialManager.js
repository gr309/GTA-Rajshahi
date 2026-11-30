import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

export const TUTORIAL_HINTS = {
  movement: { id: 'movement', text: 'Tip: Use W A S D to move and Mouse to look around.' },
  sprint: { id: 'sprint', text: 'Tip: Hold Shift to sprint (consumes Stamina).' },
  interact: { id: 'interact', text: 'Tip: Press E near NPCs, shops, or kiosks to interact.' },
  vehicle_entry: { id: 'vehicle_entry', text: 'Tip: Press F near a parked vehicle to enter or exit.' },
  jobs: { id: 'jobs', text: 'Tip: Press J to open the Jobs Board and earn ৳.' },
  inventory: { id: 'inventory', text: 'Tip: Press I to open Inventory and use food/medical items.' },
  journal: { id: 'journal', text: 'Tip: Press K to open your Story Mission Journal.' },
  map: { id: 'map', text: 'Tip: Press M to open the Full-Screen Map and set custom waypoints.' },
  combat: { id: 'combat', text: 'Tip: Press Q or 1-3 to switch equipment; Left Click to use.' },
  save: { id: 'save', text: 'Tip: Press Esc to open Pause Menu for Save / Load / Settings.' },
};

/**
 * Lightweight, non-intrusive contextual tutorial hint manager.
 */
export class TutorialManager {
  /**
   * @param {{
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   settingsManager: import('../settings/SettingsManager.js').SettingsManager,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   onShowHint?: (text: string) => void,
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.settings = deps.settingsManager;
    this.events = deps.events;
    this.onShowHint = deps.onShowHint ?? null;

    this.completed = new Set(this.state.completedTutorialHints ?? []);
    this._cooldown = 0;
    this._unsubs = [
      this.events.on(GAMEPLAY_EVENTS.MISSION_STARTED, () => this.trigger('journal')),
      this.events.on(GAMEPLAY_EVENTS.JOB_ACCEPTED, () => this.trigger('jobs')),
      this.events.on(GAMEPLAY_EVENTS.VEHICLE_ENTERED, () => this.trigger('vehicle_entry')),
      this.events.on(GAMEPLAY_EVENTS.EQUIPMENT_CHANGED, () => this.trigger('combat')),
    ];
  }

  syncFromState() {
    this.completed = new Set(this.state.completedTutorialHints ?? []);
  }

  trigger(hintId) {
    if (!this.settings.settings.gameplay.tutorialHints) return false;
    if (this.completed.has(hintId) || this._cooldown > 0) return false;
    const hint = TUTORIAL_HINTS[hintId];
    if (!hint) return false;

    this.completed.add(hintId);
    if (!this.state.completedTutorialHints.includes(hintId)) {
      this.state.completedTutorialHints.push(hintId);
    }
    this._cooldown = 8;
    this.onShowHint?.(hint.text);
    this.events.emit(GAMEPLAY_EVENTS.TUTORIAL_COMPLETED, { hintId });
    return true;
  }

  update(dt) {
    if (this._cooldown > 0) {
      this._cooldown = Math.max(0, this._cooldown - dt);
    }
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
