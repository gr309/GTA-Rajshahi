import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MapLoader } from '../src/world/MapLoader.js';

const mapPath = path.resolve('public/maps/neighborhood-v1.json');
const mapData = JSON.parse(fs.readFileSync(mapPath, 'utf8'));

test('neighborhood-v1.json passes MapLoader schema validation', () => {
  const validated = MapLoader.validate(mapData);
  assert.equal(validated.bounds.width, 200);
  assert.equal(validated.bounds.depth, 200);
  assert.ok(validated.buildings.length >= 10 && validated.buildings.length <= 15);
});

test('all buildings stay within 200x200 bounds and do not overlap roads or each other', () => {
  const halfW = mapData.bounds.width * 0.5;
  const halfD = mapData.bounds.depth * 0.5;

  const boxes = mapData.buildings.map((b) => ({
    id: b.id,
    minX: b.x - b.width * 0.5,
    maxX: b.x + b.width * 0.5,
    minZ: b.z - b.depth * 0.5,
    maxZ: b.z + b.depth * 0.5,
  }));

  for (const box of boxes) {
    assert.ok(box.minX > -halfW + 1, `${box.id} exceeds -X bound`);
    assert.ok(box.maxX < halfW - 1, `${box.id} exceeds +X bound`);
    assert.ok(box.minZ > -halfD + 1, `${box.id} exceeds -Z bound`);
    assert.ok(box.maxZ < halfD - 1, `${box.id} exceeds +Z bound`);

    for (const road of mapData.roads) {
      const corridorHalf = road.width * 0.5 + (road.footpathWidth ?? 2);
      if (road.axis === 'x') {
        const rMinZ = road.position - corridorHalf;
        const rMaxZ = road.position + corridorHalf;
        const overlaps =
          box.maxX > road.start &&
          box.minX < road.end &&
          box.maxZ > rMinZ &&
          box.minZ < rMaxZ;
        assert.equal(overlaps, false, `${box.id} overlaps road ${road.id}`);
      } else {
        const rMinX = road.position - corridorHalf;
        const rMaxX = road.position + corridorHalf;
        const overlaps =
          box.maxZ > road.start &&
          box.minZ < road.end &&
          box.maxX > rMinX &&
          box.minX < rMaxX;
        assert.equal(overlaps, false, `${box.id} overlaps road ${road.id}`);
      }
    }
  }

  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const overlaps =
        a.maxX > b.minX && a.minX < b.maxX && a.maxZ > b.minZ && a.minZ < b.maxZ;
      assert.equal(overlaps, false, `${a.id} overlaps ${b.id}`);
    }
  }
});

test('trees, benches, and road signs do not sit inside buildings or asphalt roadways', () => {
  const buildingBoxes = mapData.buildings.map((b) => ({
    id: b.id,
    minX: b.x - b.width * 0.5,
    maxX: b.x + b.width * 0.5,
    minZ: b.z - b.depth * 0.5,
    maxZ: b.z + b.depth * 0.5,
  }));

  const checkPoint = (x, z, label) => {
    for (const b of buildingBoxes) {
      const inside = x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
      assert.equal(inside, false, `${label} (${x},${z}) is inside ${b.id}`);
    }
    for (const r of mapData.roads) {
      const halfRoad = r.width * 0.5;
      const onAsphalt =
        r.axis === 'x'
          ? x >= r.start && x <= r.end && Math.abs(z - r.position) < halfRoad
          : z >= r.start && z <= r.end && Math.abs(x - r.position) < halfRoad;
      assert.equal(onAsphalt, false, `${label} (${x},${z}) is on asphalt of ${r.id}`);
    }
  };

  mapData.trees.forEach((t, i) => checkPoint(t.x, t.z, `tree-${i}`));
  mapData.benches.forEach((b, i) => checkPoint(b.x, b.z, `bench-${i}`));
  mapData.roadSigns.forEach((s, i) => checkPoint(s.x, s.z, `roadSign-${i}`));
});
