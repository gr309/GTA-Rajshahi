import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RoadGraph } from '../../src/navigation/RoadGraph.js';

export function validateWorldDirectory(worldDir) {
  const absDir = path.resolve(process.cwd(), worldDir);
  const manifestPath = path.join(absDir, 'manifest.json');
  const roadIndexPath = path.join(absDir, 'navigation', 'road-index.json');
  const landmarksPath = path.join(absDir, 'landmarks.json');

  if (!fs.existsSync(manifestPath)) throw new Error(`Missing manifest.json at ${manifestPath}`);
  if (!fs.existsSync(roadIndexPath)) throw new Error(`Missing navigation/road-index.json at ${roadIndexPath}`);

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const roadIndex = JSON.parse(fs.readFileSync(roadIndexPath, 'utf8'));
  const landmarks = fs.existsSync(landmarksPath) ? JSON.parse(fs.readFileSync(landmarksPath, 'utf8')).landmarks ?? [] : [];

  const seenBuildings = new Set();
  let duplicateBuildings = 0;
  let invalidGeom = 0;
  let totalChunkBytes = 0;
  let maxChunkBytes = 0;

  for (const entry of manifest.chunks ?? []) {
    const chunkPath = path.join(absDir, entry.file);
    if (!fs.existsSync(chunkPath)) throw new Error(`Missing chunk file: ${chunkPath}`);
    const stat = fs.statSync(chunkPath);
    totalChunkBytes += stat.size;
    if (stat.size > maxChunkBytes) maxChunkBytes = stat.size;

    const chunk = JSON.parse(fs.readFileSync(chunkPath, 'utf8'));
    for (const b of chunk.buildings ?? []) {
      if (seenBuildings.has(b.id)) duplicateBuildings += 1;
      seenBuildings.add(b.id);
      const ring = b.outer ?? b.polygon;
      if (!Array.isArray(ring) || ring.length < 3) invalidGeom += 1;
    }
    for (const r of chunk.roads ?? []) {
      if (!Array.isArray(r.points) || r.points.length < 2) invalidGeom += 1;
    }
  }

  const rg = new RoadGraph();
  rg.build(roadIndex);

  // Count connected components on undirected adjacency
  const adj = new Map();
  for (const n of rg.nodes) adj.set(n.id, new Set());
  for (const e of rg.edges) {
    adj.get(e.from)?.add(e.to);
    adj.get(e.to)?.add(e.from);
  }
  const visited = new Set();
  let components = 0;
  for (const n of rg.nodes) {
    if (visited.has(n.id)) continue;
    components += 1;
    const q = [n.id];
    visited.add(n.id);
    while (q.length > 0) {
      const cur = q.shift();
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          q.push(nxt);
        }
      }
    }
  }

  const totalBytes = totalChunkBytes + fs.statSync(roadIndexPath).size + fs.statSync(manifestPath).size;
  return {
    worldId: manifest.worldId,
    dimensionsMeters: `${manifest.bounds.width}x${manifest.bounds.depth}`,
    areaSqKm: Number(((manifest.bounds.width * manifest.bounds.depth) / 1e6).toFixed(2)),
    chunkCount: manifest.chunks.length,
    buildingCount: seenBuildings.size,
    roadCount: roadIndex.roads.length,
    intersectionCount: roadIndex.intersections?.length ?? 0,
    navigationNodeCount: rg.nodes.length,
    navigationEdgeCount: rg.edges.length,
    disconnectedComponents: Math.max(0, components - 1),
    landmarkCount: landmarks.length,
    invalidGeometryCount: invalidGeom,
    duplicateBuildingCount: duplicateBuildings,
    datasetSizeKB: Math.round(totalBytes / 1024),
    avgChunkSizeKB: manifest.chunks.length ? Math.round(totalChunkBytes / manifest.chunks.length / 1024) : 0,
    largestChunkSizeKB: Math.round(maxChunkBytes / 1024),
  };
}

function main() {
  const target = process.argv[2] || 'public/worlds/rajshahi';
  const report = validateWorldDirectory(target);
  console.log('[world:validate] Report:', JSON.stringify(report, null, 2));
  if (report.duplicateBuildingCount > 0 || report.invalidGeometryCount > 0) {
    console.error('[world:validate] Validation failed due to duplicates or invalid geometry.');
    process.exit(1);
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main();
}
