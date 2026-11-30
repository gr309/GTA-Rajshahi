import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Reusable health component supporting damage, healing, invulnerability windows,
 * incapacitated/defeated states, and damage history.
 */
export class HealthComponent {
  /**
   * @param {{
   *   entityId: string,
   *   maxHealth?: number,
   *   events?: import('../gameplay/GameplayEvents.js').GameplayEvents | null,
   *   isPlayer?: boolean
   * }} opts
   */
  constructor(opts) {
    this.entityId = opts.entityId;
    this.maxHealth = opts.maxHealth ?? 100;
    this.currentHealth = this.maxHealth;
    this.events = opts.events ?? null;
    this.isPlayer = Boolean(opts.isPlayer);

    this.invulnTimer = 0;
    this.incapacitated = false;
    this.defeated = false;
    this.lastDamageSource = null;
    this.damageHistory = [];
  }

  get isAlive() {
    return !this.incapacitated && !this.defeated && this.currentHealth > 0;
  }

  update(dt) {
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
  }

  setInvulnerable(seconds) {
    this.invulnTimer = Math.max(this.invulnTimer, seconds);
  }

  applyDamage(amount, source = 'unknown', category = 'SCRIPTED') {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    if (this.invulnTimer > 0 || this.defeated || this.incapacitated) return 0;

    const prev = this.currentHealth;
    const dmg = Math.min(prev, Math.round(amount));
    this.currentHealth = Math.max(0, prev - dmg);
    this.lastDamageSource = { source, category, amount: dmg, timestamp: Date.now() };
    this.damageHistory.push(this.lastDamageSource);
    if (this.damageHistory.length > 20) this.damageHistory.shift();

    this.events?.emit(GAMEPLAY_EVENTS.HEALTH_CHANGED, {
      entityId: this.entityId,
      isPlayer: this.isPlayer,
      prevHealth: prev,
      health: this.currentHealth,
      maxHealth: this.maxHealth,
      delta: -dmg,
    });

    if (this.currentHealth === 0 && !this.incapacitated) {
      this.incapacitated = true;
      this.defeated = true;
      this.events?.emit(GAMEPLAY_EVENTS.ENTITY_INCAPACITATED, {
        entityId: this.entityId,
        isPlayer: this.isPlayer,
        source,
        category,
      });
      this.events?.emit(GAMEPLAY_EVENTS.ENTITY_DEFEATED, {
        entityId: this.entityId,
        isPlayer: this.isPlayer,
        source,
        category,
      });
    }

    return dmg;
  }

  heal(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    if (this.defeated) return 0;
    const prev = this.currentHealth;
    const next = Math.min(this.maxHealth, prev + Math.round(amount));
    const gained = next - prev;
    if (gained <= 0) return 0;

    this.currentHealth = next;
    this.events?.emit(GAMEPLAY_EVENTS.HEALTH_CHANGED, {
      entityId: this.entityId,
      isPlayer: this.isPlayer,
      prevHealth: prev,
      health: this.currentHealth,
      maxHealth: this.maxHealth,
      delta: gained,
    });
    return gained;
  }

  resetFull(invulnSec = 0) {
    this.currentHealth = this.maxHealth;
    this.incapacitated = false;
    this.defeated = false;
    this.invulnTimer = invulnSec;
    this.events?.emit(GAMEPLAY_EVENTS.HEALTH_CHANGED, {
      entityId: this.entityId,
      isPlayer: this.isPlayer,
      prevHealth: 0,
      health: this.currentHealth,
      maxHealth: this.maxHealth,
      delta: this.maxHealth,
    });
  }
}
