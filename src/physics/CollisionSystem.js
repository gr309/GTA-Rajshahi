/**
 * Pure analytic collision helpers:
 * - Circle/cylinder vs AABB push-out
 * - Circle/cylinder vs arbitrary 2D extruded polygon (with holes) push-out
 * - Slab-method 3D ray vs AABB and 3D ray vs extruded polygon prism
 * - World boundary clamping
 */
export class CollisionSystem {
  /**
   * Resolve horizontal circle penetration against an array of AABB colliders.
   * Optionally enforces rectangular world boundary clamping between iterations.
   * Mutates `pos` in place.
   * @param {{ x: number, y: number, z: number }} pos
   * @param {number} radius
   * @param {number} height
   * @param {number} stepHeight
   * @param {Array<{ minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} boxes
   * @param {number | null} [limitX]
   * @param {number | null} [limitZ]
   */
  static resolveHorizontalCircleVsBoxes(
    pos,
    radius,
    height,
    stepHeight,
    boxes,
    limitX = null,
    limitZ = limitX
  ) {
    const rSq = radius * radius;

    for (let iter = 0; iter < 3; iter += 1) {
      for (let i = 0; i < boxes.length; i += 1) {
        const b = boxes[i];

        if (pos.y + height <= b.minY || pos.y >= b.maxY) continue;
        if (b.maxY - pos.y <= stepHeight) continue;

        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= rSq) continue;

        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const toMinX = Math.abs(pos.x - b.minX);
          const toMaxX = Math.abs(b.maxX - pos.x);
          const toMinZ = Math.abs(pos.z - b.minZ);
          const toMaxZ = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);

          if (minPen === toMinX) pos.x = b.minX - radius;
          else if (minPen === toMaxX) pos.x = b.maxX + radius;
          else if (minPen === toMinZ) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }

