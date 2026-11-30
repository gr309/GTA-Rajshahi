import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

export const PLAYER_LIFECYCLE_STATES = {
  ALIVE: 'ALIVE',
  INCAPACITATED: 'INCAPACITATED',
  DEFEATED: 'DEFEATED',
  RESPAWNING: 'RESPAWNING',
};

/**
 * Tracks player ALIVE -> INCAPACITATED -> DEFEATED -> RESPAWNING -> ALIVE transitions.
 */
export class PlayerLifecycle {
  /**
   * @param {import('../health/HealthComponent.js').HealthComponent} playerHealth
   * @param {import('./GameState.js').GameState} gameState
   * @param {import('./GameplayEvents.js').GameplayEvents} events
   */
  constructor(playerHealth, gameState, events) {
    this.health = playerHealth;
    this.state = gameState;
    this.events = events;

    this.lifecycleState = PLAYER_LIFECYCLE_STATES.ALIVE;
    /** @type {((info: object) => void) | null} */
    this.onDefeated = null;

    this._unsub = this.events.on(GAMEPLAY_EVENTS.ENTITY_INCAPACITATED, (info) => {
      if (!info.isPlayer || this.lifecycleState !== PLAYER_LIFECYCLE_STATES.ALIVE) return;
      this.lifecycleState = PLAYER_LIFECYCLE_STATES.DEFEATED;
      this.state.combat.defeatCount += 1;
      this.events.emit(GAMEPLAY_EVENTS.PLAYER_DEFEATED, info);
      this.onDefeated?.(info);
    });
  }

  markAlive() {
    this.lifecycleState = PLAYER_LIFECYCLE_STATES.ALIVE;
  }

  dispose() {
    this._unsub?.();
    this._unsub = null;
  }
}
