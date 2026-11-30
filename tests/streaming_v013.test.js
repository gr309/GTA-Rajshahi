import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { GeoCoordinates } from '../src/world/geo/GeoCoordinates.js';
import { WorldCoordinateSystem } from '../src/world/WorldCoordinateSystem.js';
import { ChunkResourceManager } from '../src/world/ChunkResourceManager.js';
import { ChunkLoader } from '../src/world/ChunkLoader.js';
import { WorldChunk, CHUNK_STATES } from '../src/world/WorldChunk.js';
import { SimulationLODManager, SIM_LOD } from '../src/world/SimulationLODManager.js';
import { PointOfInterestRegistry } from '../src/geography/PointOfInterestRegistry.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { RoadGraph } from '../src/navigation/RoadGraph.js';
import { Pathfinder } from '../src/navigation/Pathfinder.js';
import { HierarchicalPathfinder } from '../src/navigation/HierarchicalPathfinder.js';
import { clipPolylineToRect, generateWorldChunks } from '../scripts/world/generate-world-chunks.mjs';
import { validateWorldDirectory } from '../scripts/world/validate-world-chunks.mjs';

test('GeoCoordinates & WorldCoordinateSystem project accurately and invert cleanly', () => {
  const coords = new WorldCoordinateSystem(24.365344, 88.599947, 250);
  const pt = coords.geo.geoToGame(24.365344 + 0.009, 88.599947 + 0.009);
  assert.ok(pt.x > 850 && pt.x < 960);
  assert.ok(pt.z < -950 && pt.z > -1050);

  const inv = coords.geo.gameToGeo(pt.x, pt.z);
  assert.ok(Math.abs(inv.lat - (24.365344 + 0.009)) < 1e-6);
  assert.ok(Math.abs(inv.lon - (88.599947 + 0.009)) < 1e-6);

  assert.deepEqual(coords.worldToChunk(0, 0), { cx: 0, cz: 0 });
  assert.deepEqual(coords.worldToChunk(-1, -1), { cx: -1, cz: -1 });
  assert.equal(WorldCoordinateSystem.chunkId(-2, 1), 'chunk_-2_1');
  assert.equal(WorldCoordinateSystem.getNeighborCoords(0, 0).length, 8);
});

test('clipPolylineToRect clips cross-boundary roads without gaps or duplicates', () => {
  const chains = clipPolylineToRect([[-100, 50], [350, 50]], 0, 250, 0, 250);
  assert.equal(chains.length, 1);
  assert.deepEqual(chains[0], [[0, 50], [250, 50]]);
});

test('generateWorldChunks is deterministic and prevents duplicate building ownership across chunks', () => {
  const rawOsm = JSON.parse(fs.readFileSync('public/worlds/rajshahi/raw-osm-1km.json', 'utf8'));
  const a = generateWorldChunks(rawOsm);
  const b = generateWorldChunks(rawOsm);
  assert.equal(a.chunks.length, b.chunks.length);
  assert.equal(a.manifest.featureCounts.buildings, b.manifest.featureCounts.buildings);

  const seen = new Set();
  for (const c of a.chunks) {
    for (const bld of c.buildings) {
      assert.equal(seen.has(bld.id), false, `Duplicate building ${bld.id}`);
      seen.add(bld.id);
    }
  }
});

test('PhysicsWorld.removeCollidersByOwner removes only the unloaded chunk colliders', () => {
  const phys = new PhysicsWorld();
  phys.activeOwnerId = 'chunk_0_0';
  phys.addStaticBox('b1', 0, 0, 0, 10, 5, 10);
  phys.addStaticPolygon('p1', [[0, 0], [5, 0], [5, 5], [0, 5]], [], 0, 5, { minX: 0, minZ: 0, maxX: 5, maxZ: 5 });

  phys.activeOwnerId = 'chunk_1_0';
  phys.addStaticBox('b2', 260, 0, 0, 270, 5, 10);
  phys.activeOwnerId = null;

  assert.equal(phys.staticColliders.length, 2);
  assert.equal(phys.polygonColliders.length, 1);

  phys.removeCollidersByOwner('chunk_0_0');
  assert.equal(phys.staticColliders.length, 1);
  assert.equal(phys.staticColliders[0].id, 'b2');
  assert.equal(phys.polygonColliders.length, 0);
});

