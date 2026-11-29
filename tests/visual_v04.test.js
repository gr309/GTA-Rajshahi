import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BuildingHeightEstimator } from '../src/world/geo/BuildingHeightEstimator.js';
import { LandmarkLoader } from '../src/world/geo/LandmarkLoader.js';
import { SHOP_CATALOG, ShopfrontAtlas } from '../src/world/geo/ShopfrontAtlas.js';
import { GeoBuildingGenerator } from '../src/world/geo/GeoBuildingGenerator.js';
import { GeoEnvironmentGenerator } from '../src/world/geo/GeoEnvironmentGenerator.js';
import { Minimap } from '../src/ui/Minimap.js';
import { AssetManager } from '../src/core/AssetManager.js';

const overridesPath = path.resolve('public/maps/rajshahi/shaheb-bazar/visual-overrides.json');
const overridesJson = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));

test('BuildingHeightEstimator produces deterministic, smoothed heights and L1/L2/L3 tiers', () => {
  const roads = [
    { id: 'r1', priority: 5, width: 12, isFootway: false, points: [[-100, 0], [100, 0]] },
  ];
  const buildings = [
    {
      id: 'b-roadside',
      osmId: 101,
      outer: [[0, 10], [12, 10], [12, 20], [0, 20]],
      bounds: { minX: 0, minZ: 10, maxX: 12, maxZ: 20 },
      area: 120,
    },
    {
      id: 'b-far',
      osmId: 102,
      outer: [[200, 200], [208, 200], [208, 206], [200, 206]],
      bounds: { minX: 200, minZ: 200, maxX: 208, maxZ: 206 },
      area: 48,
    },
    {
      id: 'b-landmark',
      osmId: 103,
      outer: [[30, 12], [44, 12], [44, 24], [30, 24]],
      bounds: { minX: 30, minZ: 12, maxX: 44, maxZ: 24 },
      area: 168,
    },
  ];

  const run1 = BuildingHeightEstimator.enrichBuildings(buildings, roads, {
    heightOverrides: { 'b-far': 9.6 },
    landmarks: [{ id: 'b-landmark' }],
  });
  const run2 = BuildingHeightEstimator.enrichBuildings(buildings, roads, {
    heightOverrides: { 'b-far': 9.6 },
    landmarks: [{ id: 'b-landmark' }],
  });

  assert.deepEqual(run1, run2);
  assert.equal(run1[0].detailTier, 'L2');
  assert.equal(run1[0].isCommercialFront, true);
  assert.equal(run1[0].heightMeasured, false);
  assert.equal(run1[1].detailTier, 'L1');
  assert.equal(run1[1].height, 9.6);
  assert.equal(run1[1].heightSource, 'manual-override');
  assert.equal(run1[2].detailTier, 'L3');
});

test('GeoBuildingGenerator.findPrimaryFacadeEdge computes exact outward normal for CCW ring', () => {
  // CCW square in XZ: area > 0, longest edge on bottom (0,0)->(10,0) with outward normal (0, -1)
  const edge = GeoBuildingGenerator.findPrimaryFacadeEdge([
    [0, 0],
    [10, 0],
    [10, 6],
    [0, 6],
  ]);
  assert.ok(edge);
  assert.equal(edge.len, 10);
  assert.ok(Math.abs(edge.nx) < 1e-6);
  assert.ok(Math.abs(edge.nz - -1) < 1e-6);
});

test('ShopfrontAtlas contains valid Bengali Unicode entries and bounded UV rects', () => {
  assert.equal(SHOP_CATALOG.length, 16);
  for (let i = 0; i < SHOP_CATALOG.length; i += 1) {
    assert.ok(/[\u0980-\u09FF]/.test(SHOP_CATALOG[i].bn), `Shop ${i} missing Bengali script`);
    const uv = ShopfrontAtlas.getUvRect(i);
    assert.ok(uv.u0 >= 0 && uv.u1 <= 1 && uv.u0 < uv.u1);
    assert.ok(uv.v0 >= 0 && uv.v1 <= 1 && uv.v0 < uv.v1);
  }
});

test('GeoEnvironmentGenerator._isSpotClear rejects roads, buildings, and water bodies', () => {
  const assets = new AssetManager();
  const env = new GeoEnvironmentGenerator(assets);
  const buildings = [
    {
      outer: [[10, 10], [20, 10], [20, 20], [10, 20]],
      bounds: { minX: 10, minZ: 10, maxX: 20, maxZ: 20 },
    },
  ];
  const water = [
    {
      outer: [[-30, -30], [-10, -30], [-10, -10], [-30, -10]],
      bounds: { minX: -30, minZ: -30, maxX: -10, maxZ: -10 },
    },
  ];
  const roads = [
    { width: 10, points: [[-50, 0], [50, 0]] },
  ];

  assert.equal(env._isSpotClear(15, 15, buildings, water, roads), false);
  assert.equal(env._isSpotClear(-20, -20, buildings, water, roads), false);
  assert.equal(env._isSpotClear(0, 2, buildings, water, roads), false);
  assert.equal(env._isSpotClear(30, 30, buildings, water, roads), true);
  assets.dispose();
});

test('LandmarkLoader validates visual-overrides.json and falls back gracefully on missing GLB', async () => {
  const validated = LandmarkLoader.validateOverrides(overridesJson);
  assert.ok(validated.landmarks.length >= 2);

  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    const loaded = await LandmarkLoader.loadCustomLandmarkModels([
      { id: 'test-lm', modelUrl: '/assets/landmarks/nonexistent.glb' },
    ]);
    assert.equal(loaded.size, 0);
  } finally {
    console.warn = originalWarn;
  }
});

test('Minimap.worldToMinimapPixel converts world coordinates accurately', () => {
  const tl = Minimap.worldToMinimapPixel(-250, -250, 500, 500, 500);
  const center = Minimap.worldToMinimapPixel(0, 0, 500, 500, 500);
  const br = Minimap.worldToMinimapPixel(250, 250, 500, 500, 500);

  assert.equal(tl.px, 0);
  assert.equal(tl.py, 0);
  assert.equal(center.px, 250);
  assert.equal(center.py, 250);
  assert.equal(br.px, 500);
  assert.equal(br.py, 500);
});
