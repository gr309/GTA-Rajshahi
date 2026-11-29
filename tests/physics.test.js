import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionSystem } from '../src/physics/CollisionSystem.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { Player } from '../src/player/Player.js';

test('CollisionSystem prevents circle penetration into static AABB', () => {
  const boxes = [
    { minX: 10, minY: 0, minZ: 10, maxX: 20, maxY: 6, maxZ: 20 },
  ];
  const pos = { x: 9.8, y: 0, z: 15 };
  CollisionSystem.resolveHorizontalCircleVsBoxes(pos, 0.38, 1.8, 0.22, boxes);
  assert.ok(pos.x <= 10 - 0.38 + 1e-6, `Expected x <= 9.62, got ${pos.x}`);
});

test('CollisionSystem slides smoothly around building corners without sticking', () => {
  const boxes = [
    { minX: 10, minY: 0, minZ: 10, maxX: 20, maxY: 8, maxZ: 20 },
  ];
  // Approach corner (10, 10) diagonally
  const pos = { x: 9.7, y: 0, z: 9.7 };
  CollisionSystem.resolveHorizontalCircleVsBoxes(pos, 0.38, 1.8, 0.22, boxes);
  const dx = Math.max(0, 10 - pos.x);
  const dz = Math.max(0, 10 - pos.z);
  const dist = Math.hypot(dx, dz);
  assert.ok(dist >= 0.38 - 1e-5, `Corner penetration occurred: dist=${dist}`);
});

test('CollisionSystem permits walking through narrow 1.4m passage without wedging', () => {
  const physics = new PhysicsWorld();
  // Two buildings separated by 1.4m gap along X: [-10..-0.7] and [0.7..10]
  physics.addStaticBox('left', -10, 0, -5, -0.7, 6, 5);
  physics.addStaticBox('right', 0.7, 0, -5, 10, 6, 5);

  const player = new Player();
  player.position.set(0.15, 0, 6);
  player.velocity.set(0, 0, -4.0);

  for (let i = 0; i < 120; i += 1) {
    physics.stepCharacter(player, 1 / 60);
  }
  assert.ok(player.position.z < -1.0, `Player stuck in narrow passage: z=${player.position.z}`);
});

test('CollisionSystem allows stepping onto low curb/footpath without wall block', () => {
  const physics = new PhysicsWorld();
  physics.addSupportBox(-10, 0, -10, 10, 0.14, 0);

  const player = new Player();
  player.position.set(0, 0, 2);
  player.velocity.set(0, 0, -2.5);

  for (let i = 0; i < 60; i += 1) {
    physics.stepCharacter(player, 1 / 60);
  }
  assert.ok(player.position.z < -0.5, 'Player blocked by 0.14m curb');
  assert.ok(Math.abs(player.position.y - 0.14) < 1e-5, `Expected y=0.14, got ${player.position.y}`);
});

test('Jumping near building wall never sticks or climbs onto roof', () => {
  const physics = new PhysicsWorld();
  physics.addStaticBox('wall', 5, 0, 5, 15, 6, 15);

  const player = new Player();
  player.position.set(4.5, 0, 10);
  player.velocity.set(3.0, 7.4, 0); // Jump toward wall
  player.grounded = false;

  for (let i = 0; i < 90; i += 1) {
    physics.stepCharacter(player, 1 / 60);
  }
  assert.ok(player.position.x <= 5 - player.radius + 1e-5, `Penetrated wall while jumping: x=${player.position.x}`);
  assert.equal(player.grounded, true);
  assert.ok(Math.abs(player.position.y) < 1e-5);
});

test('CollisionSystem.clampToBounds enforces bounds even alongside boundary obstacle', () => {
  const boxes = [
    { minX: 95, minY: 0, minZ: -5, maxX: 100, maxY: 4, maxZ: 5 },
  ];
  const pos = { x: 95.2, y: 0, z: 0 };
  CollisionSystem.resolveHorizontalCircleVsBoxes(pos, 0.38, 1.8, 0.22, boxes, 98.5);
  assert.ok(pos.x <= 95 - 0.38 + 1e-5, `Expected push outside obstacle inside bounds, got x=${pos.x}`);
  assert.ok(pos.x >= -98.5 && pos.x <= 98.5);

  const far = { x: 120, y: 0, z: -120 };
  CollisionSystem.resolveHorizontalCircleVsBoxes(far, 0.38, 1.8, 0.22, boxes, 98.5);
  assert.equal(far.x, 98.5);
  assert.equal(far.z, -98.5);
});

test('PhysicsWorld ignores non-camera-blocking props in raycastStatic', () => {
  const physics = new PhysicsWorld();
  physics.addStaticBox('pole', 3, 0, -0.2, 3.2, 6, 0.2, { blocksCamera: false });
  physics.addStaticBox('building', 5, 0, -2, 8, 6, 2, { blocksCamera: true });

  const hit = physics.raycastStatic({ x: 0, y: 1.5, z: 0 }, { x: 1, y: 0, z: 0 }, 8);
  assert.ok(hit !== null && Math.abs(hit - 5) < 1e-5, `Expected hit at building (5m), got ${hit}`);
});

test('PhysicsWorld produces consistent fall & displacement across 20 FPS, 60 FPS, and 120 FPS', () => {
  const runAtFps = (fps) => {
    const physics = new PhysicsWorld();
    const player = new Player();
    player.position.set(0, 0, 0);
    player.velocity.set(5.5, 7.4, 0);
    player.grounded = false;
    const steps = Math.round(fps * 1.0); // 1.0 second
    for (let i = 0; i < steps; i += 1) {
      physics.stepCharacter(player, 1 / fps);
    }
    return { x: player.position.x, y: player.position.y, grounded: player.grounded };
  };

  const r20 = runAtFps(20);
  const r60 = runAtFps(60);
  const r120 = runAtFps(120);

  assert.ok(Math.abs(r20.x - r60.x) < 0.05);
  assert.ok(Math.abs(r60.x - r120.x) < 0.05);
  assert.equal(r20.grounded, true);
  assert.equal(r60.grounded, true);
  assert.equal(r120.grounded, true);
});
