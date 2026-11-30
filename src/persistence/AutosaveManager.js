import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { AUTOSAVE_SLOT_ID } from './SaveSchema.js';

/**
 * Coordinates debounced/queued autosaves on key gameplay milestones and periodic intervals,
 * displaying a subtle saving indicator and surfacing storage failures.
 */
export class AutosaveManager {
  /**
   * @param {{
   *   saveManager: import('./SaveManager.js').SaveManager,
   *   settingsManager: import('../settings/SettingsManager.js').SettingsManager,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   getGame: () => any,
   *   onIndicator?: (state: 'saving' | 'saved' | 'error', msg?: string) => void,
   * }} deps
   */
  constructor(deps) {
    this.saveManager = deps.saveManager;
    this.settingsManager = deps.settingsManager;
    this.events = deps.events;
    this.getGame = deps.getGame;
    this.onIndicator = deps.onIndicator ?? null;

    this._elapsedSinceSave = 0;
    this._queued = false;
    this._pendingReason = null;

    const trigger = (reason) => () => this.scheduleAutosave(reason);
    this._unsubs = [
      this.events.on(GAMEPLAY_EVENTS.MISSION_COMPLETED, trigger('mission_completed')),
      this.events.on(GAMEPLAY_EVENTS.JOB_COMPLETED, trigger('job_completed')),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_RESPAWNED, trigger('respawn')),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_RELEASED, trigger('arrest_release')),
    ];
  }

  get enabled() {
    return Boolean(this.settingsManager.settings.gameplay.autosaveEnabled);
  }

  get intervalSeconds() {
    return Math.max(30, Number(this.settingsManager.settings.gameplay.autosaveIntervalSeconds) || 120);
  }

  update(dt, isPlaying) {
    if (!isPlaying || !this.enabled) return;
    this._elapsedSinceSave += dt;
    if (this._elapsedSinceSave >= this.intervalSeconds) {
      this._elapsedSinceSave = 0;
      this.scheduleAutosave('periodic');
    }
  }

  scheduleAutosave(reason = 'auto') {
    if (!this.enabled) return;
    const game = this.getGame?.();
    if (!game || !game.playerHealth?.isAlive) return;
    if (this._queued) {
      this._pendingReason = reason;
      return;
    }
    this._queued = true;
    setTimeout(() => this._runAutosave(reason), 50);
  }

  async runImmediate(reason = 'explicit') {
    if (!this.enabled) return { ok: false, skipped: true };
    return this._runAutosave(reason);
  }

  async _runAutosave(reason) {
    this._queued = false;
    const game = this.getGame?.();
    if (!game) return { ok: false };
    this._elapsedSinceSave = 0;
    this.onIndicator?.('saving', `Autosaving (${reason})...`);
    const res = await this.saveManager.saveGame(game, AUTOSAVE_SLOT_ID, 'Autosave');
    if (res.ok) {
      this.onIndicator?.('saved', 'Autosaved');
    } else {
      this.onIndicator?.('error', res.error || 'Autosave failed');
    }
    if (this._pendingReason) {
      const next = this._pendingReason;
      this._pendingReason = null;
      this.scheduleAutosave(next);
    }
    return res;
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
