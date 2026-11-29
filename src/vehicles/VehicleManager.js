import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { VehicleAssetLoader } from './VehicleAssetLoader.js';
import { VehicleRegistry } from './VehicleRegistry.js';
import { VehiclePhysics } from './VehiclePhysics.js';
import { buildAutoRickshawVisual } from './types/AutoRickshaw.js';
import { buildSedanVisual } from './types/Sedan.js';
import { buildMotorcycleVisual } from './types/Motorcycle.js';
import { CollisionSystem } from '../physics/CollisionSystem.js';

const DEFAULT_SPAWN_PLAN = [
  { type: 'auto-rickshaw', color: 0x0f7a53, nearSpawn: true },
  { type: 'sedan', color: 0x9aa4b0, nearSpawn: true },
  { type: 'motorcycle', color: 0xb9232c, nearSpawn: true },
  { type: 'auto-rickshaw', color: 0x136f63, nearSpawn: false },
  { type: 'auto-rickshaw', color: 0x1b7a3d, nearSpawn: false },
  { type: 'sedan', color: 0x3b4958, nearSpawn: false },
  { type: 'motorcycle', color: 0x1c2530, nearSpawn: false },
];

/**
 * Orchestrates vehicle asset loading, deterministic road-aligned spawning,
 * physics stepping, on-foot player collision against vehicles, and recovery.
 */
export class VehicleManager {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../core/AssetManager.js').AssetManager | null} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(scene, assets = null, physics = null) {
    this.scene = scene;
    this.assets = assets;
    this.physics = physics;
    this.vehiclePhysics = new VehiclePhysics(physics);

    this.root = new THREE.Group();
    this.root.name = 'VehiclesRoot';
    if (this.scene) {
      this.scene.add(this.root);
    }

