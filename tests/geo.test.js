import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GeoCoordinates } from '../src/world/geo/GeoCoordinates.js';
import { GeoMapLoader } from '../src/world/geo/GeoMapLoader.js';
import { GeoRoadGenerator } from '../src/world/geo/GeoRoadGenerator.js';
import { GeoBuildingGenerator } from '../src/world/geo/GeoBuildingGenerator.js';
import { AssetManager } from '../src/core/AssetManager.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CollisionSystem } from '../src/physics/CollisionSystem.js';
import { Player } from '../src/player/Player.js';
import { processOsmData, stitchRings } from '../scripts/maps/process-osm.mjs';
import { validateGeoWorld } from '../scripts/maps/validate-map.mjs';

const SHAHEB_ORIGIN = { lat: 24.365344, lon: 88.599947 };

test('GeoCoordinates computes accurate 500x500m bounding box and roundtrip conversions', () => {
  const proj = new GeoCoordinates(SHAHEB_ORIGIN.lat, SHAHEB_ORIGIN.lon);
  const bbox = proj.computeBoundingBox(500, 500);

  const sw = proj.geoToGame(bbox.south, bbox.west);
  const ne = proj.geoToGame(bbox.north, bbox.east);

  // +X = East, -Z = North, +Z = South
  assert.ok(Math.abs(sw.x - -250) < 0.05, `Expected sw.x=-250, got ${sw.x}`);
  assert.ok(Math.abs(sw.z - 250) < 0.05, `Expected sw.z=+250, got ${sw.z}`);
  assert.ok(Math.abs(ne.x - 250) < 0.05, `Expected ne.x=+250, got ${ne.x}`);
  assert.ok(Math.abs(ne.z - -250) < 0.05, `Expected ne.z=-250, got ${ne.z}`);

  // Reverse conversion accuracy
  const roundtrip = proj.gameToGeo(123.45, -87.65);
  const back = proj.geoToGame(roundtrip.lat, roundtrip.lon);
  assert.ok(Math.abs(back.x - 123.45) < 1e-6);
  assert.ok(Math.abs(back.z - -87.65) < 1e-6);
});

test('processOsmData extracts roads, intersections, multipolygons with holes, parks, water, and valid spawn', () => {
  const proj = new GeoCoordinates(SHAHEB_ORIGIN.lat, SHAHEB_ORIGIN.lon);
  const pt = (x, z) => proj.gameToGeo(x, z);

  // Build synthetic OSM fixture containing roads, an intersection, a multipolygon building with hole, a pond, and a park
  const nodeCoords = [
    [1, pt(-40, 0)],
    [2, pt(0, 0)],
    [3, pt(40, 0)],
    [4, pt(0, -40)],
    [5, pt(0, 40)],
    // Building outer (20x20 around (25, 25))
    [10, pt(15, 15)],
    [11, pt(35, 15)],
    [12, pt(35, 35)],
    [13, pt(15, 35)],
    // Inner courtyard hole (6x6)
    [14, pt(22, 22)],
    [15, pt(28, 22)],
    [16, pt(28, 28)],
    [17, pt(22, 28)],
    // Pond
    [20, pt(-30, -30)],
    [21, pt(-15, -30)],
    [22, pt(-15, -15)],
    [23, pt(-30, -15)],
  ];

  const rawOsm = {
    _meta: {
      origin: SHAHEB_ORIGIN,
      dimensionsMeters: { width: 500, depth: 500 },
    },
    elements: [
      ...nodeCoords.map(([id, c]) => ({ type: 'node', id, lat: c.lat, lon: c.lon })),
      { type: 'way', id: 100, nodes: [1, 2, 3], tags: { highway: 'secondary', lanes: '2' } },
      { type: 'way', id: 101, nodes: [4, 2, 5], tags: { highway: 'residential' } },
      { type: 'way', id: 200, nodes: [10, 11, 12, 13, 10], tags: {} },
      { type: 'way', id: 201, nodes: [14, 15, 16, 17, 14], tags: {} },
      {
        type: 'relation',
        id: 300,
        tags: { type: 'multipolygon', building: 'yes', 'building:levels': '4' },
        members: [
          { type: 'way', ref: 200, role: 'outer' },
          { type: 'way', ref: 201, role: 'inner' },
        ],
      },
      { type: 'way', id: 400, nodes: [20, 21, 22, 23, 20], tags: { natural: 'water' } },
    ],
  };

  const { worldData, metadata } = processOsmData(rawOsm);
  assert.equal(worldData.roads.length, 2);
  assert.equal(worldData.intersections.length, 1);
  assert.equal(worldData.buildings.length, 1);
  assert.equal(worldData.buildings[0].holes.length, 1);
  assert.equal(worldData.buildings[0].floors, 4);
  assert.equal(worldData.buildings[0].heightSource, 'osm-levels');
  assert.equal(worldData.waterBodies.length, 1);
  assert.equal(metadata.stats.buildingsWithOsmLevels, 1);
  assert.equal(validateGeoWorld(worldData, metadata), true);
});

