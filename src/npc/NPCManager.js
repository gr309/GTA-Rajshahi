import * as THREE from 'three';
import { NPC } from './NPC.js';
import { PedestrianAI } from './PedestrianAI.js';

/** Shirt color palette to give each pedestrian a unique look */
const SHIRT_COLORS = [
  0x4a90d9, 0xe8a838, 0x2ecc71, 0xe74c3c, 0x9b59b6,
  0x1abc9c, 0xf39c12, 0x3498db, 0xe67e22, 0x27ae60,
];

/**
 * NPCManager — spawns, updates, and despawns pedestrian NPCs.
 *
 * Uses a simple spatial grid for nearest-NPC queries and NPC-NPC separation.
 */
export class NPCManager {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physics
   * @param {import('../navigation/PedestrianGraph.js').PedestrianGraph} pedGraph
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {object} [opts]
   */
  constructor(scene, physics, pedGraph, routePlanner, opts = {}) {
    this.scene = scene;
    this.physics = physics;
    this.pedGraph = pedGraph;
    this.routePlanner = routePlanner;

    this.maxNPCs = opts.maxNPCs ?? 25;
    this.spawnRadius = opts.spawnRadius ?? 60;
    this.despawnRadius = opts.despawnRadius ?? 85;
    this.minSpawnDist = opts.minSpawnDist ?? 15;

    this.root = new THREE.Group();
    this.root.name = 'NPCRoot';
    if (scene) scene.add(this.root);

    /** @type {Array<{ npc: NPC, ai: PedestrianAI }>} */
    this.entries = [];

    this._populationTimer = 0;
    this._aiTimer = 0;
    this._AI_FREQ = 1 / 20; // 20 Hz
    this._aiAccum = 0;
    this._seedCounter = 0;

    this._playerVehicles = [];
    this._playerEntity = null;
  }

  /**
   * Populate initial pedestrians around focus position so sidewalks are immediately alive.
   * @param {{ x: number, z: number }} focusPos
   */
  spawnInitial(focusPos = { x: 0, z: 0 }) {
    if (this.pedGraph.nodeCount === 0) return;
    let guard = 0;
    while (this.entries.length < this.maxNPCs && guard < this.maxNPCs * 4) {
      this._trySpawnOne(focusPos);
      guard += 1;
    }
  }

  /**
   * @param {Array<import('../vehicles/Vehicle.js').Vehicle>} playerVehicles
   * @param {{ position: THREE.Vector3 }} playerEntity
   */
  setPlayerRefs(playerVehicles, playerEntity) {
    this._playerVehicles = playerVehicles;
    this._playerEntity = playerEntity;
  }

  /**
   * Per-frame update.
   * @param {number} dt
   * @param {{ position: THREE.Vector3 }} focusEntity
   */
  update(dt, focusEntity) {
    if (!focusEntity) return;
    const fp = focusEntity.position ?? focusEntity;

    // AI at reduced frequency
    this._aiAccum += dt;
    const runAI = this._aiAccum >= this._AI_FREQ;
    if (runAI) this._aiAccum -= this._AI_FREQ;

    // All moving vehicles (player + traffic) for reaction detection
    const allVehicles = this._playerVehicles;

    if (runAI) {
      for (const { npc, ai } of this.entries) {
        ai.update(this._AI_FREQ, allVehicles, this._playerEntity, this.physics);
      }
      // Simple NPC-NPC separation
      this._separateNPCs();
    }

    // Population management at ~1 Hz
    this._populationTimer += dt;
    if (this._populationTimer > 1.0) {
      this._populationTimer = 0;
      this._manageDespawns(fp);
      this._manageSpawns(fp);
    }
  }

  /** @private */
  _separateNPCs() {
    const minDist = 0.65; // NPC-NPC clearance metres
    for (let i = 0; i < this.entries.length; i++) {
      for (let j = i + 1; j < this.entries.length; j++) {
        const a = this.entries[i].npc;
        const b = this.entries[j].npc;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist && dist > 0.001) {
          const push = (minDist - dist) * 0.5 / dist;
          a.position.x -= dx * push; a.position.z -= dz * push;
          b.position.x += dx * push; b.position.z += dz * push;
        }
      }
    }
  }

  /** @private */
  _manageDespawns(fp) {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const { npc } = this.entries[i];
      const dist = Math.hypot(npc.position.x - fp.x, npc.position.z - fp.z);
      if (dist > this.despawnRadius) {
        this._removeEntry(i);
      }
    }
  }

  /** @private */
  _manageSpawns(fp) {
    if (this.entries.length >= this.maxNPCs) return;
    if (this.pedGraph.nodeCount === 0) return;

    const needed = this.maxNPCs - this.entries.length;
    const attempts = Math.min(needed, 3);

    for (let i = 0; i < attempts; i++) {
      this._trySpawnOne(fp);
    }
  }

  /** @private */
  _trySpawnOne(fp) {
    // Pick a random pedestrian graph node in spawn ring
    const nodes = [...this.pedGraph.nodes.values()].filter(n => {
      const d = Math.hypot(n.x - fp.x, n.z - fp.z);
      return d >= this.minSpawnDist && d <= this.spawnRadius;
    });
    if (nodes.length === 0) return;

    this._seedCounter++;
    const node = nodes[this._seedCounter % nodes.length];

    // Player clearance
    if (Math.hypot(fp.x - node.x, fp.z - node.z) < this.minSpawnDist) return;

    // NPC clearance
    for (const { npc } of this.entries) {
      if (Math.hypot(npc.position.x - node.x, npc.position.z - node.z) < 2.5) return;
    }

    const color = SHIRT_COLORS[this._seedCounter % SHIRT_COLORS.length];
    const id = `npc-${this._seedCounter}`;
    const npc = new NPC(id, node.x, node.z, color);
    const ai = new PedestrianAI(npc, this.routePlanner, this.pedGraph);
    ai._rng = (this._seedCounter * 0.6180339887) % 1;

    npc._idleTimer = 0.5; // start walking soon
    npc.state = 'IDLE';

    this.entries.push({ npc, ai });
    this.root.add(npc.group);
    ai.assignRandomDestination();
  }

  /** @private */
  _removeEntry(i) {
    const { npc } = this.entries[i];
    this.root.remove(npc.group);
    npc.dispose();
    this.entries.splice(i, 1);
  }

  /** @returns {{ npcs: number, stuck: number }} */
  getDebugStats() {
    const stuck = this.entries.filter(e => e.npc.state === 'STUCK').length;
    return { npcs: this.entries.length, stuck };
  }

  dispose() {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      this._removeEntry(i);
    }
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
