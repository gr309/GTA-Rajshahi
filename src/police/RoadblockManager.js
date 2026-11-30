import * as THREE from 'three';
import { POLICE_CONFIG } from '../config/police.config.js';

/**
 * Spawns temporary procedural roadblock barriers on valid road segments
 * at wanted level >= 3, registering static colliders and cleaning them up afterward.
 */
export class RoadblockManager {
  /**
   * @param {THREE.Scene | null} scene
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(scene = null, physics = null) {
    this.scene = scene;
    this.physics = physics;

    /** @type {Array<{ id: string, position: {x:number,z:number}, mesh: THREE.Group | null, collider: object | null }>} */
    this.roadblocks = [];
    this._seq = 0;
  }

  /**
   * Ensure up to `maxActive` roadblocks exist when wanted >= minWantedLevel.
   * Clears all roadblocks when wantedLevel < minWantedLevel.
   */
  updateForWanted(wantedLevel, playerPos, roadGraph) {
    if (wantedLevel < POLICE_CONFIG.roadblocks.minWantedLevel) {
      if (this.roadblocks.length > 0) this.clear();
      return;
    }

    if (this.roadblocks.length >= POLICE_CONFIG.roadblocks.maxActive) return;
    if (!roadGraph?.segments?.length || !playerPos) return;

    const targetDist = POLICE_CONFIG.roadblocks.spawnDistM;
    let bestSeg = null;
    let bestDiff = Infinity;

    for (const seg of roadGraph.segments) {
      const mx = (seg.x0 + seg.x1) * 0.5;
      const mz = (seg.z0 + seg.z1) * 0.5;
      const d = Math.hypot(mx - playerPos.x, mz - playerPos.z);
      if (d < 28 || d > 110) continue;
      if (this.roadblocks.some((rb) => Math.hypot(rb.position.x - mx, rb.position.z - mz) < 20)) continue;
      const diff = Math.abs(d - targetDist);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSeg = seg;
      }
    }

    if (bestSeg) {
      this._spawnAtSegment(bestSeg);
    }
  }

  _spawnAtSegment(seg) {
    const mx = (seg.x0 + seg.x1) * 0.5;
    const mz = (seg.z0 + seg.z1) * 0.5;
    const id = `rb_${++this._seq}`;

    let mesh = null;
    if (this.scene) {
      mesh = new THREE.Group();
      mesh.name = `Roadblock_${id}`;
      mesh.position.set(mx, 0, mz);
      mesh.rotation.y = seg.yaw;

      const mat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.45), mat);
      b1.position.set(-1.1, 0.48, 0);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.48), stripeMat);
      b2.position.set(-1.1, 0.68, 0);
      mesh.add(b1, b2);
      this.scene.add(mesh);
    }

    let collider = null;
    if (this.physics?.staticColliders) {
      collider = {
        minX: mx - 1.3,
        minY: 0,
        minZ: mz - 1.3,
        maxX: mx + 1.3,
        maxY: 1.1,
        maxZ: mz + 1.3,
        blocksCamera: false,
      };
      this.physics.staticColliders.push(collider);
    }

    this.roadblocks.push({ id, position: { x: mx, z: mz }, mesh, collider });
  }

  clear() {
    for (const rb of this.roadblocks) {
      if (rb.mesh) {
        if (this.scene && rb.mesh.parent === this.scene) {
          this.scene.remove(rb.mesh);
        }
        rb.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
      }
      if (rb.collider && this.physics?.staticColliders) {
        const idx = this.physics.staticColliders.indexOf(rb.collider);
        if (idx !== -1) this.physics.staticColliders.splice(idx, 1);
      }
    }
    this.roadblocks = [];
  }
}