      if (limitX !== null && limitZ !== null) {
        CollisionSystem.clampToBounds(pos, limitX, limitZ);
      }
    }
  }

  /**
   * 2D ray-casting point-in-ring test in XZ plane.
   * @param {number} px
   * @param {number} pz
   * @param {Array<[number, number]>} ring
   * @returns {boolean}
   */
  static pointInRing(px, pz, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const zi = ring[i][1];
      const xj = ring[j][0];
      const zj = ring[j][1];
      const intersect =
        zi > pz !== zj > pz &&
        px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Check if (px, pz) is inside a polygon (inside outer ring and outside any holes).
   * @param {number} px
   * @param {number} pz
   * @param {{ outer: Array<[number, number]>, holes?: Array<Array<[number, number]>> }} poly
   */
  static pointInPolygon(px, pz, poly) {
    if (!CollisionSystem.pointInRing(px, pz, poly.outer)) return false;
    if (poly.holes) {
      for (let h = 0; h < poly.holes.length; h += 1) {
        if (CollisionSystem.pointInRing(px, pz, poly.holes[h])) return false;
      }
    }
    return true;
  }

  /**
   * Resolve horizontal circle penetration against arbitrary 2D extruded polygons
   * (including concave shapes and interior holes). Mutates `pos` in place.
   * @param {{ x: number, y: number, z: number }} pos
   * @param {number} radius
   * @param {number} height
   * @param {number} stepHeight
   * @param {Array<{ outer: Array<[number, number]>, holes?: Array<Array<[number, number]>>, minY: number, maxY: number, bounds: { minX: number, minZ: number, maxX: number, maxZ: number } }>} polygons
   * @param {number | null} [limitX]
   * @param {number | null} [limitZ]
   */
  static resolveHorizontalCircleVsPolygons(
    pos,
    radius,
    height,
    stepHeight,
    polygons,
    limitX = null,
    limitZ = limitX
  ) {
    const rSq = radius * radius;

    for (let iter = 0; iter < 3; iter += 1) {
      for (let pIdx = 0; pIdx < polygons.length; pIdx += 1) {
        const poly = polygons[pIdx];

        if (pos.y + height <= poly.minY || pos.y >= poly.maxY) continue;
        if (poly.maxY - pos.y <= stepHeight) continue;

        const b = poly.bounds;
        if (
          pos.x + radius < b.minX ||
          pos.x - radius > b.maxX ||
          pos.z + radius < b.minZ ||
          pos.z - radius > b.maxZ
        ) {
          continue;
        }

        const rings = poly.holes && poly.holes.length > 0
          ? [poly.outer, ...poly.holes]
          : [poly.outer];

        let nearestEdgeDistSq = Infinity;
        let nearestCx = pos.x;
        let nearestCz = pos.z;

        for (let rIdx = 0; rIdx < rings.length; rIdx += 1) {
          const ring = rings[rIdx];
          for (let i = 0; i < ring.length; i += 1) {
            const ax = ring[i][0];
            const az = ring[i][1];
            const next = ring[(i + 1) % ring.length];
            const bx = next[0];
            const bz = next[1];

            const ex = bx - ax;
            const ez = bz - az;
            const lenSq = ex * ex + ez * ez;
            const t = lenSq > 1e-10
              ? Math.max(0, Math.min(1, ((pos.x - ax) * ex + (pos.z - az) * ez) / lenSq))
              : 0;
            const cx = ax + t * ex;
            const cz = az + t * ez;

            const dx = pos.x - cx;
            const dz = pos.z - cz;
            const dSq = dx * dx + dz * dz;

            if (dSq < nearestEdgeDistSq) {
              nearestEdgeDistSq = dSq;
              nearestCx = cx;
              nearestCz = cz;
            }

            if (dSq < rSq && dSq > 1e-10) {
              const dist = Math.sqrt(dSq);
              const push = radius - dist;
              pos.x += (dx / dist) * push;
              pos.z += (dz / dist) * push;
            }
          }
        }

        // If circle center ended up inside solid polygon interior, eject via nearest edge
        if (CollisionSystem.pointInPolygon(pos.x, pos.z, poly)) {
          const dx = nearestCx - pos.x;
          const dz = nearestCz - pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1e-8) {
            pos.x = nearestCx + (dx / dist) * radius;
            pos.z = nearestCz + (dz / dist) * radius;
          } else {
            pos.x = b.minX - radius;
          }
        }
      }

      if (limitX !== null && limitZ !== null) {
        CollisionSystem.clampToBounds(pos, limitX, limitZ);
      }
    }
  }

  /**
   * Resolve horizontal circle penetration against an oriented 2D bounding box (OBB)
   * centered at `(obbX, obbZ)` rotated by `obbYaw` with `halfW` (local X) and `halfL` (local Z).
   * Used for on-foot player vs parked/stopped rotated vehicles.
   * @param {{ x: number, y: number, z: number }} pos
   * @param {number} radius
   * @param {number} obbX
   * @param {number} obbZ
   * @param {number} obbYaw
   * @param {number} halfW
   * @param {number} halfL
   */
  static resolveHorizontalCircleVsOBB(pos, radius, obbX, obbZ, obbYaw, halfW, halfL) {
    const sinY = Math.sin(obbYaw);
    const cosY = Math.cos(obbYaw);
    const dx = pos.x - obbX;
    const dz = pos.z - obbZ;

    // Transform circle center into OBB local space (right = (cosY, -sinY), forward = (sinY, cosY))
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;

    const clampedX = Math.max(-halfW, Math.min(localX, halfW));
    const clampedZ = Math.max(-halfL, Math.min(localZ, halfL));
    const diffX = localX - clampedX;
    const diffZ = localZ - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq >= radius * radius) return false;

    let pushLocalX = 0;
    let pushLocalZ = 0;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pushLocalX = (diffX / dist) * push;
      pushLocalZ = (diffZ / dist) * push;
    } else {
      const toW = halfW - Math.abs(localX);
      const toL = halfL - Math.abs(localZ);
      if (toW < toL) {
        pushLocalX = (localX >= 0 ? 1 : -1) * (toW + radius);
      } else {
        pushLocalZ = (localZ >= 0 ? 1 : -1) * (toL + radius);
      }
    }

    // Rotate push back to world space
    pos.x += pushLocalX * cosY + pushLocalZ * sinY;
    pos.z += -pushLocalX * sinY + pushLocalZ * cosY;
    return true;
  }

  /**
   * Check whether point (px, pz) overlaps an oriented bounding box (with optional padding).
   */
  static pointInOBB(px, pz, obbX, obbZ, obbYaw, halfW, halfL, pad = 0) {
    const sinY = Math.sin(obbYaw);
    const cosY = Math.cos(obbYaw);
    const dx = px - obbX;
    const dz = pz - obbZ;
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    return Math.abs(localX) <= halfW + pad && Math.abs(localZ) <= halfL + pad;
  }

  /**
   * Clamp X/Z coordinates inside playable rectangular world bounds.
   * @param {{ x: number, z: number }} pos
   * @param {number} limitX
   * @param {number} [limitZ]
   */
  static clampToBounds(pos, limitX, limitZ = limitX) {
    if (pos.x < -limitX) pos.x = -limitX;
    else if (pos.x > limitX) pos.x = limitX;

    if (pos.z < -limitZ) pos.z = -limitZ;
    else if (pos.z > limitZ) pos.z = limitZ;
  }

  /**
   * Compute highest walkable surface elevation beneath circle (x, z).
   * @param {number} x
   * @param {number} z
   * @param {number} radius
   * @param {number} maxReachableY
   * @param {Array<{ minX: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} boxes
   * @returns {number}
   */
  static getGroundHeightAt(x, z, radius, maxReachableY, boxes) {
    let highest = 0;
    const pad = radius * 0.65;

    for (let i = 0; i < boxes.length; i += 1) {
      const b = boxes[i];
      if (b.maxY <= highest || b.maxY > maxReachableY) continue;
      if (
        x + pad >= b.minX &&
        x - pad <= b.maxX &&
        z + pad >= b.minZ &&
        z - pad <= b.maxZ
      ) {
        highest = b.maxY;
      }
    }
    return highest;
  }

  /**
   * Slab-method raycast against AABB boxes.
   * @param {{ x: number, y: number, z: number }} origin
   * @param {{ x: number, y: number, z: number }} dir Normalized direction
   * @param {number} maxDistance
   * @param {Array<{ minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number }>} boxes
   * @returns {number | null}
   */
  static raycastBoxes(origin, dir, maxDistance, boxes) {
    let closest = maxDistance;
    let hit = false;

    const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : Infinity;
    const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : Infinity;
    const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : Infinity;

    for (let i = 0; i < boxes.length; i += 1) {
      const b = boxes[i];

      let t1 = (b.minX - origin.x) * invX;
      let t2 = (b.maxX - origin.x) * invX;
      let tmin = Math.min(t1, t2);
      let tmax = Math.max(t1, t2);

      t1 = (b.minY - origin.y) * invY;
      t2 = (b.maxY - origin.y) * invY;
      tmin = Math.max(tmin, Math.min(t1, t2));
      tmax = Math.min(tmax, Math.max(t1, t2));

      t1 = (b.minZ - origin.z) * invZ;
      t2 = (b.maxZ - origin.z) * invZ;
      tmin = Math.max(tmin, Math.min(t1, t2));
      tmax = Math.min(tmax, Math.max(t1, t2));

      if (tmax >= Math.max(0, tmin) && tmin < closest) {
        closest = Math.max(0, tmin);
        hit = true;
      }
    }

    return hit ? closest : null;
  }

  /**
   * Raycast against extruded 2D polygons (walls + roof cap) for accurate
   * third-person camera anti-clipping around irregular real-world buildings.
   * @param {{ x: number, y: number, z: number }} origin
   * @param {{ x: number, y: number, z: number }} dir
   * @param {number} maxDistance
   * @param {Array<{ outer: Array<[number, number]>, holes?: Array<Array<[number, number]>>, minY: number, maxY: number, bounds: { minX: number, minZ: number, maxX: number, maxZ: number } }>} polygons
   * @returns {number | null}
   */
  static raycastPolygons(origin, dir, maxDistance, polygons) {
    let closest = maxDistance;
    let hit = false;

    const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : Infinity;
    const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : Infinity;

    for (let pIdx = 0; pIdx < polygons.length; pIdx += 1) {
      const poly = polygons[pIdx];
      const b = poly.bounds;

      // Fast 2D AABB reject
      let t1 = (b.minX - origin.x) * invX;
      let t2 = (b.maxX - origin.x) * invX;
      let tmin = Math.min(t1, t2);
      let tmax = Math.max(t1, t2);

      t1 = (b.minZ - origin.z) * invZ;
      t2 = (b.maxZ - origin.z) * invZ;
      tmin = Math.max(tmin, Math.min(t1, t2));
      tmax = Math.min(tmax, Math.max(t1, t2));

      if (tmax < Math.max(0, tmin) || tmin >= closest) continue;

      // Check vertical wall segments
      const rings = poly.holes && poly.holes.length > 0
        ? [poly.outer, ...poly.holes]
        : [poly.outer];

      for (let rIdx = 0; rIdx < rings.length; rIdx += 1) {
        const ring = rings[rIdx];
        for (let i = 0; i < ring.length; i += 1) {
          const ax = ring[i][0];
          const az = ring[i][1];
          const next = ring[(i + 1) % ring.length];
          const sx = next[0] - ax;
          const sz = next[1] - az;

          const denom = dir.x * sz - dir.z * sx;
          if (Math.abs(denom) < 1e-8) continue;

          const qpx = ax - origin.x;
          const qpz = az - origin.z;
          const t = (qpx * sz - qpz * sx) / denom;
          if (t < 0 || t >= closest) continue;

          const u = (qpx * dir.z - qpz * dir.x) / denom;
          if (u < 0 || u > 1) continue;

          const hitY = origin.y + t * dir.y;
          if (hitY >= poly.minY && hitY <= poly.maxY) {
            closest = t;
            hit = true;
          }
        }
      }

      // Check roof cap hit
      if (Math.abs(dir.y) > 1e-8) {
        const tRoof = (poly.maxY - origin.y) / dir.y;
        if (tRoof >= 0 && tRoof < closest) {
          const hx = origin.x + tRoof * dir.x;
          const hz = origin.z + tRoof * dir.z;
          if (CollisionSystem.pointInPolygon(hx, hz, poly)) {
            closest = tRoof;
            hit = true;
          }
        }
      }
    }

    return hit ? closest : null;
  }
}
