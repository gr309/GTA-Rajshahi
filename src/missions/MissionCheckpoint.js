/**
 * Captures lightweight mission restart state so failed missions can retry cleanly
 * without duplicating money, XP, or mission items.
 */
export class MissionCheckpoint {
  constructor() {
    /** @type {Set<string>} */
    this._spawnedItems = new Set();
  }

  recordMissionItem(itemId) {
    if (itemId) this._spawnedItems.add(itemId);
  }

  /**
   * Remove leftover temporary mission items (delivery_package / document_envelope)
   * when a mission fails or restarts, without touching player-bought consumables.
   * @param {import('../inventory/InventoryManager.js').InventoryManager} inventory
   */
  cleanupTemporaryItems(inventory) {
    if (!inventory) return;
    for (const itemId of this._spawnedItems) {
      const qty = inventory.getQuantity(itemId);
      if (qty > 0) {
        inventory.removeItem(itemId, qty);
      }
    }
    this._spawnedItems.clear();
  }
}
