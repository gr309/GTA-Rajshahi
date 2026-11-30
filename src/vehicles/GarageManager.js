import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

export const GARAGE_VEHICLE_CATALOG = [
  { category: 'auto-rickshaw', name: 'Electric Auto-Rickshaw', price: 800 },
  { category: 'motorcycle', name: 'Commuter Motorcycle', price: 1200 },
  { category: 'sedan', name: 'Urban Sedan', price: 2000 },
];

export const GARAGE_LOCATIONS = [
  { id: 'garage_zero_point', name: 'Zero Point Municipal Garage (Fictional)', anchor: { x: 18, z: 22 } },
  { id: 'garage_alupotti', name: 'Alupotti Vehicle Depot (Fictional)', anchor: { x: 420, z: 180 } },
];

export const REFUEL_FEE = 60;

/**
 * Manages player-owned vehicles, fictional Rajshahi garages, vehicle purchasing,
 * retrieval/spawning, and refueling/recharging.
 */
export class GarageManager {
  /**
   * @param {{
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   vehicleManager: import('./VehicleManager.js').VehicleManager,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.economy = deps.economy;
    this.vehicleManager = deps.vehicleManager;
    this.interactions = deps.interactions;
    this.events = deps.events;

    this.garages = [];
    /** @type {((garage: any) => void) | null} */
    this.onOpenGarageRequested = null;
  }

  buildForMap(activeMapId, roadGraph) {
    this.clear();
    const locs = activeMapId === 'rajshahi-expanded' ? GARAGE_LOCATIONS : [GARAGE_LOCATIONS[0]];
    for (const def of locs) {
      let x = def.anchor.x;
      let z = def.anchor.z;
      if (roadGraph?.nodeCount > 0) {
        const nearest = roadGraph.nearestNode(x, z);
        if (nearest) { x = nearest.x; z = nearest.z; }
      }
      const g = { ...def, location: { x, y: 0, z } };
      this.garages.push(g);
      this.interactions?.register(
        new Interactable({
          id: `interact_${g.id}`,
          type: INTERACTION_TYPES.SERVICE,
          name: g.name,
          promptLabel: `Open ${g.name}`,
          position: g.location,
          radius: 5.5,
          showMarker: true,
          onInteract: () => {
            this.events?.emit(GAMEPLAY_EVENTS.GARAGE_OPENED, { garage: g });
            this.onOpenGarageRequested?.(g);
          },
        })
      );
    }
  }

  buyVehicle(category) {
    const def = GARAGE_VEHICLE_CATALOG.find((c) => c.category === category);
    if (!def) return { ok: false, reason: 'Unknown vehicle model.' };
    if (!this.economy.canAfford(def.price)) {
      return { ok: false, reason: `Need ৳${def.price} to buy ${def.name}.` };
    }
    const spent = this.economy.spendMoney(def.price, `buy_vehicle:${category}`);
    if (!spent.ok) return spent;

    const ownedId = `owned_${category}_${Date.now()}`;
    const entry = { id: ownedId, category, name: def.name, condition: 100, fuel: 100 };
    this.state.garage.ownedVehicles.push(entry);
    this.state.garage.activeOwnedId = ownedId;
    this.events?.emit(GAMEPLAY_EVENTS.VEHICLE_PURCHASED, { vehicle: entry, price: def.price });
    return { ok: true, vehicle: entry };
  }

  async summonVehicle(ownedId, garageLocation) {
    const entry = this.state.garage.ownedVehicles.find((v) => v.id === ownedId);
    if (!entry) return { ok: false, reason: 'Owned vehicle not found.' };

    // Reuse existing live owned vehicle or spawn near garage
    let live = this.vehicleManager.vehicles.find((v) => v.id === ownedId);
    const spawnPos = {
      x: (garageLocation?.x ?? 18) + 3,
      y: 0,
      z: (garageLocation?.z ?? 22) + 2,
      yaw: 0,
      ownership: 'PLAYER_OWNED',
    };
    if (!live) {
      live = await this.vehicleManager.spawnVehicle?.(entry.category, spawnPos, ownedId);
      if (!live) {
        // Fallback: move nearest matching vehicle
        live = this.vehicleManager.vehicles.find((v) => v.config?.id === entry.category) ?? this.vehicleManager.vehicles[0];
      }
    }
    if (live) {
      live.ownership = 'PLAYER_OWNED';
      live.position.set(spawnPos.x, 0, spawnPos.z);
      live.velocity.set(0, 0, 0);
      live.forwardSpeed = 0;
      if (live.condition) live.condition.currentCondition = entry.condition ?? 100;
      if (live.fuel) live.fuel.current = entry.fuel ?? 100;
      live.syncTransform?.();
    }
    this.state.garage.activeOwnedId = ownedId;
    return { ok: true, vehicle: live };
  }

  refuelVehicle(vehicle) {
    if (!vehicle || !vehicle.fuel) return { ok: false, reason: 'No active vehicle to refuel/recharge.' };
    if (vehicle.fuel.getPercent() >= 100) return { ok: false, reason: `${vehicle.fuel.label} is already full.` };
    if (!this.economy.canAfford(REFUEL_FEE)) {
      if (vehicle.fuel.getPercent() < 20) {
        vehicle.fuel.refill(20 - vehicle.fuel.getPercent());
        this.events?.emit(GAMEPLAY_EVENTS.VEHICLE_REFUELED, {
          vehicleId: vehicle.id,
          energyType: vehicle.fuel.energyType,
          fee: 0,
          emergency: true,
        });
        return { ok: true, fee: 0, emergency: true, label: vehicle.fuel.label };
      }
      return { ok: false, reason: `Need ৳${REFUEL_FEE} to refuel/recharge.` };
    }
    const spent = this.economy.spendMoney(REFUEL_FEE, `refuel:${vehicle.id}`);
    if (!spent.ok) return spent;
    vehicle.fuel.refill(100);
    this.events?.emit(GAMEPLAY_EVENTS.VEHICLE_REFUELED, {
      vehicleId: vehicle.id,
      energyType: vehicle.fuel.energyType,
      fee: REFUEL_FEE,
    });
    return { ok: true, fee: REFUEL_FEE, label: vehicle.fuel.label };
  }

  clear() {
    for (const g of this.garages) {
      this.interactions?.unregister(`interact_${g.id}`);
    }
    this.garages = [];
  }
}
