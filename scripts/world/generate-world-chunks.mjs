import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processOsmData } from '../maps/process-osm.mjs';
import { WorldCoordinateSystem, DEFAULT_CHUNK_SIZE } from '../../src/world/WorldCoordinateSystem.js';

function parseArgs(argv) {
  const args = {
    input: 'public/worlds/rajshahi/raw-osm-1km.json',
    outDir: 'public/worlds/rajshahi',
    id: 'rajshahi-expanded',
    name: 'Rajshahi (Expanded)',
    chunkSize: DEFAULT_CHUNK_SIZE,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--in' && v) args.input = v;
    else if (k === '--out-dir' && v) args.outDir = v;
    else if (k === '--id' && v) args.id = v;
    else if (k === '--name' && v) args.name = v;
    else if (k === '--chunk-size' && v) args.chunkSize = Number(v);
  }
  return args;
}

/** Liang-Barsky segment clipping against [minX, maxX] x [minZ, maxZ]. */
export function clipSegmentToRect(x0, z0, x1, z1, minX, maxX, minZ, maxZ) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, x0 - minX],
    [dx, maxX - x0],
    [-dz, z0 - minZ],
    [dz, maxZ - z0],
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

/** Clip a road polyline into contiguous sub-polylines inside [minX, maxX] x [minZ, maxZ]. */
export function clipPolylineToRect(points, minX, maxX, minZ, maxZ) {
  const chains = [];
  let current = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const clipped = clipSegmentToRect(x0, z0, x1, z1, minX, maxX, minZ, maxZ);
    if (!clipped) {
      if (current.length >= 2) chains.push(current);
      current = [];
      continue;
    }
    const [a, b] = clipped;
    if (current.length === 0) {
      current.push(a, b);
    } else {
      const prev = current[current.length - 1];
      if (Math.hypot(prev[0] - a[0], prev[1] - a[1]) < 0.05) {
        current.push(b);
      } else {
        if (current.length >= 2) chains.push(current);
        current = [a, b];
      }
    }
  }
  if (current.length >= 2) chains.push(current);
  return chains;
}

function polygonBounds(ring) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  let sx = 0, sz = 0;
  for (const p of ring) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minZ) minZ = p[1];
    if (p[1] > maxZ) maxZ = p[1];
    sx += p[0];
    sz += p[1];
  }
  const n = Math.max(1, ring.length);
  return { minX, minZ, maxX, maxZ, cx: sx / n, cz: sz / n };
}

function rectsOverlap(a, b) {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxZ < b.minZ || a.minZ > b.maxZ);
}

/**
 * Deterministic chunk generator from raw OSM JSON.
 */
