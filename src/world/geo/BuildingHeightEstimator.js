const FLOOR_HEIGHT = 3.2;

/**
 * Deterministic building height estimator and detail-tier (L1/L2/L3) classifier
 * for geographic footprints lacking OSM height or building:levels tags.
 * All estimated heights are explicitly flagged as `heightMeasured: false`.
 */
export class BuildingHeightEstimator {
  /**
   * Compute minimum distance from point (px, pz) to any major road segment (priority >= 3).
   * @param {number} px
   * @param {number} pz
   * @param {Array<object>} majorRoads
   * @returns {number}
   */
  static distanceToMajorRoad(px, pz, majorRoads) {
    let best = Infinity;
    for (let i = 0; i < majorRoads.length; i += 1) {
      const r = majorRoads[i];
      const pts = r.points;
      if (!pts || pts.length < 2) continue;
      for (let k = 0; k < pts.length - 1; k += 1) {
        const ax = pts[k][0];
        const az = pts[k][1];
        const bx = pts[k + 1][0];
        const bz = pts[k + 1][1];
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
        const dist = Math.hypot(px - (ax + t * dx), pz - (az + t * dz)) - (r.width ?? 6) * 0.5;
        if (dist < best) best = dist;
      }
    }
    return Math.max(0, best);
  }

  /**
   * Enrich buildings with smoothed deterministic heights (when unmeasured) and
   * L1 / L2 / L3 detail classifications.
   *
   * @param {Array<object>} buildings
   * @param {Array<object>} roads
   * @param {{ heightOverrides?: Record<string, number>, landmarks?: Array<object> }} [overrides]
   */
  static enrichBuildings(buildings, roads, overrides = {}) {
    const majorRoads = (roads ?? []).filter((r) => !r.isFootway && (r.priority ?? 1) >= 3);
    const heightOverrides = overrides.heightOverrides ?? {};
    const landmarkIds = new Set((overrides.landmarks ?? []).map((l) => l.id));

    // Pass 1: base height estimate + road proximity + detail tier
    const enriched = buildings.map((b) => {
      const cx = b.centroid?.x ?? (b.bounds.minX + b.bounds.maxX) * 0.5;
      const cz = b.centroid?.z ?? (b.bounds.minZ + b.bounds.maxZ) * 0.5;
      const roadDist = BuildingHeightEstimator.distanceToMajorRoad(cx, cz, majorRoads);
      const centerDist = Math.hypot(cx, cz);
      const area = b.area ?? 100;
      const hash = Math.abs(Number(b.osmId) || 1);

      let floors = b.floors ?? 2;
      let height = b.height ?? 6.4;
      let heightMeasured = Boolean(b.heightMeasured);
      let heightSource = b.heightSource ?? 'estimated';

      if (typeof heightOverrides[b.id] === 'number' && heightOverrides[b.id] >= 2.5) {
        height = heightOverrides[b.id];
        floors = Math.max(1, Math.round(height / FLOOR_HEIGHT));
        heightMeasured = false;
        heightSource = 'manual-override';
      } else if (!heightMeasured && heightSource !== 'osm-levels') {
        const isPublic = b.type === 'school' || b.type === 'mosque' || b.type === 'hospital' || Boolean(b.name);
        if (isPublic) {
          floors = 3 + (hash % 2);
        } else if (roadDist < 20 && centerDist < 180) {
          // Commercial roadside buildings around Shaheb Bazar (3-5 stories)
          floors = area > 300 ? 4 + (hash % 2) : 3 + (hash % 2);
        } else if (area > 450) {
          floors = 3 + (hash % 2);
        } else if (area < 55) {
          floors = 1 + (hash % 2);
        } else {
          floors = 2 + (hash % 2);
        }
        height = Number((floors * FLOOR_HEIGHT).toFixed(2));
        heightSource = 'estimated';
      }

      const isLandmark = landmarkIds.has(b.id);
      let detailTier = 'L1';
      if (isLandmark) {
        detailTier = 'L3';
      } else if (
        (roadDist < 22 && area >= 28 && centerDist < 210) ||
        (centerDist < 120 && area >= 40)
      ) {
        detailTier = 'L2';
      }

      return {
        ...b,
        centroid: { x: cx, z: cz },
        roadDist: Number(roadDist.toFixed(1)),
        centerDist: Number(centerDist.toFixed(1)),
        floors,
        height,
        heightMeasured,
        heightSource,
        detailTier,
        isCommercialFront: roadDist < 18 && area >= 30,
      };
    });

    // Pass 2: gentle neighborhood floor smoothing so adjacent estimated buildings avoid abrupt spikes
    for (let i = 0; i < enriched.length; i += 1) {
      const b = enriched[i];
      if (b.heightMeasured || b.heightSource !== 'estimated') continue;

      let sumFloors = b.floors * 2;
      let weight = 2;
      for (let j = 0; j < enriched.length; j += 1) {
        if (i === j) continue;
        const other = enriched[j];
        const dx = b.centroid.x - other.centroid.x;
        const dz = b.centroid.z - other.centroid.z;
        if (dx * dx + dz * dz < 28 * 28) {
          sumFloors += other.floors;
          weight += 1;
        }
      }
      const smoothedFloors = Math.max(1, Math.min(6, Math.round(sumFloors / weight)));
      b.floors = smoothedFloors;
      b.height = Number((smoothedFloors * FLOOR_HEIGHT).toFixed(2));
    }

    return enriched;
  }
}
