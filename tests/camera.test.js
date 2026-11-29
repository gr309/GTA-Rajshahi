import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ThirdPersonCamera } from '../src/camera/ThirdPersonCamera.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { GAME_CONFIG } from '../src/config/game.config.js';

class MockCameraInput {
  constructor(dx = 0, dy = 0, wheel = 0) {
    this.dx = dx;
    this.dy = dy;
    this.wheel = wheel;
  }
  consumeMouseDelta(out) {
    out.x = this.dx;
    out.y = this.dy;
    this.dx = 0;
    this.dy = 0;
  }
  consumeWheelDelta() {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }
}

test('ThirdPersonCamera clamps vertical pitch and orbits horizontally', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.15, 360);
  const tpc = new ThirdPersonCamera(cam);
  const target = new THREE.Vector3(0, 0, 0);

  const startYaw = tpc.yaw;
  tpc.update(1 / 60, target, /** @type {any} */ (new MockCameraInput(100, 10000)));
  assert.ok(tpc.yaw < startYaw);
  assert.equal(tpc.pitch, GAME_CONFIG.camera.pitchMax);

  tpc.update(1 / 60, target, /** @type {any} */ (new MockCameraInput(0, -20000)));
  assert.equal(tpc.pitch, GAME_CONFIG.camera.pitchMin);
});

test('ThirdPersonCamera pulls in near building walls and corners via multi-ray check', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.15, 360);
  const physics = new PhysicsWorld();
  // Building wall just 1.8m behind player (+Z when yaw=0)
  physics.addStaticBox('wall', -5, 0, 1.8, 5, 8, 6, { blocksCamera: true });

  const tpc = new ThirdPersonCamera(cam, physics);
  tpc.yaw = 0;
  tpc.pitch = 0.1;

  const target = new THREE.Vector3(0, 0, 0);
  const input = new MockCameraInput();

  for (let i = 0; i < 60; i += 1) {
    tpc.update(1 / 60, target, /** @type {any} */ (input));
  }

  assert.ok(cam.position.z < 1.8, `Camera clipped into building wall: z=${cam.position.z}`);
});

test('ThirdPersonCamera stays above ground when looking sharply upward', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.15, 360);
  const tpc = new ThirdPersonCamera(cam);
  tpc.pitch = GAME_CONFIG.camera.pitchMin;
  tpc.update(1 / 60, new THREE.Vector3(0, 0, 0), /** @type {any} */ (new MockCameraInput()));
  assert.ok(cam.position.y >= 0.38 - 1e-5, `Camera went underground: y=${cam.position.y}`);
});
