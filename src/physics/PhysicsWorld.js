import { GAME_CONFIG } from '../config/game.config.js';
import { CollisionSystem } from './CollisionSystem.js';

const GRID_CELL_SIZE = 16;

/**
 * Lightweight deterministic physics and collider world for V0.3.
 * Supports both static AABBs and spatial-hashed arbitrary 2D extruded polygons
 * (with holes) for irregular real-world OSM buildings.
 */
export class PhysicsWorld {
  constructor() {
    /** @type {Array<{ id: string, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} */
    this.staticColliders = [];
    /** @type {Array<{ id: string, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} */
    this.cameraColliders = [];
    /** @type {Array<{ minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} */
    this.supportColliders = [];

    /** @type {Array<any>} */
    this.polygonColliders = [];
    /** @type {Map<string, Array<any>>} */
    this._spatialGrid = new Map();
    this._queryStamp = 0;
    this._queryScratch = [];
    /** @type {string | null} */
    this.activeOwnerId = null;

    this.playableLimitX =
      GAME_CONFIG.world.halfSize - GAME_CONFIG.world.playableMargin;
    this.playableLimitZ = this.playableLimitX;
  }

  /**
   * Update playable world bounds dynamically when switching maps (e.g. 200m vs 500m).
   * @param {number} width
   * @param {number} depth
   */
  setPlayableBounds(width, depth) {
    const margin = GAME_CONFIG.world.playableMargin;
    this.playableLimitX = Math.max(10, width * 0.5 - margin);
    this.playableLimitZ = Math.max(10, depth * 0.5 - margin);
  }

  /**
   * Register a solid static AABB (buildings, monuments, benches, tree trunks, poles).
   */
  addStaticBox(id, minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
    const ownerId = opts.ownerId ?? this.activeOwnerId;
    const box = { id, minX, minY, minZ, maxX, maxY, maxZ, ownerId };
    this.staticColliders.push(box);
    this.supportColliders.push(box);
    if (opts.blocksCamera !== false) {
      this.cameraColliders.push(box);
    }
  }

