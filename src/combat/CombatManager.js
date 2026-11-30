import * as THREE from 'three';
import { HitDetection } from './HitDetection.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Central combat coordinator handling player attacks, cooldowns, blocking,
 * stamina/ammo consumption, hit detection, and police offence triggers.
 */
export class CombatManager {
  /**
   * @param {{
   *   scene?: THREE.Scene | null,
   *   physics: import('../physics/PhysicsWorld.js').PhysicsWorld | null,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   damageManager: import('../health/DamageManager.js').DamageManager,
   *   staminaManager: import('../health/StaminaManager.js').StaminaManager,
   *   equipmentManager: import('./EquipmentManager.js').EquipmentManager,
   *   crimeManager: import('../law/CrimeManager.js').CrimeManager
   * }} deps
   */
  constructor(deps) {
    this.scene = deps.scene ?? null;
    this.physics = deps.physics ?? null;
    this.events = deps.events;
    this.damage = deps.damageManager;
    this.stamina = deps.staminaManager;
    this.equipment = deps.equipmentManager;
    this.crime = deps.crimeManager;

    this.cooldownTimer = 0;
    this.isAimingOrBlocking = false;
    this.inCombat = false;
    this._combatIdleTimer = 0;
    this._fxList = [];
  }

  update(dt) {
    this.equipment.update(dt);
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }

    if (this.inCombat) {
      this._combatIdleTimer += dt;
      if (this._combatIdleTimer > 8.0) {
        this.inCombat = false;
        this.events.emit(GAMEPLAY_EVENTS.COMBAT_ENDED, {});
      }
    }

    // Fade lightweight tracer lines
    for (let i = this._fxList.length - 1; i >= 0; i -= 1) {
      const fx = this._fxList[i];
      fx.ttl -= dt;
      if (fx.ttl <= 0) {
        if (this.scene && fx.line.parent === this.scene) this.scene.remove(fx.line);
        fx.line.geometry.dispose();
        fx.line.material.dispose();
        this._fxList.splice(i, 1);
      }
    }
  }

  /**
   * Perform an attack with the currently equipped item.
   */
  performPlayerAttack(playerPos, forwardXZ, targets = []) {
    if (this.cooldownTimer > 0 || this.equipment.isReloading) {
      return { ok: false, reason: 'Cooldown or reloading' };
    }

    const def = this.equipment.selectedDef;
    if (!def) return { ok: false, reason: 'No equipment' };

    if (def.staminaCost > 0 && !this.stamina.canPerform(def.staminaCost)) {
      return { ok: false, reason: 'Insufficient stamina' };
    }
    if (def.requiresAmmo && !this.equipment.consumeRound(def.id)) {
      this.equipment.startReload();
      return { ok: false, reason: 'Out of ammo — reloading' };
    }

    if (def.staminaCost > 0) {
      this.stamina.consume(def.staminaCost);
    }

    this.cooldownTimer = def.cooldownSec;
    if (!this.inCombat) {
      this.inCombat = true;
      this.events.emit(GAMEPLAY_EVENTS.COMBAT_STARTED, {});
    }
    this._combatIdleTimer = 0;

    this.events.emit(GAMEPLAY_EVENTS.ATTACK_STARTED, { equipmentId: def.id });

    const isMelee = def.category !== 'ranged';
    const hit = HitDetection.findHitTarget(
      playerPos,
      forwardXZ,
      def.range,
      targets,
      this.physics,
      isMelee
    );

    if (!isMelee && this.scene) {
      const endX = playerPos.x + forwardXZ.x * (hit ? hit.distance : def.range);
      const endZ = playerPos.z + forwardXZ.z * (hit ? hit.distance : def.range);
      this._spawnTracer(playerPos.x, 1.35, playerPos.z, endX, 1.25, endZ);
    }

    let dmgEvt = null;
    if (hit) {
      dmgEvt = this.damage.applyDamage({
        sourceId: 'player',
        targetHealth: hit.target.health,
        category: isMelee ? 'MELEE' : 'RANGED',
        amount: def.damage,
        impactPos: { x: hit.target.position.x, z: hit.target.position.z },
      });

      if (hit.target.isProtected && this.crime) {
        this.crime.reportOffence('PEDESTRIAN_COLLISION', hit.target.position, {
          targetId: hit.target.id,
          speedMs: 5.0,
        });
      }
    }

    this.events.emit(GAMEPLAY_EVENTS.ATTACK_COMPLETED, {
      equipmentId: def.id,
      hitTargetId: hit?.target?.id ?? null,
      damage: dmgEvt?.amount ?? 0,
    });

    return { ok: true, hit: Boolean(hit), damage: dmgEvt?.amount ?? 0 };
  }

  _spawnTracer(x0, y0, z0, x1, y1, z1) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x0, y0, z0),
      new THREE.Vector3(x1, y1, z1),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this._fxList.push({ line, ttl: 0.12 });
  }

  dispose() {
    for (const fx of this._fxList) {
      if (this.scene && fx.line.parent === this.scene) this.scene.remove(fx.line);
      fx.line.geometry.dispose();
      fx.line.material.dispose();
    }
    this._fxList = [];
  }
}
