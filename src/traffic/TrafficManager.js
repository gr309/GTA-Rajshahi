import * as THREE from 'three';
import { Vehicle } from '../vehicles/Vehicle.js';
import { VehiclePhysics } from '../vehicles/VehiclePhysics.js';
import { VehicleRegistry } from '../vehicles/VehicleRegistry.js';
import { VehicleAssetLoader } from '../vehicles/VehicleAssetLoader.js';
import { buildAutoRickshawVisual } from '../vehicles/types/AutoRickshaw.js';
import { buildSedanVisual } from '../vehicles/types/Sedan.js';
import { buildMotorcycleVisual } from '../vehicles/types/Motorcycle.js';
import { TrafficVehicleAI } from './TrafficVehicleAI.js';
import { IntersectionManager } from './IntersectionManager.js';

/** Vehicle type pool: mix similar to Shaheb Bazar reality */
const TRAFFIC_TYPE_POOL = ['auto-rickshaw', 'auto-rickshaw', 'auto-rickshaw', 'sedan', 'motorcycle', 'motorcycle'];
const TRAFFIC_COLORS = [0x0f7a53, 0x136f63, 0x3b4958, 0x9aa4b0, 0xb9232c, 0x1c2530, 0x1b7a3d, 0x4a4a4a];

/**
 * TrafficManager — spawns, updates, and despawns autonomous traffic vehicles.
 *
 * Uses VehiclePhysics for physics (same as player vehicles), TrafficVehicleAI
 * for route planning and steering, and IntersectionManager for junction control.
 */
export class TrafficManager {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physics
   * @param {import('../navigation/RoadGraph.js').RoadGraph} roadGraph
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {object} [opts]
   */
  constructor(scene, physics, roadGraph, routePlanner, opts = {}) {
    this.scene = scene;
    this.physics = physics;
    this.roadGraph = roadGraph;
    this.routePlanner = routePlanner;

    this.maxVehicles = opts.maxVehicles ?? 12;
    this.spawnRadius = opts.spawnRadius ?? 180;
    this.despawnRadius = opts.despawnRadius ?? 220;
    this.minSpawnDist = opts.minSpawnDist ?? 30; // don't spawn right in front of player

    this.vehiclePhysics = new VehiclePhysics(physics);
    this.intersectionMgr = new IntersectionManager();

    this.root = new THREE.Group();
    this.root.name = 'TrafficRoot';
    if (scene) scene.add(this.root);

    /** @type {Array<{ vehicle: Vehicle, ai: TrafficVehicleAI }>} */
    this.entries = [];

    /** @type {Map<string, object>} cached vehicle configs */
    this._configs = new Map();

    this._spawnTimer = 0;
    this._populationTimer = 0;
    this._aiTimer = 0;
    this._AI_FREQ = 1 / 25; // 25 Hz AI updates

    // AI update accumulator
    this._aiAccum = 0;

    // Reference to player vehicles for collision avoidance
    this._playerVehicles = [];
    this._playerEntity = null;

    // Seed counter for deterministic seeding
    this._seedCounter = 0;
  }

  /**
   * Initialize configs and intersections. Call after road graph is built.
   * @param {object} mapData
   */
  async init(mapData) {
    // Load vehicle configs
    for (const typeId of VehicleRegistry.listTypes()) {
      if (!this._configs.has(typeId)) {
        const cfg = await VehicleAssetLoader.loadConfig(typeId);
        this._configs.set(typeId, cfg);
      }
    }
    this.intersectionMgr.registerIntersections(mapData);
  }

  /**
   * Populate initial autonomous traffic vehicles around focus position so the world is immediately alive.
   * @param {{ x: number, z: number }} focusPos
   */
  spawnInitial(focusPos = { x: 0, z: 0 }) {
    if (this.roadGraph.segments.length === 0) return;
    let guard = 0;
    while (this.entries.length < this.maxVehicles && guard < this.maxVehicles * 4) {
      this._trySpawnOne(focusPos);
      guard += 1;
    }
  }

  /**
   * @param {Array<Vehicle>} playerVehicles
   * @param {{ position: THREE.Vector3 }} playerEntity
   */
  setPlayerRefs(playerVehicles, playerEntity) {
    this._playerVehicles = playerVehicles;
    this._playerEntity = playerEntity;
  }

