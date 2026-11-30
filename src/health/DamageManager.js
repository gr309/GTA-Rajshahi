import { COMBAT_CONFIG } from '../config/combat.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Centralized abstract damage processor with per-target/category cooldown deduplication.
 */
export class DamageManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;

    this._seq = 0;
    this._simTime = 0;
    /** @type {Map<string, number>} */
    this._cooldowns = new Map();
  }

  update(dt) {
    this._simTime += dt;
  }

  /**
   * Apply abstract damage to a HealthComponent with optional cooldown deduplication.
   */
  applyDamage({
    sourceId = 'world',
    targetHealth,
    category = 'SCRIPTED',
    amount,
    cooldownSec = 0,
    impactPos = null,
    meta = {},
  }) {
    if (!targetHealth || !Number.isFinite(amount) || amount <= 0) return null;

    if (cooldownSec > 0) {
      const key = `${sourceId}:${targetHealth.entityId}:${category}`;
      const last = this._cooldowns.get(key) ?? -9999;
      if (this._simTime - last < cooldownSec) {
        return null;
      }
      this._cooldowns.set(key, this._simTime);
    }

    const applied = targetHealth.applyDamage(amount, sourceId, category);
    if (applied <= 0) return null;

    if (targetHealth.isPlayer) {
      this.state.combat.health = targetHealth.currentHealth;
      this.state.combat.damageTaken += applied;
    } else if (sourceId === 'player') {
      this.state.combat.damageDealt += applied;
    }

    const evt = {
      id: `dmg_${++this._seq}`,
      sourceId,
      targetId: targetHealth.entityId,
      category,
      amount: applied,
      timestamp: this._simTime,
      impactPos,
      meta,
    };
    this.events.emit(GAMEPLAY_EVENTS.DAMAGE_APPLIED, evt);
    return evt;
  }

  /** Evaluate landing vertical speed for fall damage (ordinary jumps <= 11.5 m/s take 0). */
  applyFallDamage(playerHealth, impactSpeedMs) {
    const safe = COMBAT_CONFIG.damage.fallSafeSpeedMs;
    if (impactSpeedMs <= safe) return null;
    const dmg = Math.round((impactSpeedMs - safe) * COMBAT_CONFIG.damage.fallDamagePerMs);
    return this.applyDamage({
      sourceId: 'gravity',
      targetHealth: playerHealth,
      category: 'FALL',
      amount: dmg,
      cooldownSec: 0.6,
    });
  }
}
