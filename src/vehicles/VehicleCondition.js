import { COMBAT_CONFIG } from '../config/combat.config.js';

export const VEHICLE_CONDITION_STATES = {
  HEALTHY: 'HEALTHY',
  DAMAGED: 'DAMAGED',
  CRITICAL: 'CRITICAL',
  DISABLED: 'DISABLED',
};

/**
 * Tracks abstract vehicle condition (0..100), operational status, and repair history.
 */
export class VehicleCondition {
  /**
   * @param {string} vehicleId
   */
  constructor(vehicleId) {
    this.vehicleId = vehicleId;
    this.maxCondition = COMBAT_CONFIG.vehicleCondition.max;
    this.currentCondition = this.maxCondition;
    this.repairHistory = [];
    this._damageCooldown = 0;
  }

  get status() {
    if (this.currentCondition <= 0) return VEHICLE_CONDITION_STATES.DISABLED;
    if (this.currentCondition <= COMBAT_CONFIG.vehicleCondition.criticalThreshold) {
      return VEHICLE_CONDITION_STATES.CRITICAL;
    }
    if (this.currentCondition <= COMBAT_CONFIG.vehicleCondition.damagedThreshold) {
      return VEHICLE_CONDITION_STATES.DAMAGED;
    }
    return VEHICLE_CONDITION_STATES.HEALTHY;
  }

  get isDisabled() {
    return this.currentCondition <= 0;
  }

  getPerformanceScale() {
    switch (this.status) {
      case VEHICLE_CONDITION_STATES.DISABLED: return 0;
      case VEHICLE_CONDITION_STATES.CRITICAL: return 0.52;
      case VEHICLE_CONDITION_STATES.DAMAGED:  return 0.78;
      default:                                return 1.0;
    }
  }

  update(dt) {
    if (this._damageCooldown > 0) {
      this._damageCooldown = Math.max(0, this._damageCooldown - dt);
    }
  }

  applyDamage(amount) {
    if (!Number.isFinite(amount) || amount <= 0 || this.isDisabled) return 0;
    if (this._damageCooldown > 0) return 0;

    this._damageCooldown = COMBAT_CONFIG.damage.collisionCooldownSec;
    const prev = this.currentCondition;
    const dmg = Math.min(prev, Math.round(amount));
    this.currentCondition = Math.max(0, prev - dmg);
    return dmg;
  }

  repair(amount = this.maxCondition) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const prev = this.currentCondition;
    this.currentCondition = Math.min(this.maxCondition, prev + Math.round(amount));
    const gained = this.currentCondition - prev;
    if (gained > 0) {
      this.repairHistory.push({ restored: gained, timestamp: Date.now() });
    }
    return gained;
  }
}
