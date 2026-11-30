import * as THREE from 'three';

/**
 * NPC — a single pedestrian agent.
 *
 * Uses a simplified procedural capsule mesh (same style as the existing
 * procedural character fallback) with material color variation for variety.
 * No external asset is loaded per NPC to keep draw calls low.
 *
 * Animation states: IDLE | WALKING | WAITING | CROSSING_ROAD | AVOIDING | REACTING | STUCK | DESPAWNING
 */
export class NPC {
  /**
   * @param {string} id
   * @param {number} x @param {number} z
   * @param {number} colorHex
   */
  constructor(id, x, z, colorHex = 0x4a90d9) {
    this.id = id;
    this.position = new THREE.Vector3(x, 0, z);
    this.yaw = Math.random() * Math.PI * 2;
    this.speed = 0.9 + Math.random() * 0.7; // m/s walking speed (0.9–1.6)
    this.radius = 0.28;
    this.height = 1.75;

    /** @type {'IDLE'|'WALKING'|'WAITING'|'CROSSING_ROAD'|'AVOIDING'|'REACTING'|'STUCK'|'DESPAWNING'} */
    this.state = 'IDLE';

    /** @type {Array<{x:number,z:number}>} */
    this.waypoints = [];
    this.waypointIdx = 0;

    this._idleTimer = Math.random() * 2;
    this._stuckTimer = 0;
    this._reactTimer = 0;
    this._crossTimer = 0;

    // 3D scene representation
    this.group = new THREE.Group();
    this.group.name = `NPC_${id}`;
    this._buildMesh(colorHex);
    this.group.position.copy(this.position);
  }

  /**
   * Build a simple low-poly humanoid mesh (body + head, 2 draw calls shared materials).
   * @private
   */
  _buildMesh(colorHex) {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.85,
      metalness: 0.0,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a574, roughness: 0.9 });

    // Body (box-ish capsule via cylinder)
    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.1, 6);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.position.y = 0.75;
    body.castShadow = true;
    this.group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.19, 6, 5);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.6;
    head.castShadow = true;
    this.group.add(head);

    this._mat = mat;
  }

  /**
   * Sync group transform to physics position.
   */
  syncTransform() {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw + Math.PI; // face direction of travel
  }

  dispose() {
    this._mat?.dispose();
    this.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
    });
  }
}
