import { ShopRegistry } from './ShopRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages interactive shops, product purchases, and vehicle service points across maps.
 */
export class ShopManager {
  /**
   * @param {import('../economy/EconomyManager.js').EconomyManager} economy
   * @param {import('../inventory/InventoryManager.js').InventoryManager} inventory
   * @param {import('../interactions/InteractionManager.js').InteractionManager} interactions
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(economy, inventory, interactions, events) {
    this.economy = economy;
    this.inventory = inventory;
    this.interactions = interactions;
    this.events = events;
    /** @type {(() => number) | null} */
    this.getCurrentHour = null;

    /** @type {Map<string, object>} */
    this.shops = new Map();
    /** @type {((shop: object) => void) | null} */
    this.onOpenShopRequested = null;
  }

  /**
   * Place shops on valid pedestrian/roadside nodes for the active map.
   * @param {import('../navigation/PedestrianGraph.js').PedestrianGraph | null} pedGraph
   * @param {import('../navigation/RoadGraph.js').RoadGraph | null} roadGraph
   */
  buildForMap(pedGraph, roadGraph) {
    this.clear();
    const defs = ShopRegistry.list();

    for (const def of defs) {
      let x = def.anchor.x;
      let z = def.anchor.z;

      if (def.category === 'service' && roadGraph?.nodeCount > 0) {
        const nearest = roadGraph.nearestNode(x, z);
        if (nearest) { x = nearest.x; z = nearest.z; }
      } else if (pedGraph?.nodeCount > 0) {
        const nearest = pedGraph.nearestNode(x, z);
        if (nearest) { x = nearest.x; z = nearest.z; }
      }

      const shop = {
        ...def,
        location: { x, y: 0, z },
      };
      this.shops.set(shop.id, shop);

      const isService = shop.category === 'service';
      this.interactions.register(
        new Interactable({
          id: `interact_${shop.id}`,
          type: isService ? INTERACTION_TYPES.SERVICE : INTERACTION_TYPES.SHOP,
          name: shop.name,
          promptLabel: isService ? `Open ${shop.name}` : `Shop at ${shop.name}`,
          position: shop.location,
          radius: isService ? 5.2 : 3.5,
          showMarker: true,
          onInteract: () => {
            this.onOpenShopRequested?.(shop);
          },
          meta: { shopId: shop.id },
        })
      );
    }
  }

  /**
   * Purchase `qty` of `itemId` from `shopId`.
   * @param {string} shopId
   * @param {string} itemId
   * @param {number} [qty=1]
   */
  purchaseItem(shopId, itemId, qty = 1) {
    const shop = this.shops.get(shopId) ?? ShopRegistry.get(shopId);
    if (!shop) return { ok: false, reason: 'Shop not found' };
    if (this.getCurrentHour) {
      const hr = this.getCurrentHour();
      if (!ShopRegistry.isOpenAtHour(shop, hr)) {
        return { ok: false, reason: `Closed (Open ${shop.openHour}:00–${shop.closeHour}:00)` };
      }
    }

    const listing = shop.products.find((p) => p.itemId === itemId);
    const itemDef = ItemRegistry.get(itemId);
    if (!listing || !itemDef) return { ok: false, reason: 'Item not sold here' };
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, reason: 'Invalid quantity' };

    const count = Math.round(qty);
    const totalCost = listing.price * count;

    const spend = this.economy.spendMoney(
      totalCost,
      `Bought ${count}x ${itemDef.name} at ${shop.name}`,
      'SHOP_PURCHASE',
      itemId
    );
    if (!spend.ok) return spend;

    this.inventory.addItem(itemId, count);
    this.events.emit(GAMEPLAY_EVENTS.SHOP_PURCHASED, {
      shopId,
      shopName: shop.name,
      itemId,
      itemName: itemDef.name,
      quantity: count,
      totalCost,
    });

    return { ok: true, totalCost, balance: spend.balance };
  }

  /**
   * Recover/service an active vehicle onto the nearest clear road segment.
   * Optionally deducts `serviceFee` if `paid === true`.
   * @param {string} shopId
   * @param {import('../vehicles/Vehicle.js').Vehicle | null} vehicle
   * @param {import('../vehicles/VehicleManager.js').VehicleManager | null} vehicleManager
   * @param {boolean} [paid=true]
   */
  serviceVehicle(shopId, vehicle, vehicleManager, paid = true) {
    if (!vehicle || !vehicleManager) {
      return { ok: false, reason: 'No active vehicle to service' };
    }
    const shop = this.shops.get(shopId) ?? ShopRegistry.get(shopId);
    const fee = shop?.serviceFee ?? 50;

    if (paid && fee > 0) {
      const spend = this.economy.spendMoney(
        fee,
        `Vehicle service & recovery at ${shop?.name ?? 'Service Point'}`,
        'SERVICE_FEE',
        vehicle.id
      );
      if (!spend.ok) return spend;
    }

    vehicleManager.recoverVehicle(vehicle);
    return { ok: true, fee: paid ? fee : 0, balance: this.economy.getBalance() };
  }

  clear() {
    for (const shop of this.shops.values()) {
      this.interactions.unregister(`interact_${shop.id}`);
    }
    this.shops.clear();
  }
}