    /** @type {Vehicle[]} */
    this.vehicles = [];
    /** @type {Map<string, object>} */
    this.configs = new Map();
    /** @type {Array<{ x0: number, z0: number, x1: number, z1: number, width: number, length: number, midX: number, midZ: number, yaw: number }>} */
    this._roadSegments = [];
    this._probePos = { x: 0, y: 0, z: 0 };
  }

  /**
   * Preload configs for all registered vehicle types (graceful fallback if offline/tests).
   */
  async loadAllConfigs() {
    const types = VehicleRegistry.listTypes();
    await Promise.all(
      types.map(async (typeId) => {
        const cfg = await VehicleAssetLoader.loadConfig(typeId);
        this.configs.set(typeId, cfg);
      })
    );
  }

  /**
   * Build deterministic spawn fleet aligned to navigable map roads without overlapping
   * buildings or blocking narrow streets.
   * @param {object} mapData
   * @param {{ x: number, y?: number, z: number, yaw?: number }} playerSpawn
   */
  async spawnForMap(mapData, playerSpawn) {
    this.clear();
    if (this.configs.size === 0) {
      await this.loadAllConfigs();
    }

    this._roadSegments = this._extractRoadSegments(mapData?.roads ?? []);
    const placed = [];

    for (let i = 0; i < DEFAULT_SPAWN_PLAN.length; i += 1) {
      const spec = DEFAULT_SPAWN_PLAN[i];
      const cfg = this.configs.get(spec.type) ?? VehicleRegistry.getDefaults(spec.type);
      const pose = this._findDeterministicRoadPose(
        spec,
        i,
        cfg,
        playerSpawn,
        placed
      );
      if (!pose) continue;

      const vehicle = new Vehicle(`${spec.type}-${i + 1}`, cfg, pose, this.assets);
      await this._attachVisualModel(vehicle, cfg, spec.color);
      this.vehicles.push(vehicle);
      this.root.add(vehicle.group);
      placed.push(vehicle);
    }

    return this.vehicles;
  }

  /**
   * Attach either optional GLB model or tailored procedural vehicle geometry.
   */
  async _attachVisualModel(vehicle, cfg, accentColor) {
    if (cfg.modelUrl) {
      const loaded = await VehicleAssetLoader.loadGLBModel(cfg);
      if (!loaded.isFallback && loaded.root) {
        vehicle.bodyPivot.add(loaded.root);
        if (loaded.wheels?.length) {
          vehicle.wheelMeshes = loaded.wheels;
        }
        if (loaded.steerPivots?.length) {
          vehicle.frontSteerPivots = loaded.steerPivots;
        }
        vehicle.isFallback = false;
        return;
      }
    }

    if (cfg.id === 'auto-rickshaw') {
      buildAutoRickshawVisual(vehicle, accentColor);
    } else if (cfg.id === 'sedan') {
      buildSedanVisual(vehicle, accentColor);
    } else {
      buildMotorcycleVisual(vehicle, accentColor);
    }
    vehicle.isFallback = false;
  }

  /** Extract drivable straight road segments from either geo polyline or axial neighborhood roads. */
  _extractRoadSegments(roads) {
    const segs = [];

    for (let i = 0; i < roads.length; i += 1) {
      const r = roads[i];
      const width = r.width ?? 7;

      if (Array.isArray(r.points) && r.points.length >= 2) {
        for (let p = 0; p < r.points.length - 1; p += 1) {
          const [x0, z0] = r.points[p];
          const [x1, z1] = r.points[p + 1];
          const dx = x1 - x0;
          const dz = z1 - z0;
          const len = Math.hypot(dx, dz);
          if (len < 4) continue;
          segs.push({
            x0,
            z0,
            x1,
            z1,
            width,
            length: len,
            midX: (x0 + x1) * 0.5,
            midZ: (z0 + z1) * 0.5,
            yaw: Math.atan2(dx, dz),
          });
        }
      } else if (r.axis === 'x' && typeof r.position === 'number') {
        const x0 = r.start ?? -90;
        const x1 = r.end ?? 90;
        const z = r.position;
        const len = Math.abs(x1 - x0);
        if (len >= 4) {
          segs.push({
            x0,
            z0: z,
            x1,
            z1: z,
            width,
            length: len,
            midX: (x0 + x1) * 0.5,
            midZ: z,
            yaw: Math.atan2(x1 - x0, 0),
          });
        }
      } else if (r.axis === 'z' && typeof r.position === 'number') {
        const z0 = r.start ?? -90;
        const z1 = r.end ?? 90;
        const x = r.position;
        const len = Math.abs(z1 - z0);
        if (len >= 4) {
          segs.push({
            x0: x,
            z0,
            x1: x,
            z1,
            width,
            length: len,
            midX: x,
            midZ: (z0 + z1) * 0.5,
            yaw: Math.atan2(0, z1 - z0),
          });
        }
      }
    }

    return segs;
  }

  _findDeterministicRoadPose(spec, index, cfg, playerSpawn, existingVehicles) {
    const px = playerSpawn?.x ?? 0;
    const pz = playerSpawn?.z ?? 0;

    // Prioritize segments wide enough for roadside parking without blocking traffic
    const candidates = this._roadSegments
      .filter((s) => s.length >= 10 && s.width >= 6.0)
      .sort((a, b) => {
        const da = Math.hypot(a.midX - px, a.midZ - pz);
        const db = Math.hypot(b.midX - px, b.midZ - pz);
        return da - db;
      });

    const pool = candidates.length > 0 ? candidates : this._roadSegments;
    if (pool.length === 0) {
      return { x: px + (index + 1) * 4.5, y: 0.04, z: pz, yaw: 0 };
    }

    const searchList = spec.nearSpawn
      ? pool.slice(0, Math.min(24, pool.length))
      : this._spreadSample(pool, index);

    const laneTValues = [0.35, 0.65, 0.5, 0.25, 0.75];

    for (let s = 0; s < searchList.length; s += 1) {
      const seg = searchList[(s + index) % searchList.length];
      const sinY = Math.sin(seg.yaw);
      const cosY = Math.cos(seg.yaw);
      // Curbside lateral offset so wide roads remain passable
      const sideOffset = Math.min(seg.width * 0.24, Math.max(0.8, seg.width * 0.5 - cfg.dimensions.width * 0.65));
      const sign = index % 2 === 0 ? 1 : -1;
      const rightX = cosY;
      const rightZ = -sinY;

      for (let tIdx = 0; tIdx < laneTValues.length; tIdx += 1) {
        const t = laneTValues[tIdx];
        const rx = seg.x0 + (seg.x1 - seg.x0) * t + rightX * sideOffset * sign;
        const rz = seg.z0 + (seg.z1 - seg.z0) * t + rightZ * sideOffset * sign;

        if (
          this._isPoseClear(rx, rz, seg.yaw, cfg, px, pz, existingVehicles)
        ) {
          return {
            x: rx,
            y: 0.03,
            z: rz,
            yaw: seg.yaw,
          };
        }
      }
    }

    return {
      x: px + 5 + index * 4,
      y: 0.03,
      z: pz + 2,
      yaw: 0,
    };
  }

  _spreadSample(pool, seedIndex) {
    const result = [];
    const stride = Math.max(1, Math.floor(pool.length / 10));
    const offset = (seedIndex * 3 + 4) % pool.length;
    for (let i = 0; i < pool.length; i += stride) {
      result.push(pool[(offset + i) % pool.length]);
    }
    return result;
  }

  _isPoseClear(x, z, yaw, cfg, spawnX, spawnZ, existingVehicles) {
    // Keep slightly clear of initial player standing point (~3m) so we don't spawn on player
    if (Math.hypot(x - spawnX, z - spawnZ) < 3.6) {
      return false;
    }

    if (this.physics) {
      const pad = Math.max(cfg.dimensions.width, cfg.dimensions.length) * 0.5 + 0.6;
      if (
        Math.abs(x) > this.physics.playableLimitX - pad ||
        Math.abs(z) > this.physics.playableLimitZ - pad
      ) {
        return false;
      }

      // Check existing vehicles spacing (>= 5.2m)
      for (let i = 0; i < existingVehicles.length; i += 1) {
        const v = existingVehicles[i];
        if (Math.hypot(v.position.x - x, v.position.z - z) < 5.2) {
          return false;
        }
      }

      // Verify spine circles do not clip any building or static prop
      const halfW = cfg.dimensions.width * 0.5 + 0.15;
      const halfL = cfg.dimensions.length * 0.5;
      const spineOff = Math.max(0.1, halfL - halfW);
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const probes = [-spineOff, 0, spineOff];

      for (let p = 0; p < probes.length; p += 1) {
        const px = x + sinY * probes[p];
        const pz = z + cosY * probes[p];
        this._probePos.x = px;
        this._probePos.y = 0;
        this._probePos.z = pz;

        CollisionSystem.resolveHorizontalCircleVsBoxes(
          this._probePos,
          halfW,
          cfg.dimensions.height,
          0.25,
          this.physics.staticColliders,
          this.physics.playableLimitX,
          this.physics.playableLimitZ
        );
        if (Math.hypot(this._probePos.x - px, this._probePos.z - pz) > 0.02) {
          return false;
        }

        const polys = this.physics._querySpatialPolygons(
          px - halfW,
          pz - halfW,
          px + halfW,
          pz + halfW,
          false
        );
        CollisionSystem.resolveHorizontalCircleVsPolygons(
          this._probePos,
          halfW,
          cfg.dimensions.height,
          0.25,
          polys
        );
        if (Math.hypot(this._probePos.x - px, this._probePos.z - pz) > 0.02) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Recover an active vehicle safely onto the nearest clear road segment (bound to `R`).
   * @param {Vehicle} vehicle
   */
  recoverVehicle(vehicle) {
    if (!vehicle) return;
    const candidates = [...this._roadSegments].sort((a, b) => {
      const da = Math.hypot(a.midX - vehicle.position.x, a.midZ - vehicle.position.z);
      const db = Math.hypot(b.midX - vehicle.position.x, b.midZ - vehicle.position.z);
      return da - db;
    });

    const others = this.vehicles.filter((v) => v !== vehicle);
    for (let i = 0; i < Math.min(12, candidates.length); i += 1) {
      const seg = candidates[i];
      if (
        this._isPoseClear(
          seg.midX,
          seg.midZ,
          seg.yaw,
          vehicle.config,
          -99999,
          -99999,
          others
        )
      ) {
        vehicle.reset({ x: seg.midX, y: 0.03, z: seg.midZ, yaw: seg.yaw });
        return;
      }
    }

    vehicle.reset(vehicle.spawn);
  }

  /**
   * Step vehicle physics for driven vehicle and glide-damp parked vehicles + update visuals.
   * @param {number} dt
   * @param {Vehicle | null} activeVehicle
   * @param {{ throttle: number, brake: number, steer: number, handbrake: boolean } | null} driverInput
   */
  update(dt, activeVehicle, driverInput) {
    const emptyInput = { throttle: 0, brake: 0, steer: 0, handbrake: true };

    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      if (v === activeVehicle && driverInput) {
        this.vehiclePhysics.step(v, driverInput, dt, this.vehicles);
      } else if (Math.abs(v.forwardSpeed) > 0.02 || Math.abs(v.lateralSpeed) > 0.02) {
        this.vehiclePhysics.step(v, emptyInput, dt, this.vehicles);
      }
      v.updateVisuals(dt);
    }
  }

  /**
   * Push an on-foot character cleanly out of any unoccupied/parked vehicle OBB.
   * @param {import('../player/Player.js').Player} player
   */
  resolvePlayerCollisions(player) {
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      if (v.driver === player) continue;
      if (player.position.y > v.dimensions.height - 0.1) continue;
      CollisionSystem.resolveHorizontalCircleVsOBB(
        player.position,
        player.radius,
        v.position.x,
        v.position.z,
        v.yaw,
        v.dimensions.width * 0.5,
        v.dimensions.length * 0.5
      );
    }
  }

  /** Dispose all vehicle instances and clear scene container. */
  clear() {
    for (let i = 0; i < this.vehicles.length; i += 1) {
      this.vehicles[i].dispose();
    }
    this.vehicles = [];
    this.root.clear();
    this._roadSegments = [];
  }

  dispose() {
    this.clear();
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