  /**
   * Register an irregular extruded polygon collider (such as an OSM building or pond)
   * into the spatial hash grid for fast collision and camera raycasting.
   * @param {string} id
   * @param {Array<[number, number]>} outer
   * @param {Array<Array<[number, number]>>} holes
   * @param {number} minY
   * @param {number} maxY
   * @param {{ minX: number, minZ: number, maxX: number, maxZ: number }} bounds
   * @param {{ blocksCamera?: boolean }} [opts]
   */
  addStaticPolygon(id, outer, holes, minY, maxY, bounds, opts = {}) {
    const poly = {
      id,
      outer,
      holes,
      minY,
      maxY,
      bounds,
      blocksCamera: opts.blocksCamera !== false,
      ownerId: opts.ownerId ?? this.activeOwnerId,
      _stamp: 0,
    };
    this.polygonColliders.push(poly);

    const cx0 = Math.floor(bounds.minX / GRID_CELL_SIZE);
    const cx1 = Math.floor(bounds.maxX / GRID_CELL_SIZE);
    const cz0 = Math.floor(bounds.minZ / GRID_CELL_SIZE);
    const cz1 = Math.floor(bounds.maxZ / GRID_CELL_SIZE);

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const key = `${cx},${cz}`;
        let list = this._spatialGrid.get(key);
        if (!list) {
          list = [];
          this._spatialGrid.set(key, list);
        }
        list.push(poly);
      }
    }
  }

  /**
   * Query unique polygon colliders intersecting the AABB [minX..maxX, minZ..maxZ].
   * Reuses internal scratch array to avoid per-frame allocations.
   */
  _querySpatialPolygons(minX, minZ, maxX, maxZ, cameraOnly = false) {
    this._queryStamp += 1;
    const stamp = this._queryStamp;
    this._queryScratch.length = 0;

    if (this.polygonColliders.length === 0) return this._queryScratch;

    const cx0 = Math.floor(minX / GRID_CELL_SIZE);
    const cx1 = Math.floor(maxX / GRID_CELL_SIZE);
    const cz0 = Math.floor(minZ / GRID_CELL_SIZE);
    const cz1 = Math.floor(maxZ / GRID_CELL_SIZE);

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const list = this._spatialGrid.get(`${cx},${cz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i += 1) {
          const poly = list[i];
          if (poly._stamp === stamp) continue;
          poly._stamp = stamp;
          if (cameraOnly && !poly.blocksCamera) continue;
          this._queryScratch.push(poly);
        }
      }
    }

    return this._queryScratch;
  }

  /**
   * Register a walkable elevated surface (such as concrete footpaths or park paths).
   */
  addSupportBox(minX, minY, minZ, maxX, maxY, maxZ) {
    this.supportColliders.push({ minX, minY, minZ, maxX, maxY, maxZ });
  }

  /**
   * Query walkable ground/support elevation at (x, z).
   */
  getGroundHeightAt(x, z, radius = 0.2, maxY = 1.0) {
    return CollisionSystem.getGroundHeightAt(
      x,
      z,
      radius,
      maxY,
      this.supportColliders
    );
  }

  /**
   * Step character position with sub-stepped gravity, horizontal AABB & polygon collision,
   * support surface detection, and world boundary clamping.
   */
  stepCharacter(player, dt) {
    const subSteps = dt > 0.02 ? 2 : 1;
    const stepDt = dt / subSteps;

    for (let s = 0; s < subSteps; s += 1) {
      this._stepSingle(player, stepDt);
    }
  }

  _stepSingle(player, dt) {
    const { gravity, maxFallSpeed, stepHeight } = GAME_CONFIG.physics;
    const prevY = player.position.y;

    player.velocity.y = Math.max(maxFallSpeed, player.velocity.y + gravity * dt);

    player.position.x += player.velocity.x * dt;
    player.position.z += player.velocity.z * dt;

    CollisionSystem.resolveHorizontalCircleVsBoxes(
      player.position,
      player.radius,
      player.height,
      stepHeight,
      this.staticColliders,
      this.playableLimitX,
      this.playableLimitZ
    );

    if (this.polygonColliders.length > 0) {
      const pad = player.radius + 0.5;
      const nearbyPolys = this._querySpatialPolygons(
        player.position.x - pad,
        player.position.z - pad,
        player.position.x + pad,
        player.position.z + pad,
        false
      );
      if (nearbyPolys.length > 0) {
        CollisionSystem.resolveHorizontalCircleVsPolygons(
          player.position,
          player.radius,
          player.height,
          stepHeight,
          nearbyPolys,
          this.playableLimitX,
          this.playableLimitZ
        );
      }
    }

    player.position.y += player.velocity.y * dt;

    const maxReachable = Math.max(prevY, player.position.y) + stepHeight;
    const groundY = CollisionSystem.getGroundHeightAt(
      player.position.x,
      player.position.z,
      player.radius,
      maxReachable,
      this.supportColliders
    );

    if (player.position.y <= groundY) {
      player.position.y = groundY;
      if (player.velocity.y < 0) player.velocity.y = 0;
      player.grounded = true;
    } else if (
      player.grounded &&
      player.velocity.y <= 0 &&
      player.position.y - groundY <= 0.04
    ) {
      player.position.y = groundY;
      player.velocity.y = 0;
    } else {
      player.grounded = false;
    }
  }

  /**
   * Cast ray against camera-blocking static AABBs and spatial-indexed polygon buildings.
   */
  raycastStatic(origin, dir, maxDistance) {
    let closest = CollisionSystem.raycastBoxes(
      origin,
      dir,
      maxDistance,
      this.cameraColliders
    );

    if (this.polygonColliders.length > 0) {
      const endX = origin.x + dir.x * maxDistance;
      const endZ = origin.z + dir.z * maxDistance;
      const minX = Math.min(origin.x, endX) - 0.5;
      const maxX = Math.max(origin.x, endX) + 0.5;
      const minZ = Math.min(origin.z, endZ) - 0.5;
      const maxZ = Math.max(origin.z, endZ) + 0.5;

      const nearbyPolys = this._querySpatialPolygons(minX, minZ, maxX, maxZ, true);
      if (nearbyPolys.length > 0) {
        const polyHit = CollisionSystem.raycastPolygons(
          origin,
          dir,
          closest ?? maxDistance,
          nearbyPolys
        );
        if (polyHit !== null && (closest === null || polyHit < closest)) {
          closest = polyHit;
        }
      }
    }

    return closest;
  }

  /** Remove all static box & polygon colliders registered for a specific chunk ownerId. */
  removeCollidersByOwner(ownerId) {
    if (!ownerId) return;
    this.staticColliders = this.staticColliders.filter((b) => b.ownerId !== ownerId);
    this.cameraColliders = this.cameraColliders.filter((b) => b.ownerId !== ownerId);
    this.supportColliders = this.supportColliders.filter((b) => b.ownerId !== ownerId);
    this.polygonColliders = this.polygonColliders.filter((p) => p.ownerId !== ownerId);
    for (const [key, list] of this._spatialGrid.entries()) {
      const kept = list.filter((p) => p.ownerId !== ownerId);
      if (kept.length === 0) this._spatialGrid.delete(key);
      else if (kept.length !== list.length) this._spatialGrid.set(key, kept);
    }
  }

  clear() {
    this.staticColliders.length = 0;
    this.cameraColliders.length = 0;
    this.supportColliders.length = 0;
    this.polygonColliders.length = 0;
    this._spatialGrid.clear();
    this._queryScratch.length = 0;
  }
}