test('ChunkResourceManager ref-counts shared assets and disposes chunk-owned geometries', () => {
  const mgr = new ChunkResourceManager();
  let disposedShared = 0;
  const mat1 = mgr.acquireShared('shared-mat', () => ({ dispose: () => { disposedShared += 1; } }));
  const mat2 = mgr.acquireShared('shared-mat', () => ({ dispose: () => { disposedShared += 1; } }));
  assert.equal(mat1, mat2);

  let geoDisposed = 0;
  const fakeChunk = new WorldChunk({ id: 'chunk_0_0', cx: 0, cz: 0, file: 'chunks/chunk_0_0.json', worldBounds: {} });
  fakeChunk.group = {
    traverse(fn) {
      fn({ geometry: { dispose: () => { geoDisposed += 1; } }, material: { userData: { sharedResource: true }, dispose: () => { disposedShared += 99; } } });
    },
  };
  mgr.registerChunk(fakeChunk);
  mgr.disposeChunk(fakeChunk, null, null);
  assert.equal(geoDisposed, 1);
  assert.equal(disposedShared, 0);

  mgr.releaseShared('shared-mat');
  assert.equal(disposedShared, 0);
  mgr.releaseShared('shared-mat');
  assert.equal(disposedShared, 1);
});

test('ChunkLoader deduplicates requests and recovers after simulated failure', async () => {
  const loader = new ChunkLoader({ baseUrl: '/worlds/rajshahi' });
  const chunk = new WorldChunk({ id: 'chunk_0_0', cx: 0, cz: 0, file: 'chunks/chunk_0_0.json', worldBounds: {} });

  loader.simulatedFailures.add('chunk_0_0');
  await assert.rejects(() => loader.loadChunkData(chunk));
  assert.equal(chunk.state, CHUNK_STATES.ERROR);

  loader.simulatedFailures.delete('chunk_0_0');
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ id: 'chunk_0_0', buildings: [], roads: [] }) });
  try {
    chunk.state = CHUNK_STATES.UNLOADED;
    const data = await loader.loadChunkData(chunk);
    assert.equal(data.id, 'chunk_0_0');
    assert.equal(chunk.state, CHUNK_STATES.READY);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('SimulationLODManager, PointOfInterestRegistry, and cross-chunk HierarchicalPathfinder work on expanded world', () => {
  const lod = new SimulationLODManager('medium');
  assert.equal(lod.classify({ x: 10, z: 10 }, { x: 0, z: 0 }), SIM_LOD.NEAR);
  assert.equal(lod.classify({ x: 130, z: 0 }, { x: 0, z: 0 }), SIM_LOD.INTERMEDIATE);
  assert.equal(lod.classify({ x: 220, z: 0 }, { x: 0, z: 0 }), SIM_LOD.DISTANT);
  assert.equal(lod.classify({ x: 400, z: 0 }, { x: 0, z: 0 }), SIM_LOD.UNLOADED);

  const poi = new PointOfInterestRegistry();
  poi.setVerifiedLandmarks([{ name: 'Zero Point', x: 0, z: 0 }]);
  poi.setFictionalServices([{ name: 'Fictional Shop', x: 20, z: 20 }]);
  assert.equal(poi.getAll().length, 2);
  assert.equal(poi.verifiedLandmarks[0].verified, true);
  assert.equal(poi.fictionalServices[0].fictional, true);

  const roadIndex = JSON.parse(fs.readFileSync('public/worlds/rajshahi/navigation/road-index.json', 'utf8'));
  const rg = new RoadGraph();
  rg.build(roadIndex);
  const pf = new Pathfinder(rg);
  const hpf = new HierarchicalPathfinder(pf, pf);
  const route = hpf.findVehicleRoute({ x: -350, z: -200 }, { x: 350, z: 200 });
  assert.ok(Array.isArray(route) && route.length >= 2, 'Cross-chunk route should resolve across expanded map');

  const report = validateWorldDirectory('public/worlds/rajshahi');
  assert.equal(report.duplicateBuildingCount, 0);
  assert.equal(report.invalidGeometryCount, 0);
});
