import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pointInRing } from './process-osm.mjs';

/**
 * Validate processed geo world.json & metadata.json integrity.
 * @param {object} worldData
 * @param {object} [metadata]
 */
export function validateGeoWorld(worldData, metadata = null) {
  if (!worldData || worldData.kind !== 'geo-world') {
    throw new Error('Invalid world.json: expected kind="geo-world".');
  }
  if (!worldData.origin || typeof worldData.origin.lat !== 'number' || typeof worldData.origin.lon !== 'number') {
    throw new Error('world.json missing valid origin { lat, lon }.');
  }
  if (!worldData.bounds || worldData.bounds.width <= 0 || worldData.bounds.depth <= 0) {
    throw new Error('world.json missing valid bounds { width, depth }.');
  }
  if (!Array.isArray(worldData.roads) || worldData.roads.length === 0) {
    throw new Error('world.json must contain non-empty roads.');
  }
  if (!Array.isArray(worldData.buildings) || worldData.buildings.length === 0) {
    throw new Error('world.json must contain non-empty buildings.');
  }
  if (!worldData.attribution) {
    throw new Error('world.json missing OpenStreetMap attribution.');
  }

  const sp = worldData.spawn;
  if (!sp || typeof sp.x !== 'number' || typeof sp.z !== 'number') {
    throw new Error('world.json missing valid spawn point.');
  }
  for (const b of worldData.buildings) {
    if (!Array.isArray(b.outer) || b.outer.length < 3) {
      throw new Error(`Building ${b.id} has invalid outer ring.`);
    }
    if (pointInRing(sp.x, sp.z, b.outer)) {
      throw new Error(`Spawn (${sp.x}, ${sp.z}) lies inside building ${b.id}!`);
    }
  }

  if (metadata && metadata.stats) {
    if (metadata.stats.buildings !== worldData.buildings.length) {
      throw new Error('metadata.stats.buildings mismatch.');
    }
    if (metadata.stats.roads !== worldData.roads.length) {
      throw new Error('metadata.stats.roads mismatch.');
    }
  }
  return true;
}

function main() {
  const dir = path.resolve(process.argv[2] ?? 'public/maps/rajshahi/shaheb-bazar');
  const worldPath = path.join(dir, 'world.json');
  const metaPath = path.join(dir, 'metadata.json');
  const worldData = JSON.parse(fs.readFileSync(worldPath, 'utf8'));
  const metadata = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : null;

  validateGeoWorld(worldData, metadata);
  console.log(`[validate-map] Valid geo world at ${dir} (${worldData.buildings.length} buildings, ${worldData.roads.length} roads).`);
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main();
}
