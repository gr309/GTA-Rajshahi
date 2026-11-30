import { ItemRegistry } from './ItemRegistry.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages player inventory items, quantities, job items, and item consumption.
 */
export class InventoryManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;
  }

  /**
   * Add `qty` of `itemId` to inventory.
   * @param {string} itemId
   * @param {number} [qty=1]
   */
  addItem(itemId, qty = 1) {
    const def = ItemRegistry.get(itemId);
    if (!def || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, reason: 'Invalid item or quantity' };
    }
    const count = Math.round(qty);
    const current = this.state.inventory[itemId] ?? 0;
    this.state.inventory[itemId] = def.stackable ? current + count : 1;

    if (!this.state.ownedItems.includes(itemId)) {
      this.state.ownedItems.push(itemId);
    }

    this.events.emit(GAMEPLAY_EVENTS.ITEM_ADDED, {
      itemId,
      item: def,
      quantity: count,
      totalQuantity: this.state.inventory[itemId],
    });
    return { ok: true, totalQuantity: this.state.inventory[itemId] };
  }

  /**
   * Remove `qty` of `itemId` if owned.
   * @param {string} itemId
   * @param {number} [qty=1]
   */
  removeItem(itemId, qty = 1) {
    const def = ItemRegistry.get(itemId);
    if (!def || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, reason: 'Invalid item or quantity' };
    }
    const count = Math.round(qty);
    const current = this.state.inventory[itemId] ?? 0;
    if (current < count) {
      return { ok: false, reason: 'Insufficient item quantity' };
    }

    const next = current - count;
    if (next <= 0) {
      delete this.state.inventory[itemId];
    } else {
      this.state.inventory[itemId] = next;
    }

    this.events.emit(GAMEPLAY_EVENTS.ITEM_REMOVED, {
      itemId,
      item: def,
      quantity: count,
      totalQuantity: next,
    });
    return { ok: true, totalQuantity: next };
  }

  /**
   * Consume a usable item (food, drinks, medical).
   * @param {string} itemId
   */
  useItem(itemId) {
    const def = ItemRegistry.get(itemId);
    if (!def || !def.usable) {
      return { ok: false, reason: 'Item cannot be used' };
    }
    return this.removeItem(itemId, 1);
  }

  /** @param {string} itemId */
  getQuantity(itemId) {
    return this.state.inventory[itemId] ?? 0;
  }

  /** @param {string} itemId @param {number} [qty=1] */
  hasItem(itemId, qty = 1) {
    return this.getQuantity(itemId) >= qty;
  }

  /** @returns {Array<{ item: object, quantity: number }>} */
  getAllItems() {
    return Object.entries(this.state.inventory)
      .filter(([, q]) => q > 0)
      .map(([id, quantity]) => ({ item: ItemRegistry.get(id), quantity }))
      .filter((entry) => Boolean(entry.item));
  }
}
