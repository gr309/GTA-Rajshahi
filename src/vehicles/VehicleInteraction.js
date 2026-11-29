import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem.js';

export const VEHICLE_ENTER_RANGE = 3.4;
export const VEHICLE_EXIT_MAX_SPEED_KMH = 12.0;

/**
 * Handles proximity vehicle detection, enter eligibility, speed-safe exit checks,
 * and collision-validated safe dismount positioning.
 */
export class VehicleInteraction {
  constructor() {
    this._scratchPos = new THREE.Vector3();
    this._probe = { x: 0, y: 0, z: 0 };
  }

  /**
   * Find the closest unoccupied vehicle within interaction range.
   * @param {import('../player/Player.js').Player} player
   * @param {Array<import('./Vehicle.js').Vehicle>} vehicles
   * @param {number} [maxRange=VEHICLE_ENTER_RANGE]
   * @returns {{ vehicle: import('./Vehicle.js').Vehicle, distance: number } | null}
   */
  findNearestInteractable(player, vehicles, maxRange = VEHICLE_ENTER_RANGE) {
    let bestVehicle = null;
    let bestDistSq = maxRange * maxRange;

    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      if (v.driver) continue;
      const dx = v.position.x - player.position.x;
      const dz = v.position.z - player.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        bestVehicle = v;
      }
    }

    if (!bestVehicle) return null;
    return { vehicle: bestVehicle, distance: Math.sqrt(bestDistSq) };
  }

  /**
   * Check whether a candidate exit position is clear of buildings, props,
   * world bounds, and other vehicles.
   */
  isExitPositionSafe(x, z, vehicle, physicsWorld, allVehicles, playerRadius = 0.38, playerHeight = 1.8) {
    if (!physicsWorld) return true;

    const margin = playerRadius + 0.25;
    if (
      Math.abs(x) > physicsWorld.playableLimitX - margin ||
      Math.abs(z) > physicsWorld.playableLimitZ - margin
    ) {
      return false;
    }

    // Reject positions overlapping any vehicle OBB (including the exited one)
    for (let i = 0; i < allVehicles.length; i += 1) {
      const other = allVehicles[i];
      const hw = other.dimensions.width * 0.5;
      const hl = other.dimensions.length * 0.5;
      if (
        CollisionSystem.pointInOBB(
          x,
          z,
          other.position.x,
          other.position.z,
          other.yaw,
          hw,
          hl,
          playerRadius + 0.12
        )
      ) {
        return false;
      }
    }

    // Check against static boxes (step height 0.25m, probe height playerHeight)
    const testR = playerRadius + 0.14;
    for (let i = 0; i < physicsWorld.staticColliders.length; i += 1) {
      const box = physicsWorld.staticColliders[i];
      if (box.maxY <= 0.25 || box.minY >= playerHeight) continue;
      const cx = Math.max(box.minX, Math.min(x, box.maxX));
      const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < testR * testR) {
        return false;
      }
    }

    // Check against spatial-hashed OSM building polygons
    const polys = physicsWorld._querySpatialPolygons(
      x - testR,
      z - testR,
      x + testR,
      z + testR,
      false
    );
    this._probe.x = x;
    this._probe.y = 0;
    this._probe.z = z;
    for (let i = 0; i < polys.length; i += 1) {
      const poly = polys[i];
      if (poly.maxY <= 0.25) continue;
      if (
        x + testR < poly.bounds.minX ||
        x - testR > poly.bounds.maxX ||
        z + testR < poly.bounds.minZ ||
        z - testR > poly.bounds.maxZ
      ) {
        continue;
      }
      const beforeX = this._probe.x;
      const beforeZ = this._probe.z;
      CollisionSystem.resolveHorizontalCircleVsPolygons(
        this._probe,
        testR,
        playerHeight,
        0.22,
        [poly]
      );
      if (Math.abs(this._probe.x - beforeX) > 1e-4 || Math.abs(this._probe.z - beforeZ) > 1e-4) {
        return false;
      }
    }

    // Ensure midpoint from vehicle center isn't behind a wall
    const midX = (vehicle.position.x + x) * 0.5;
    const midZ = (vehicle.position.z + z) * 0.5;
    for (let i = 0; i < polys.length; i += 1) {
      const poly = polys[i];
      if (poly.maxY <= 0.25) continue;
      this._probe.x = midX;
      this._probe.z = midZ;
      CollisionSystem.resolveHorizontalCircleVsPolygons(
        this._probe,
        0.2,
        playerHeight,
        0.22,
        [poly]
      );
      if (Math.abs(this._probe.x - midX) > 0.05 || Math.abs(this._probe.z - midZ) > 0.05) {
        return false;
      }
    }

    return true;
  }

  /**
   * Compute a safe exit pose around the vehicle (left -> right -> rear -> radial fallback).
   * Returns `{ ok: boolean, pose?: { x, y, z, yaw }, reason?: string }`.
   */
  findSafeExitPose(vehicle, physicsWorld, allVehicles, playerRadius = 0.38, playerHeight = 1.8) {
    if (Math.abs(vehicle.speedKmh) > VEHICLE_EXIT_MAX_SPEED_KMH) {
      return {
        ok: false,
        reason: `Slow below ${VEHICLE_EXIT_MAX_SPEED_KMH} km/h to exit`,
      };
    }

    const candidates = vehicle.getWorldExitCandidates();

    // Add radial fallback ring in case close sides are blocked against curb/buildings
    const radii = [1.8, 2.5, 3.2];
    for (let r = 0; r < radii.length; r += 1) {
      const dist = radii[r];
      for (let a = 0; a < 8; a += 1) {
        const ang = vehicle.yaw + (a * Math.PI) / 4;
        candidates.push({
          x: vehicle.position.x + Math.sin(ang) * dist,
          y: 0,
          z: vehicle.position.z + Math.cos(ang) * dist,
        });
      }
    }

    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i];
      if (
        this.isExitPositionSafe(
          c.x,
          c.z,
          vehicle,
          physicsWorld,
          allVehicles,
          playerRadius,
          playerHeight
        )
      ) {
        const gy = physicsWorld
          ? physicsWorld.getGroundHeightAt(c.x, c.z, playerRadius, 1.0)
          : 0;
        return {
          ok: true,
          pose: {
            x: c.x,
            y: Math.max(0.02, gy),
            z: c.z,
            yaw: vehicle.yaw,
          },
        };
      }
    }

    return {
      ok: false,
      reason: 'Exit blocked — move vehicle to clear space',
    };
  }
}