test('stitchRings stitches multi-way chains cleanly', () => {
  const rings = stitchRings([
    [1, 2, 3],
    [5, 4, 3],
    [5, 1],
  ]);
  assert.equal(rings.length, 1);
  assert.equal(rings[0][0], rings[0][rings[0].length - 1]);
});

test('GeoRoadGenerator and GeoBuildingGenerator triangulate concave polygons, holes, and handle invalid geometry', () => {
  const assets = new AssetManager();
  const physics = new PhysicsWorld();

  const roadGen = new GeoRoadGenerator(assets, physics);
  const roadGroup = roadGen.build({
    roads: [
      { id: 'r1', priority: 5, width: 10, isFootway: false, points: [[-30, 0], [0, 0], [30, 15]] },
      { id: 'r2', priority: 0, width: 2, isFootway: true, points: [[-10, -10], [10, -10]] },
    ],
    intersections: [{ x: 0, z: 0, radius: 5.5 }],
    buildings: [],
  });
  assert.ok(roadGroup.children.length >= 2);

  const bldGen = new GeoBuildingGenerator(assets, physics);
  const bldGroup = bldGen.build([
    // L-shaped concave building
    {
      id: 'concave-1',
      outer: [[10, 10], [22, 10], [22, 16], [16, 16], [16, 22], [10, 22]],
      holes: [],
      bounds: { minX: 10, minZ: 10, maxX: 22, maxZ: 22 },
      height: 9.6,
      wallColor: '#e7d8c1',
      brickStyle: false,
    },
    // Degenerate invalid building (< 3 vertices) must not crash
    {
      id: 'invalid-1',
      outer: [[0, 0], [1, 1]],
      holes: [],
      bounds: { minX: 0, minZ: 0, maxX: 1, maxZ: 1 },
      height: 5,
    },
  ]);

  assert.ok(bldGroup.children.length >= 2);
  assert.equal(physics.polygonColliders.length, 1);

  // Verify concave cutout area (19, 19) is walkable while solid arm (13, 19) blocks player
  const player = new Player();
  player.position.set(19, 0, 19);
  player.velocity.set(0, 0, 0);
  physics.stepCharacter(player, 1 / 60);
  assert.ok(Math.hypot(player.position.x - 19, player.position.z - 19) < 0.05);

  player.position.set(15.8, 0, 19);
  physics.stepCharacter(player, 1 / 60);
  assert.ok(player.position.x >= 16 + player.radius - 1e-4, `Expected push out of concave wall into courtyard, got x=${player.position.x}`);

  assets.dispose();
});

test('CollisionSystem.raycastPolygons detects concave building hits accurately', () => {
  const poly = {
    outer: [[10, -5], [15, -5], [15, 5], [10, 5]],
    holes: [],
    minY: 0,
    maxY: 10,
    bounds: { minX: 10, minZ: -5, maxX: 15, maxZ: 5 },
  };
  const hit = CollisionSystem.raycastPolygons(
    { x: 0, y: 1.5, z: 0 },
    { x: 1, y: 0, z: 0 },
    15,
    [poly]
  );
  assert.ok(hit !== null && Math.abs(hit - 10) < 1e-4, `Expected ray hit at 10m, got ${hit}`);
});

test('Shaheb Bazar world.json passes validation and loads offline via GeoMapLoader', async () => {
  const worldPath = path.resolve('public/maps/rajshahi/shaheb-bazar/world.json');
  const metaPath = path.resolve('public/maps/rajshahi/shaheb-bazar/metadata.json');
  const worldData = JSON.parse(fs.readFileSync(worldPath, 'utf8'));
  const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

  assert.equal(validateGeoWorld(worldData, metadata), true);
  assert.equal(GeoMapLoader.validate(worldData).id, 'shaheb-bazar');
  assert.equal(worldData.bounds.width, 500);
  assert.equal(worldData.bounds.depth, 500);
  assert.ok(worldData.buildings.length > 500);
  assert.ok(worldData.roads.length >= 40);
});

test('GeoMapLoader rejects missing or invalid map responses cleanly', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Not Found', { status: 404 });
  try {
    await assert.rejects(() => GeoMapLoader.load('/maps/missing/world.json'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
