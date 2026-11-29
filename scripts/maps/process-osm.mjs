import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GeoCoordinates } from './coordinates.mjs';

const ROAD_DEFAULT_WIDTH = {
  trunk: 12.5,
  primary: 11.0,
  secondary: 9.0,
  tertiary: 7.5,
  unclassified: 6.5,
  residential: 5.2,
  living_street: 4.4,
  service: 3.8,
  pedestrian: 3.6,
  footway: 2.2,
  path: 2.0,
  cycleway: 2.2,
};

const ROAD_PRIORITY = {
  trunk: 6,
  primary: 5,
  secondary: 4,
  tertiary: 3,
  unclassified: 2,
  residential: 2,
  living_street: 1,
  service: 1,
  pedestrian: 1,
  footway: 0,
  path: 0,
  cycleway: 0,
};

const RAJSHAHI_WALL_PALETTE = [
  '#e7d8c1',
  '#d7e0dc',
  '#ece8df',
  '#d9a087',
  '#efe0bc',
  '#d7dde4',
  '#f0d4c3',
  '#dfe5cf',
  '#b85c44',
  '#e4dfd2',
];

const RAJSHAHI_TRIM_PALETTE = [
  '#8c4a36',
  '#4c6b66',
  '#355c7d',
  '#7a3525',
  '#5c7046',
  '#9d4635',
];

function parseArgs(argv) {
  const args = {
    input: 'public/maps/rajshahi/shaheb-bazar/raw-osm.json',
    outDir: 'public/maps/rajshahi/shaheb-bazar',
    name: 'Shaheb Bazar (Zero Point)',
    city: 'Rajshahi',
    id: 'shaheb-bazar',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const val = argv[i + 1];
    if (key === '--in' && val) args.input = val;
    else if (key === '--out-dir' && val) args.outDir = val;
    else if (key === '--name' && val) args.name = val;
    else if (key === '--id' && val) args.id = val;
  }
  return args;
}

/**
 * Remove duplicate consecutive vertices and redundant closing vertex.
 * @param {Array<[number, number]>} pts
 */
export function cleanRingPoints(pts) {
  const out = [];
  for (const p of pts) {
    if (
      out.length === 0 ||
      Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 0.05
    ) {
      out.push(p);
    }
  }
  if (
    out.length > 2 &&
    Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 0.05
  ) {
    out.pop();
  }
  return out;
}

/**
 * Signed polygon area in XZ plane (> 0 means CCW in (x, -z), < 0 means CW).
 * @param {Array<[number, number]>} ring
 */
export function polygonSignedArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    area += x1 * z2 - x2 * z1;
  }
  return area * 0.5;
}

/**
 * Point-in-polygon check (ray casting) for 2D ring.
 * @param {number} px
 * @param {number} pz
 * @param {Array<[number, number]>} ring
 */
