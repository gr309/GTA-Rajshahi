import { COMBAT_CONFIG } from '../config/combat.config.js';
import { GAMEPLAY_EVENTS } from './GameplayEvents.js';

/**
 * Coordinates safe hospital respawn after defeat, affordable medical fee deduction,
 * full health/stamina restoration, and temporary respawn invulnerability.
 */
export class RespawnManager {
  /**
   * @param {{
   *   gameState: import('./GameState.js').GameState,
   *   events: import('./GameplayEvents.js').GameplayEvents,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   playerHealth: import('../health/HealthComponent.js').HealthComponent,
   *   stamina: import('../health/StaminaManager.js').StaminaManager,
   *   lifecycle: import('./PlayerLifecycle.js').PlayerLifecycle,
   *   wantedManager: import('../law/WantedManager.js').WantedManager,
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.events = deps.events;
    this.economy = deps.economy;
    this.health = deps.playerHealth;
    this.stamina = deps.stamina;
    this.lifecycle = deps.lifecycle;
    this.wanted = deps.wantedManager;
    this.waypoint = deps.waypointManager;
  }

  /**
   * Execute respawn: charge affordable medical fee, restore health/stamina with invulnerability,
   * clear wanted level and invalid waypoints, and return the target clinic spawn location.
   */
  respawnAtClinic(clinicLocation) {
    const configuredFee = COMBAT_CONFIG.medical.respawnFee;
    const balance = this.economy.getBalance();
    const paidFee = Math.min(balance, configuredFee);

    if (paidFee > 0) {
      const spend = this.economy.spendMoney(
        paidFee,
        'Medical clinic respawn treatment',
        'SERVICE_FEE',
        `respawn_${this.state.combat.respawnCount + 1}`
      );
      if (spend.ok) {
        this.state.combat.medicalExpenses += paidFee;
      }
    }

    this.state.combat.respawnCount += 1;
    this.health.resetFull(COMBAT_CONFIG.health.respawnInvulnSec);
    this.state.combat.health = this.health.currentHealth;
    this.stamina.resetFull();
    this.wanted?.clearWanted('Respawned at medical clinic');
    this.waypoint?.clearWaypoint();
    this.lifecycle.markAlive();

    const summary = {
      paidFee,
      configuredFee,
      balanceAfter: this.economy.getBalance(),
      location: clinicLocation ?? { x: 0, z: 0 },
    };
    this.events.emit(GAMEPLAY_EVENTS.PLAYER_RESPAWNED, summary);
    return summary;
  }
}
