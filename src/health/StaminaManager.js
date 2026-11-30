import { COMBAT_CONFIG } from '../config/combat.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages player stamina consumption (sprint, jump, melee) and recovery.
 */
export class StaminaManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;
    this.maxStamina = COMBAT_CONFIG.stamina.max;
    this.stamina = this.maxStamina;
    this.exhausted = false;
  }

  canSprint() {
    return !this.exhausted && this.stamina > 1;
  }

  canPerform(cost) {
    return this.stamina >= cost;
  }

  consume(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return true;
    if (this.stamina <= 0) return false;
    const prev = this.stamina;
    this.stamina = Math.max(0, this.stamina - amount);
    if (this.stamina === 0) {
      this.exhausted = true;
    }
    this._sync(prev);
    return true;
  }

  restore(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const prev = this.stamina;
    this.stamina = Math.min(this.maxStamina, this.stamina + amount);
    if (this.exhausted && this.stamina >= COMBAT_CONFIG.stamina.exhaustedRecoverThreshold) {
      this.exhausted = false;
    }
    this._sync(prev);
    return this.stamina - prev;
  }

  update(dt, isSprinting) {
    if (isSprinting) {
      this.consume(COMBAT_CONFIG.stamina.sprintDrainPerSec * dt);
    } else {
      this.restore(COMBAT_CONFIG.stamina.regenPerSec * dt);
    }
  }

  resetFull() {
    const prev = this.stamina;
    this.stamina = this.maxStamina;
    this.exhausted = false;
    this._sync(prev);
  }

  _sync(prev) {
    const rounded = Math.round(this.stamina);
    this.state.combat.stamina = rounded;
    if (Math.round(prev) !== rounded) {
      this.events?.emit(GAMEPLAY_EVENTS.STAMINA_CHANGED, {
        stamina: rounded,
        maxStamina: this.maxStamina,
        exhausted: this.exhausted,
      });
    }
  }
}