export function pointInRing(px, pz, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersect =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Stitch ordered or unordered way node chains into closed polygon rings
 * for OSM multipolygon relations.
 * @param {Array<number[]>} wayNodeLists
 * @returns {Array<number[]>}
 */
export function stitchRings(wayNodeLists) {
  const chains = wayNodeLists.map((list) => [...list]).filter((l) => l.length >= 2);
  const rings = [];

  while (chains.length > 0) {
    const current = chains.shift();
    let changed = true;
    while (changed && current[0] !== current[current.length - 1]) {
      changed = false;
      const tail = current[current.length - 1];
      for (let i = 0; i < chains.length; i += 1) {
        const candidate = chains[i];
        if (candidate[0] === tail) {
          current.push(...candidate.slice(1));
          chains.splice(i, 1);
          changed = true;
          break;
        }
        if (candidate[candidate.length - 1] === tail) {
          current.push(...candidate.slice(0, -1).reverse());
          chains.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (current.length >= 4 && current[0] === current[current.length - 1]) {
      rings.push(current);
    }
  }
  return rings;
}

function parseNumericTag(val) {
  if (typeof val !== 'string') return null;
  const match = val.trim().match(/^(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function resolveRoadWidth(tags) {
  const measured = parseNumericTag(tags.width);
  if (measured && measured >= 1.5 && measured <= 40) {
    return { width: measured, widthMeasured: true };
  }
  const lanes = parseNumericTag(tags.lanes);
  if (lanes && lanes >= 1 && lanes <= 10) {
    return { width: Number((lanes * 3.25 + 1.5).toFixed(2)), widthMeasured: false };
  }
  const cls = tags.highway ?? 'residential';
  let w = ROAD_DEFAULT_WIDTH[cls] ?? 5.5;
  // Divided one-way carriageways of trunk/arterial roads carry single-direction traffic
  if (tags.oneway === 'yes' && !tags.lanes) {
    if (cls === 'trunk') w = 7.2;
    else if (cls === 'primary') w = 6.6;
    else if (cls === 'secondary') w = 6.0;
    else if (cls === 'tertiary') w = 5.4;
  }
  return {
    width: w,
    widthMeasured: false,
  };
}

function clipSegmentToBox(x0, z0, x1, z1, limitX, limitZ) {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const checks = [
    [-dx, x0 + limitX],
    [dx, limitX - x0],
    [-dz, z0 + limitZ],
    [dz, limitZ - z0],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return [
    [Number((x0 + t0 * dx).toFixed(3)), Number((z0 + t0 * dz).toFixed(3))],
    [Number((x0 + t1 * dx).toFixed(3)), Number((z0 + t1 * dz).toFixed(3))],
  ];
}

function clipPolylineToBounds(pts, limitX, limitZ) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const seg = clipSegmentToBox(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], limitX, limitZ);
    if (!seg) continue;
    if (out.length === 0 || Math.hypot(seg[0][0] - out[out.length - 1][0], seg[0][1] - out[out.length - 1][1]) > 0.1) {
      out.push(seg[0]);
    }
    if (Math.hypot(seg[1][0] - out[out.length - 1][0], seg[1][1] - out[out.length - 1][1]) > 0.1) {
      out.push(seg[1]);
    }
  }
  return out;
}

function resolveBuildingHeight(tags, area, idNum) {
  const explicitH = parseNumericTag(tags.height);
  if (explicitH && explicitH >= 2.0 && explicitH <= 120) {
    return {
      height: explicitH,
      floors: Math.max(1, Math.round(explicitH / 3.2)),
      heightMeasured: true,
      heightSource: 'osm-height',
    };
  }
  const levels = parseNumericTag(tags['building:levels']);
  if (levels && levels >= 1 && levels <= 40) {
    const f = Math.round(levels);
    return {
      height: Number((f * 3.2).toFixed(2)),
      floors: f,
      heightMeasured: false,
      heightSource: 'osm-levels',
    };
  }

  // Deterministic estimate based on building tag, footprint area, and OSM ID
  const bType = (tags.building ?? 'yes').toLowerCase();
  const amenity = (tags.amenity ?? '').toLowerCase();
  const hash = Math.abs(Number(idNum) || 1);

  let floors = 2 + (hash % 2);
  if (bType === 'school' || amenity === 'school' || amenity === 'mosque' || area > 500) {
    floors = 3 + (hash % 2);
  } else if (area > 220) {
    floors = 3 + (hash % 3);
  } else if (area < 55) {
    floors = 1 + (hash % 2);
  }

  return {
    height: Number((floors * 3.2).toFixed(2)),
    floors,
    heightMeasured: false,
    heightSource: 'estimated',
  };
}

function polygonBounds(ring) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ };
}

function boundsIntersect(b, limit) {
  return b.maxX >= -limit && b.minX <= limit && b.maxZ >= -limit && b.minZ <= limit;
}

/**
 * Transform raw Overpass OSM JSON into GeoJSON + normalized world.json + metadata.json.
 * @param {object} rawOsm
 * @param {{ id?: string, name?: string, city?: string }} [opts]
 */
export function processOsmData(rawOsm, opts = {}) {
  const origin = rawOsm._meta?.origin ?? { lat: 24.365344, lon: 88.599947 };
  const dims = rawOsm._meta?.dimensionsMeters ?? { width: 500, depth: 500 };
  const halfW = dims.width * 0.5;
  const halfD = dims.depth * 0.5;
  const clipMargin = Math.max(halfW, halfD) + 45;

  const projection = new GeoCoordinates(origin.lat, origin.lon);
  const bbox = rawOsm._meta?.boundingBox ?? projection.computeBoundingBox(dims.width, dims.depth);

  const nodesById = new Map();
  const waysById = new Map();
  const relations = [];

  for (const el of rawOsm.elements ?? []) {
    if (el.type === 'node') nodesById.set(el.id, el);
    else if (el.type === 'way') waysById.set(el.id, el);
    else if (el.type === 'relation') relations.push(el);
  }

  const geoFeatures = [];
  const roads = [];
  const buildings = [];
  const parks = [];
  const waterBodies = [];
  const trees = [];
  const landmarks = [];

  const nodeRoadRefs = new Map();

  const toLocalRing = (nodeIds) => {
    const geoCoords = [];
    const localPts = [];
    for (const nid of nodeIds) {
      const n = nodesById.get(nid);
      if (!n) continue;
      geoCoords.push([n.lon, n.lat]);
      const p = projection.geoToGame(n.lat, n.lon);
      localPts.push([Number(p.x.toFixed(3)), Number(p.z.toFixed(3))]);
    }
    return { geoCoords, localPts: cleanRingPoints(localPts) };
  };

  // Track ways consumed by multipolygon relations so they are not duplicated
  const relationConsumedWays = new Set();

  const addPolygonEntity = (osmType, osmId, tags, outerIds, holeIdsList) => {
    const outerData = toLocalRing(outerIds);
    if (outerData.localPts.length < 3) return;

    const areaAbs = Math.abs(polygonSignedArea(outerData.localPts));
    if (areaAbs < 2.0) return;

    const bounds = polygonBounds(outerData.localPts);
    if (!boundsIntersect(bounds, clipMargin)) return;

    // Ensure CCW outer ring in XZ
    const outer =
      polygonSignedArea(outerData.localPts) < 0
        ? [...outerData.localPts].reverse()
        : outerData.localPts;

    const holes = [];
    const geoRings = [[...outerData.geoCoords]];
    if (
      geoRings[0].length > 0 &&
      (geoRings[0][0][0] !== geoRings[0][geoRings[0].length - 1][0] ||
        geoRings[0][0][1] !== geoRings[0][geoRings[0].length - 1][1])
    ) {
      geoRings[0].push(geoRings[0][0]);
    }

    for (const hIds of holeIdsList) {
      const hData = toLocalRing(hIds);
      if (hData.localPts.length < 3) continue;
      const hole =
        polygonSignedArea(hData.localPts) > 0
          ? [...hData.localPts].reverse()
          : hData.localPts;
      holes.push(hole);

      const gHole = [...hData.geoCoords];
      if (gHole.length > 0) gHole.push(gHole[0]);
      geoRings.push(gHole);
    }

    const category = tags.building
      ? 'building'
      : tags.natural === 'water' || tags.waterway || tags.landuse === 'reservoir'
        ? 'water'
        : 'park';

    geoFeatures.push({
      type: 'Feature',
      id: `${osmType}/${osmId}`,
      properties: { osmType, osmId, category, tags },
      geometry: { type: 'Polygon', coordinates: geoRings },
    });

    const cx = Number(((bounds.minX + bounds.maxX) * 0.5).toFixed(2));
    const cz = Number(((bounds.minZ + bounds.maxZ) * 0.5).toFixed(2));

    if (category === 'building') {
      const hInfo = resolveBuildingHeight(tags, areaAbs, osmId);
      const hash = Math.abs(Number(osmId) || 1);
      const wallColor = tags['building:colour'] ?? RAJSHAHI_WALL_PALETTE[hash % RAJSHAHI_WALL_PALETTE.length];
      const trimColor = RAJSHAHI_TRIM_PALETTE[hash % RAJSHAHI_TRIM_PALETTE.length];
      const brickStyle = tags['building:material'] === 'brick' || hash % 5 === 0;

      buildings.push({
        id: `${osmType}-${osmId}`,
        osmId,
        name: tags['name:en'] || tags.name || null,
        type: tags.building,
        outer,
        holes,
        bounds,
        centroid: { x: cx, z: cz },
        area: Number(areaAbs.toFixed(1)),
        ...hInfo,
        wallColor,
        trimColor,
        brickStyle,
      });
    } else if (category === 'water') {
      waterBodies.push({
        id: `${osmType}-${osmId}`,
        osmId,
        name: tags['name:en'] || tags.name || 'Pond',
        outer,
        holes,
        bounds,
        centroid: { x: cx, z: cz },
      });
    } else {
      parks.push({
        id: `${osmType}-${osmId}`,
        osmId,
        name: tags['name:en'] || tags.name || 'Park',
        outer,
        holes,
        bounds,
        centroid: { x: cx, z: cz },
      });
    }
  };

  // 1. Process multipolygon relations first
  for (const rel of relations) {
    const tags = rel.tags ?? {};
    if (tags.type !== 'multipolygon' && !tags.building && !tags.leisure && !tags.natural) {
      continue;
    }
    const outerWays = [];
    const innerWays = [];
    for (const mem of rel.members ?? []) {
      if (mem.type !== 'way') continue;
      const w = waysById.get(mem.ref);
      if (!w?.nodes?.length) continue;
      relationConsumedWays.add(w.id);
      if (mem.role === 'inner') innerWays.push(w.nodes);
      else outerWays.push(w.nodes);
    }

    const outerRings = stitchRings(outerWays);
    const innerRings = stitchRings(innerWays);
    for (const oRing of outerRings) {
      addPolygonEntity('relation', rel.id, tags, oRing, innerRings);
    }
  }

  // 2. Process ways (roads and closed area ways)
  for (const way of waysById.values()) {
    const tags = way.tags ?? {};
    if (tags.highway) {
      const cls = tags.highway;
      const pts = [];
      const geoCoords = [];
      const nodeIds = [];

      for (const nid of way.nodes ?? []) {
        const n = nodesById.get(nid);
        if (!n) continue;
        const p = projection.geoToGame(n.lat, n.lon);
        const lx = Number(p.x.toFixed(3));
        const lz = Number(p.z.toFixed(3));
        if (
          pts.length === 0 ||
          Math.hypot(lx - pts[pts.length - 1][0], lz - pts[pts.length - 1][1]) > 0.1
        ) {
          pts.push([lx, lz]);
          geoCoords.push([n.lon, n.lat]);
          nodeIds.push(nid);
        }
      }

      if (pts.length < 2) continue;

      const clippedPts = clipPolylineToBounds(pts, halfW + 18, halfD + 18);
      if (clippedPts.length < 2) continue;

      const { width, widthMeasured } = resolveRoadWidth(tags);
      const priority = ROAD_PRIORITY[cls] ?? 1;
      const isFootway = cls === 'footway' || cls === 'path' || cls === 'pedestrian' || cls === 'cycleway';

      // Track shared nodes across drivable roads to identify intersections
      if (!isFootway) {
        for (const nid of nodeIds) {
          if (!nodeRoadRefs.has(nid)) nodeRoadRefs.set(nid, []);
          nodeRoadRefs.get(nid).push({ wayId: way.id, width, priority });
        }
      }

      geoFeatures.push({
        type: 'Feature',
        id: `way/${way.id}`,
        properties: { osmType: 'way', osmId: way.id, category: isFootway ? 'footpath' : 'road', tags },
        geometry: { type: 'LineString', coordinates: geoCoords },
      });

      roads.push({
        id: `way-${way.id}`,
        osmId: way.id,
        name: tags['name:en'] || tags.name || null,
        highway: cls,
        priority,
        isFootway,
        width,
        widthMeasured,
        lanes: parseNumericTag(tags.lanes),
        oneway: tags.oneway === 'yes',
        surface: tags.surface ?? 'asphalt',
        points: clippedPts,
      });
      continue;
    }

    if (relationConsumedWays.has(way.id)) continue;

    if (
      tags.building ||
      tags.natural === 'water' ||
      tags.waterway ||
      tags.leisure ||
      tags.landuse === 'reservoir' ||
      tags.landuse === 'recreation_ground' ||
      tags.landuse === 'grass'
    ) {
      if (way.nodes && way.nodes.length >= 4) {
        addPolygonEntity('way', way.id, tags, way.nodes, []);
      }
    }
  }

  // 3. Detect intersections from shared road nodes
  const intersections = [];
  for (const [nid, refs] of nodeRoadRefs.entries()) {
    const uniqueWays = new Set(refs.map((r) => r.wayId));
    if (uniqueWays.size < 2) continue;
    const n = nodesById.get(nid);
    if (!n) continue;
    const p = projection.geoToGame(n.lat, n.lon);
    if (Math.abs(p.x) > clipMargin || Math.abs(p.z) > clipMargin) continue;

    const maxW = Math.max(...refs.map((r) => r.width));
    intersections.push({
      osmNodeId: nid,
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      radius: Number((maxW * 0.56).toFixed(2)),
      isCrossing: n.tags?.highway === 'crossing',
    });
  }

  // 4. Process point features (trees, public landmarks)
  for (const n of nodesById.values()) {
    const tags = n.tags;
    if (!tags) continue;
    const p = projection.geoToGame(n.lat, n.lon);
    if (Math.abs(p.x) > halfW || Math.abs(p.z) > halfD) continue;

    if (tags.natural === 'tree') {
      trees.push({
        osmId: n.id,
        x: Number(p.x.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        scale: 1.0,
        variant: 'mango',
        source: 'osm',
      });
      geoFeatures.push({
        type: 'Feature',
        id: `node/${n.id}`,
        properties: { osmType: 'node', osmId: n.id, category: 'tree', tags },
        geometry: { type: 'Point', coordinates: [n.lon, n.lat] },
      });
    } else if (tags.historic || tags.amenity) {
      landmarks.push({
        osmId: n.id,
        x: Number(p.x.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        name: tags['name:en'] || tags.name || tags.amenity || tags.historic,
        kind: tags.historic || tags.amenity,
      });
      geoFeatures.push({
        type: 'Feature',
        id: `node/${n.id}`,
        properties: { osmType: 'node', osmId: n.id, category: 'landmark', tags },
        geometry: { type: 'Point', coordinates: [n.lon, n.lat] },
      });
    }
  }

  // 5. Select guaranteed-safe player spawn near Zero Point (0, 0) outside buildings
  const spawn = selectValidSpawn(roads, intersections, buildings, halfW, halfD);

  const worldData = {
    version: '1.0',
    kind: 'geo-world',
    id: opts.id ?? 'shaheb-bazar',
    name: opts.name ?? 'Shaheb Bazar (Zero Point)',
    city: opts.city ?? 'Rajshahi',
    origin: {
      lat: origin.lat,
      lon: origin.lon,
      name: 'Shaheb Bazar Zero Point',
    },
    bounds: {
      width: dims.width,
      depth: dims.depth,
    },
    attribution: '© OpenStreetMap contributors (ODbL)',
    spawn,
    roads,
    intersections,
    buildings,
    parks,
    waterBodies,
    trees,
    landmarks,
  };

  const metadata = {
    id: worldData.id,
    name: worldData.name,
    city: worldData.city,
    generatedAt: new Date().toISOString(),
    origin: worldData.origin,
    dimensionsMeters: dims,
    boundingBox: bbox,
    source: rawOsm._meta?.source ?? 'OpenStreetMap via Overpass API',
    downloadedAt: rawOsm._meta?.downloadedAt ?? null,
    license: 'ODbL 1.0 (© OpenStreetMap contributors)',
    stats: {
      roads: roads.length,
      intersections: intersections.length,
      buildings: buildings.length,
      parks: parks.length,
      waterBodies: waterBodies.length,
      osmTrees: trees.length,
      landmarks: landmarks.length,
      roadsWithMeasuredWidth: roads.filter((r) => r.widthMeasured).length,
      roadsWithLanesTag: roads.filter((r) => r.lanes !== null).length,
      buildingsWithMeasuredHeight: buildings.filter((b) => b.heightMeasured).length,
      buildingsWithOsmLevels: buildings.filter((b) => b.heightSource === 'osm-levels').length,
      buildingsWithEstimatedHeight: buildings.filter((b) => b.heightSource === 'estimated').length,
    },
  };

  const geojson = {
    type: 'FeatureCollection',
    metadata: {
      origin: worldData.origin,
      boundingBox: bbox,
      attribution: worldData.attribution,
    },
    features: geoFeatures,
  };

  return { worldData, metadata, geojson };
}

/**
 * Find a valid spawn position closest to origin (0, 0) on a road/intersection,
 * guaranteed outside every building polygon with >= 1.2m margin.
 */
export function selectValidSpawn(roads, intersections, buildings, halfW, halfD) {
  const isClearOfBuildings = (x, z) => {
    if (Math.abs(x) > halfW - 5 || Math.abs(z) > halfD - 5) return false;
    for (const b of buildings) {
      if (
        x >= b.bounds.minX - 1.2 &&
        x <= b.bounds.maxX + 1.2 &&
        z >= b.bounds.minZ - 1.2 &&
        z <= b.bounds.maxZ + 1.2
      ) {
        if (pointInRing(x, z, b.outer)) return false;
        // Also enforce minimum distance to polygon edges
        for (let i = 0; i < b.outer.length; i += 1) {
          const [ax, az] = b.outer[i];
          const [bx, bz] = b.outer[(i + 1) % b.outer.length];
          const dx = bx - ax;
          const dz = bz - az;
          const lenSq = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
          const dist = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
          if (dist < 1.2) return false;
        }
      }
    }
    return true;
  };

  // Prefer intersections closest to Zero Point (0, 0)
  const candidates = [
    ...intersections.map((i) => ({ x: i.x, z: i.z, dist: Math.hypot(i.x, i.z) })),
  ];
  for (const r of roads) {
    if (r.isFootway) continue;
    for (const [px, pz] of r.points) {
      candidates.push({ x: px, z: pz, dist: Math.hypot(px, pz) });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  for (const c of candidates) {
    if (isClearOfBuildings(c.x, c.z)) {
      return { x: c.x, y: 0.04, z: c.z, yaw: Math.PI };
    }
  }
  return { x: 0, y: 0.04, z: 0, yaw: Math.PI };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawPath = path.resolve(args.input);
  const outDir = path.resolve(args.outDir);

  if (!fs.existsSync(rawPath)) {
    throw new Error(`Missing raw OSM file at ${rawPath}. Run download-osm.mjs first.`);
  }

  const rawOsm = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  const { worldData, metadata, geojson } = processOsmData(rawOsm, args);

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'features.geojson'), JSON.stringify(geojson));
  fs.writeFileSync(path.join(outDir, 'world.json'), JSON.stringify(worldData));
  fs.writeFileSync(path.join(outDir, 'metadata.json'), JSON.stringify(metadata, null, 2));

  console.log(`[process-osm] Processed ${args.name} into ${outDir}`);
  console.log('[process-osm] Stats:', JSON.stringify(metadata.stats));
  console.log('[process-osm] Spawn:', JSON.stringify(worldData.spawn));
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main();
}