  /**
   * Per-frame update.
   * @param {number} dt
   * @param {{ position: THREE.Vector3 }} focusEntity  player or active vehicle
   */
  update(dt, focusEntity) {
    if (!focusEntity) return;
    const fp = focusEntity.position ?? focusEntity;

    this.intersectionMgr.update(dt);

    // AI update at reduced frequency
    this._aiAccum += dt;
    const runAI = this._aiAccum >= this._AI_FREQ;
    if (runAI) this._aiAccum -= this._AI_FREQ;

    // Collect all vehicles for physics (traffic + player)
    const allVehicles = this.entries.map(e => e.vehicle).concat(this._playerVehicles);

    for (const entry of this.entries) {
      const { vehicle: v, ai } = entry;

      if (runAI) {
        ai.update(this._AI_FREQ, allVehicles, this._playerEntity);
      }

      // Drive physics with AI input if not player-occupied
      if (!v.driver) {
        this.vehiclePhysics.step(v, ai.input, dt, allVehicles);
      }
      v.updateVisuals(dt);
    }

    // Despawn distant vehicles
    this._populationTimer += dt;
    if (this._populationTimer > 1.0) {
      this._populationTimer = 0;
      this._manageDespawns(fp);
      this._manageSpawns(fp);
    }
  }

  /**
   * @private
   */
  _manageDespawns(fp) {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const { vehicle: v, ai } = this.entries[i];
      // Skip if player is in this vehicle
      if (v.driver) continue;
      const dist = Math.hypot(v.position.x - fp.x, v.position.z - fp.z);
      if (dist > this.despawnRadius) {
        ai.state = 'DESPAWNING';
        this._removeEntry(i);
      }
    }
  }

  /**
   * @private
   */
  _manageSpawns(fp) {
    if (this.entries.length >= this.maxVehicles) return;
    if (this.roadGraph.segments.length === 0) return;

    const needed = this.maxVehicles - this.entries.length;
    const attempts = Math.min(needed, 2); // spawn up to 2 per tick

    for (let attempt = 0; attempt < attempts; attempt++) {
      this._trySpawnOne(fp);
    }
  }

  /**
   * @private
   */
  _trySpawnOne(fp) {
    // Pick a random far segment in spawn ring
    const segs = this.roadGraph.segments.filter(s => {
      const mx = (s.x0 + s.x1) * 0.5;
      const mz = (s.z0 + s.z1) * 0.5;
      const d = Math.hypot(mx - fp.x, mz - fp.z);
      return d >= this.minSpawnDist && d <= this.spawnRadius;
    });

    if (segs.length === 0) return;

    this._seedCounter++;
    const seed = this._seedCounter;
    const seg = segs[seed % segs.length];
    const t = 0.5; // midpoint
    const x = seg.x0 + (seg.x1 - seg.x0) * t;
    const z = seg.z0 + (seg.z1 - seg.z0) * t;

    // Check clearance against all existing vehicles
    const allVeh = this.entries.map(e => e.vehicle).concat(this._playerVehicles);
    for (const v of allVeh) {
      if (Math.hypot(v.position.x - x, v.position.z - z) < 6) return;
    }
    // Player clearance
    if (Math.hypot(fp.x - x, fp.z - z) < this.minSpawnDist) return;

    const typeIdx = seed % TRAFFIC_TYPE_POOL.length;
    const typeId = TRAFFIC_TYPE_POOL[typeIdx];
    const color = TRAFFIC_COLORS[seed % TRAFFIC_COLORS.length];
    const cfg = this._configs.get(typeId) ?? VehicleRegistry.getDefaults(typeId);
    const instanceId = `traffic-${typeId}-${seed}`;

    const vehicle = new Vehicle(instanceId, cfg, { x, y: 0.03, z, yaw: seg.yaw, ownership: 'NPC_OWNED' }, null);
    this._buildVisual(vehicle, cfg, typeId, color);

    const ai = new TrafficVehicleAI(vehicle, this.routePlanner, this.roadGraph);
    ai._rng = (seed * 0.6180339887) % 1; // golden-ratio scramble for variety

    this.entries.push({ vehicle, ai });
    this.root.add(vehicle.group);
  }

  /**
   * @private
   */
  _buildVisual(vehicle, cfg, typeId, color) {
    if (typeId === 'auto-rickshaw') buildAutoRickshawVisual(vehicle, color);
    else if (typeId === 'sedan') buildSedanVisual(vehicle, color);
    else buildMotorcycleVisual(vehicle, color);
    vehicle.isFallback = false;
  }

  /**
   * @private
   */
  _removeEntry(i) {
    const { vehicle } = this.entries[i];
    this.root.remove(vehicle.group);
    vehicle.dispose();
    this.entries.splice(i, 1);
  }

  /** All traffic vehicles as a flat array (for collision queries etc.). */
  get vehicles() {
    return this.entries.map(e => e.vehicle);
  }

  /** @returns {{ vehicles: number, blocked: number, intersectionQueue: number }} */
  getDebugStats() {
    const blocked = this.entries.filter(e => e.ai.state === 'BLOCKED' || e.ai.state === 'BRAKING').length;
    return {
      vehicles: this.entries.length,
      blocked,
      intersectionQueue: this.intersectionMgr.queueTotal,
    };
  }

  /** Dispose all entries. */
  dispose() {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      this._removeEntry(i);
    }
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
