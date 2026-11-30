import * as THREE from 'three';
import { COMBAT_CONFIG } from '../config/combat.config.js';
import { HealthComponent } from '../health/HealthComponent.js';
import { NPC } from './NPC.js';

/**
 * Manages lightweight hostile NPCs and non-human training targets for combat encounters.
 */
export class HostileNPCController {
  /**
   * @param {{
   *   scene?: THREE.Scene | null,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   damageManager: import('../health/DamageManager.js').DamageManager
   * }} deps
   */
  constructor(deps) {
    this.scene = deps.scene ?? null;
    this.events = deps.events;
    this.damage = deps.damageManager;

    this.root = new THREE.Group();
    this.root.name = 'HostilesRoot';
    if (this.scene) this.scene.add(this.root);

    /** @type {Array<{ id: string, kind: 'HOSTILE'|'TRAINING_TARGET', position: THREE.Vector3, radius: number, health: HealthComponent, state: string, cooldown: number, mesh: any }>} */
    this.entities = [];
    this._seq = 0;
  }

  spawnTrainingTarget(x, z) {
    const id = `target_${++this._seq}`;
    const health = new HealthComponent({ entityId: id, maxHealth: 50, events: this.events });
    const position = new THREE.Vector3(x, 0, z);
    let mesh = null;

    if (this.scene) {
      mesh = new THREE.Group();
      mesh.position.set(x, 0, z);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 })
      );
      post.position.y = 0.75;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })
      );
      head.position.y = 1.45;
      mesh.add(post, head);
      this.root.add(mesh);
    }

    const entry = {
      id,
      kind: 'TRAINING_TARGET',
      isHostile: false,
      isProtected: false,
      position,
      radius: 0.55,
      health,
      state: 'IDLE',
      cooldown: 0,
      mesh,
    };
    this.entities.push(entry);
    return entry;
  }

  spawnHostile(x, z) {
    if (this.entities.filter((e) => e.kind === 'HOSTILE' && e.health.isAlive).length >= COMBAT_CONFIG.hostiles.maxActive) {
      return null;
    }
    const id = `hostile_${++this._seq}`;
    const health = new HealthComponent({ entityId: id, maxHealth: COMBAT_CONFIG.hostiles.hostileMax ?? 100, events: this.events });
    const npc = new NPC(id, x, z, 0xb91c1c);
    if (this.scene) this.root.add(npc.group);

    const entry = {
      id,
      kind: 'HOSTILE',
      isHostile: true,
      isProtected: false,
      position: npc.position,
      radius: 0.45,
      health,
      state: 'IDLE',
      cooldown: 0,
      mesh: npc,
    };
    this.entities.push(entry);
    return entry;
  }

  update(dt, playerPos, playerHealth, isPlayerBlocking = false) {
    for (const e of this.entities) {
      e.health.update(dt);
      if (!e.health.isAlive) {
        if (e.state !== 'DEFEATED') {
          e.state = 'DEFEATED';
          if (e.mesh?.group) e.mesh.group.visible = false;
          else if (e.mesh?.visible !== undefined) e.mesh.visible = false;
        }
        continue;
      }

      if (e.kind !== 'HOSTILE' || !playerPos || !playerHealth?.isAlive) continue;
      if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);

      const dx = playerPos.x - e.position.x;
      const dz = playerPos.z - e.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > COMBAT_CONFIG.hostiles.detectRange) {
        e.state = 'IDLE';
        continue;
      }

      if (dist <= COMBAT_CONFIG.hostiles.attackRange) {
        e.state = 'ATTACK';
        if (e.cooldown === 0) {
          e.cooldown = COMBAT_CONFIG.hostiles.attackCooldownSec;
          const rawDmg = COMBAT_CONFIG.hostiles.attackDamage;
          const dmg = isPlayerBlocking ? Math.max(2, Math.round(rawDmg * 0.35)) : rawDmg;
          this.damage.applyDamage({
            sourceId: e.id,
            targetHealth: playerHealth,
            category: 'MELEE',
            amount: dmg,
          });
        }
      } else {
        e.state = 'APPROACH';
        const step = Math.min(dist, 2.4 * dt);
        e.position.x += (dx / dist) * step;
        e.position.z += (dz / dist) * step;
        if (e.mesh?.syncTransform) {
          e.mesh.yaw = Math.atan2(-dx, -dz);
          e.mesh.syncTransform();
        }
      }
    }
  }

  clear() {
    for (const e of this.entities) {
      if (e.mesh?.dispose) e.mesh.dispose();
      else if (e.mesh) {
        this.root.remove(e.mesh);
        e.mesh.traverse?.((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
      }
    }
    this.root.clear();
    this.entities = [];
  }

  dispose() {
    this.clear();
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
