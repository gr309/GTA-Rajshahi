import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';
import { GAMEPLAY_EVENTS } from './GameplayEvents.js';

/**
 * Tracks player experience, level progression, and distance travelled.
 */
export class ProgressionManager {
  /**
   * @param {import('./GameState.js').GameState} gameState
   * @param {import('./GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;
    this._unsubs = [];

    this._lastPos = null;
    this._bindEvents();
  }

  _bindEvents() {
    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.JOB_COMPLETED, ({ job, reward }) => {
        this.state.stats.jobsCompleted += 1;
        if (typeof reward === 'number' && reward > 0) {
          this.state.stats.totalEarnings += reward;
        }
        if (job?.category === 'transport') {
          this.state.stats.passengerTripsCompleted += 1;
        } else if (job?.category === 'delivery') {
          this.state.stats.deliveriesCompleted += 1;
        } else if (job?.category === 'courier') {
          this.state.stats.courierCompleted += 1;
        }
        if (job?.id && !this.state.completedJobIds.includes(job.id)) {
          this.state.completedJobIds.push(job.id);
        }
        const xp = job?.xpReward ?? 25;
        this.addExperience(xp);
      })
    );

    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.JOB_CANCELLED, () => {
        this.state.stats.jobsCancelled += 1;
      })
    );

    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.JOB_FAILED, () => {
        this.state.stats.jobsFailed += 1;
      })
    );
  }

  /**
   * Award XP and trigger level-up event when thresholds are crossed.
   * @param {number} amount
   * @returns {number} new level
   */
  addExperience(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return this.state.level;
    const prevLevel = this.state.level;
    this.state.experience += Math.round(amount);

    const perLevel = GAMEPLAY_CONFIG.progression.xpPerLevel;
    const maxLevel = GAMEPLAY_CONFIG.progression.maxLevel;
    const newLevel = Math.min(maxLevel, 1 + Math.floor(this.state.experience / perLevel));
    this.state.level = newLevel;

    if (newLevel > prevLevel) {
      this.events.emit(GAMEPLAY_EVENTS.PLAYER_LEVEL_CHANGED, {
        prevLevel,
        level: newLevel,
        experience: this.state.experience,
      });
    }
    return newLevel;
  }

  /**
   * Accumulate player travel distance cleanly.
   * @param {{ x: number, z: number }} pos
   */
  trackPosition(pos) {
    if (!pos) return;
    if (this._lastPos) {
      const step = Math.hypot(pos.x - this._lastPos.x, pos.z - this._lastPos.z);
      // Ignore teleports / map switches (> 25 m single frame)
      if (step > 0.01 && step < 25) {
        this.state.stats.distanceTravelled += step;
      }
    }
    this._lastPos = { x: pos.x, z: pos.z };
  }

  resetTracking() {
    this._lastPos = null;
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
