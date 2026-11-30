import { COMBAT_CONFIG } from '../config/combat.config.js';
import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages fictional medical clinics, paid health restoration, and medical consumable effects.
 */
export class MedicalServiceManager {
  /**
   * @param {{
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   inventory: import('../inventory/InventoryManager.js').InventoryManager,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   playerHealth: import('../health/HealthComponent.js').HealthComponent,
   *   stamina: import('../health/StaminaManager.js').StaminaManager
   * }} deps
   */
  constructor(deps) {
    this.economy = deps.economy;
    this.inventory = deps.inventory;
    this.interactions = deps.interactions;
    this.state = deps.gameState;
    this.events = deps.events;
    this.playerHealth = deps.playerHealth;
    this.stamina = deps.stamina;

    this.clinic = null;
    this._clinicInteractId = null;
  }

  buildForMap(mapId, pedGraph) {
    this.clear();
    const cfg = COMBAT_CONFIG.medical.clinics[mapId] ?? COMBAT_CONFIG.medical.clinics['shaheb-bazar'];
    let x = cfg.anchor.x;
    let z = cfg.anchor.z;
    if (pedGraph?.nodeCount > 0) {
      const n = pedGraph.nearestNode(x, z);
      if (n) { x = n.x; z = n.z; }
    }
    this.clinic = { ...cfg, location: { x, y: 0, z } };
    this._clinicInteractId = `interact_${cfg.id}`;

    this.interactions?.register(
      new Interactable({
        id: this._clinicInteractId,
        type: INTERACTION_TYPES.SERVICE,
        name: this.clinic.name,
        promptLabel: `Medical Treatment at ${this.clinic.name} (৳${COMBAT_CONFIG.medical.healServiceFee})`,
        position: this.clinic.location,
        radius: 3.8,
        showMarker: true,
        markerColor: 0xef4444,
        isAvailable: () => this.playerHealth.isAlive && this.playerHealth.currentHealth < this.playerHealth.maxHealth,
        onInteract: () => this.treatPlayerAtClinic(),
      })
    );
  }

  treatPlayerAtClinic() {
    if (!this.playerHealth.isAlive) return { ok: false, reason: 'Player defeated' };
    if (this.playerHealth.currentHealth >= this.playerHealth.maxHealth) {
      return { ok: false, reason: 'Health is already full' };
    }

    const fee = COMBAT_CONFIG.medical.healServiceFee;
    const spend = this.economy.spendMoney(fee, `Medical treatment at ${this.clinic?.name ?? 'Clinic'}`, 'SERVICE_FEE', 'clinic_heal');
    if (!spend.ok) return spend;

    const gained = this.playerHealth.heal(this.playerHealth.maxHealth);
    this.state.combat.health = this.playerHealth.currentHealth;
    this.state.combat.medicalExpenses += fee;

    this.events.emit(GAMEPLAY_EVENTS.MEDICAL_SERVICE_COMPLETED, {
      clinicId: this.clinic?.id ?? 'clinic',
      healed: gained,
      cost: fee,
    });
    return { ok: true, healed: gained, cost: fee, balance: spend.balance };
  }

  /** Consume a food/drink/first-aid item and apply its health/stamina effect. */
  useConsumable(itemId) {
    const effect = COMBAT_CONFIG.medical.consumableEffects[itemId];
    if (!effect) return { ok: false, reason: 'No medical effect' };
    const res = this.inventory.useItem(itemId);
    if (!res.ok) return res;

    const healed = effect.health > 0 ? this.playerHealth.heal(effect.health) : 0;
    const stam = effect.stamina > 0 ? this.stamina.restore(effect.stamina) : 0;
    this.state.combat.health = this.playerHealth.currentHealth;

    this.events.emit(GAMEPLAY_EVENTS.MEDICAL_ITEM_USED, {
      itemId,
      healed,
      staminaRestored: stam,
    });
    return { ok: true, healed, staminaRestored: stam };
  }

  clear() {
    if (this._clinicInteractId) {
      this.interactions?.unregister(this._clinicInteractId);
      this._clinicInteractId = null;
    }
    this.clinic = null;
  }
}
