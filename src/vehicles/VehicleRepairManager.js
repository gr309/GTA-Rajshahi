import { COMBAT_CONFIG } from '../config/combat.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Handles paid vehicle condition inspection, repair, and disabled vehicle recovery.
 */
export class VehicleRepairManager {
  /**
   * @param {import('../economy/EconomyManager.js').EconomyManager} economy
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(economy, gameState, events) {
    this.economy = economy;
    this.state = gameState;
    this.events = events;
  }

  estimateCost(vehicle) {
    if (!vehicle?.condition) return 0;
    const missing = vehicle.condition.maxCondition - vehicle.condition.currentCondition;
    if (missing <= 0) return 0;
    return Math.max(
      COMBAT_CONFIG.vehicleCondition.minRepairFee,
      Math.round(missing * COMBAT_CONFIG.vehicleCondition.repairCostPerPoint)
    );
  }

  repairVehicle(vehicle, vehicleManager = null) {
    if (!vehicle?.condition) {
      return { ok: false, reason: 'No valid vehicle to repair' };
    }
    const missing = vehicle.condition.maxCondition - vehicle.condition.currentCondition;
    if (missing <= 0) {
      return { ok: false, reason: 'Vehicle is already in healthy condition' };
    }

    const cost = this.estimateCost(vehicle);
    const spend = this.economy.spendMoney(
      cost,
      `Repaired ${vehicle.config?.name ?? vehicle.id}`,
      'SERVICE_FEE',
      vehicle.id
    );
    if (!spend.ok) return spend;

    const restored = vehicle.condition.repair(missing);
    this.state.combat.vehicleRepairExpenses += cost;
    if (vehicleManager) {
      vehicleManager.recoverVehicle(vehicle);
    }

    this.events.emit(GAMEPLAY_EVENTS.VEHICLE_REPAIRED, {
      vehicleId: vehicle.id,
      restored,
      cost,
      condition: vehicle.condition.currentCondition,
    });

    return { ok: true, restored, cost, balance: spend.balance };
  }
}