export function generateWorldChunks(rawOsm, opts = {}) {
  const meta = rawOsm.padmaMeta ?? rawOsm._meta ?? {};
  const originLat = meta.origin?.lat ?? 24.365344;
  const originLon = meta.origin?.lon ?? 88.599947;
  const width = meta.dimensionsMeters?.width ?? 1000;
  const depth = meta.dimensionsMeters?.depth ?? 1000;
  const chunkSize = opts.chunkSize ?? DEFAULT_CHUNK_SIZE;

  const osmInput = rawOsm._meta
    ? rawOsm
    : {
        ...rawOsm,
        _meta: {
          origin: { lat: originLat, lon: originLon },
          dimensionsMeters: { width, depth },
          boundingBox: meta.bbox,
          source: meta.source,
          downloadedAt: meta.acquiredAt,
        },
      };

  const coords = new WorldCoordinateSystem(originLat, originLon, chunkSize);
  const { worldData: world } = processOsmData(osmInput, {
    id: opts.id ?? 'rajshahi-expanded',
    name: opts.name ?? 'Rajshahi (Expanded)',
  });

  const minCx = Math.floor((-width * 0.5) / chunkSize);
  const maxCx = Math.ceil((width * 0.5) / chunkSize) - 1;
  const minCz = Math.floor((-depth * 0.5) / chunkSize);
  const maxCz = Math.ceil((depth * 0.5) / chunkSize) - 1;

  const chunksMap = new Map();
  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cz = minCz; cz <= maxCz; cz += 1) {
      const id = WorldCoordinateSystem.chunkId(cx, cz);
      const wb = coords.getChunkWorldBounds(cx, cz);
      const gb = coords.getChunkGeoBounds(cx, cz);
      chunksMap.set(id, {
        id,
        cx,
        cz,
        worldBounds: wb,
        geoBounds: gb,
        neighbors: WorldCoordinateSystem.getNeighborCoords(cx, cz).map((n) => n.id),
        buildings: [],
        roads: [],
        intersections: [],
        parks: [],
        water: [],
        trees: [],
        landmarks: [],
      });
    }
  }

  // 1. Assign buildings by centroid (single authoritative owner -> zero duplicates)
  for (const b of world.buildings) {
    const ring = b.outer ?? b.polygon;
    if (!ring || ring.length < 3) continue;
    const pb = polygonBounds(ring);
    const { cx, cz } = coords.worldToChunk(pb.cx, pb.cz);
    const chunk = chunksMap.get(WorldCoordinateSystem.chunkId(cx, cz));
    if (chunk) chunk.buildings.push(b);
  }

  // 2. Clip roads across chunk boundaries
  for (const r of world.roads) {
    if (!r.points || r.points.length < 2) continue;
    for (const chunk of chunksMap.values()) {
      const wb = chunk.worldBounds;
      const chains = clipPolylineToRect(r.points, wb.minX, wb.maxX, wb.minZ, wb.maxZ);
      chains.forEach((pts, idx) => {
        chunk.roads.push({
          ...r,
          id: `${r.id}#${chunk.id}#${idx}`,
          sourceRoadId: r.id,
          points: pts,
        });
      });
    }
  }

  // 3. Intersections, trees, parks, water
  for (const inter of world.intersections ?? []) {
    const { cx, cz } = coords.worldToChunk(inter.x, inter.z);
    const chunk = chunksMap.get(WorldCoordinateSystem.chunkId(cx, cz));
    if (chunk) chunk.intersections.push(inter);
  }
  for (const tree of world.trees ?? []) {
    const { cx, cz } = coords.worldToChunk(tree.x, tree.z);
    const chunk = chunksMap.get(WorldCoordinateSystem.chunkId(cx, cz));
    if (chunk) chunk.trees.push(tree);
  }
  for (const park of world.parks ?? []) {
    const ring = park.outer ?? park.polygon;
    if (!ring || ring.length < 3) continue;
    const pb = polygonBounds(ring);
    for (const chunk of chunksMap.values()) {
      if (rectsOverlap(pb, chunk.worldBounds)) chunk.parks.push(park);
    }
  }
  const waterList = world.waterBodies ?? world.water ?? [];
  for (const water of waterList) {
    const ring = water.outer ?? water.polygon;
    if (!ring || ring.length < 3) continue;
    const wb = polygonBounds(ring);
    for (const chunk of chunksMap.values()) {
      if (rectsOverlap(wb, chunk.worldBounds)) chunk.water.push(water);
    }
  }

  // 4. Verified OSM Landmarks / POIs
  const landmarks = [];
  const seenLm = new Set();
  for (const el of rawOsm.elements ?? []) {
    if (!el.tags?.name) continue;
    const isInteresting =
      el.tags.amenity || el.tags.leisure || el.tags.historic || el.tags.place || el.tags.natural === 'water' || el.tags.highway === 'crossing';
    if (!isInteresting) continue;
    if (el.type === 'node' && Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
      const pt = coords.geo.geoToGame(el.lat, el.lon);
      if (Math.abs(pt.x) > width * 0.5 || Math.abs(pt.z) > depth * 0.5) continue;
      const key = `${el.type}-${el.id}`;
      if (seenLm.has(key)) continue;
      seenLm.add(key);
      const lm = {
        id: `osm-${key}`,
        osmId: key,
        name: el.tags.name,
        category: el.tags.amenity || el.tags.leisure || el.tags.historic || el.tags.place || 'landmark',
        lat: el.lat,
        lon: el.lon,
        x: Number(pt.x.toFixed(2)),
        z: Number(pt.z.toFixed(2)),
        verified: true,
        source: 'OpenStreetMap',
      };
      landmarks.push(lm);
      const { cx, cz } = coords.worldToChunk(lm.x, lm.z);
      const chunk = chunksMap.get(WorldCoordinateSystem.chunkId(cx, cz));
      if (chunk) chunk.landmarks.push(lm);
    }
  }

  const chunkEntries = [...chunksMap.values()].map((c) => ({
    id: c.id,
    cx: c.cx,
    cz: c.cz,
    file: `chunks/${c.id}.json`,
    worldBounds: c.worldBounds,
    geoBounds: c.geoBounds,
    counts: {
      buildings: c.buildings.length,
      roads: c.roads.length,
      parks: c.parks.length,
      water: c.water.length,
      trees: c.trees.length,
    },
  }));

  const manifest = {
    worldId: world.id,
    name: world.name,
    datasetVersion: '0.13.0',
    origin: { lat: originLat, lon: originLon },
    projection: 'local-tangent-plane-wgs84-meters (+X=East, -Z=North)',
    chunkSize,
    bounds: world.bounds,
    geoBounds: coords.geo.computeBoundingBox(width, depth),
    spawn: world.spawn,
    source: 'OpenStreetMap (Overpass API)',
    license: 'ODbL 1.0',
    attribution: '© OpenStreetMap contributors (ODbL)',
    acquiredAt: meta.acquiredAt ?? new Date().toISOString(),
    generatedAt: new Date().toISOString(),
    featureCounts: {
      chunks: chunkEntries.length,
      buildings: world.buildings.length,
      roads: world.roads.length,
      intersections: world.intersections.length,
      parks: (world.parks ?? []).length,
      water: waterList.length,
      landmarks: landmarks.length,
    },
    chunks: chunkEntries,
  };

  return {
    manifest,
    landmarks,
    roadIndex: {
      worldId: world.id,
      bounds: world.bounds,
      roads: world.roads,
      intersections: world.intersections,
      parks: world.parks ?? [],
      waterBodies: waterList,
      water: waterList,
    },
    chunks: [...chunksMap.values()],
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const inPath = path.resolve(process.cwd(), args.input);
  const outDir = path.resolve(process.cwd(), args.outDir);
  if (!fs.existsSync(inPath)) {
    throw new Error(`Input OSM file not found: ${inPath}`);
  }

  const rawOsm = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  const result = generateWorldChunks(rawOsm, args);

  const chunksDir = path.join(outDir, 'chunks');
  const navDir = path.join(outDir, 'navigation');
  fs.mkdirSync(chunksDir, { recursive: true });
  fs.mkdirSync(navDir, { recursive: true });

  // Clean stale chunk files first
  for (const f of fs.readdirSync(chunksDir)) {
    if (f.endsWith('.json')) fs.unlinkSync(path.join(chunksDir, f));
  }

  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(result.manifest, null, 2));
  fs.writeFileSync(path.join(outDir, 'landmarks.json'), JSON.stringify({ landmarks: result.landmarks }, null, 2));
  fs.writeFileSync(path.join(navDir, 'road-index.json'), JSON.stringify(result.roadIndex));
  for (const chunk of result.chunks) {
    fs.writeFileSync(path.join(chunksDir, `${chunk.id}.json`), JSON.stringify(chunk));
  }

  console.log(
    `[world:chunks] Generated ${result.chunks.length} chunks (${result.manifest.bounds.width}x${result.manifest.bounds.depth}m, ${result.manifest.featureCounts.buildings} buildings, ${result.manifest.featureCounts.roads} roads, ${result.landmarks.length} verified landmarks) in ${outDir}`
  );
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main();
}
