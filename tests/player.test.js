import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/player/Player.js';
import { PlayerController } from '../src/player/PlayerController.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { GAME_CONFIG } from '../src/config/game.config.js';

class MockInput {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
  }
  isKeyDown(code) {
    return this.down.has(code);
  }
  consumeKeyPress(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }
}

test('PlayerController moves at walkSpeed and runSpeed with normalized diagonals', () => {
  const player = new Player();
  const input = new MockInput();
  const physics = new PhysicsWorld();
  const ctrl = new PlayerController(player, /** @type {any} */ (input), physics);

  input.down.add('KeyW');
  input.down.add('KeyD');
  for (let i = 0; i < 90; i += 1) {
    ctrl.update(1 / 60, 0);
  }
  assert.ok(
    Math.abs(player.horizontalSpeed - GAME_CONFIG.player.walkSpeed) < 0.08,
    `Expected walk speed ~${GAME_CONFIG.player.walkSpeed}, got ${player.horizontalSpeed}`
  );

  input.down.add('ShiftLeft');
  for (let i = 0; i < 90; i += 1) {
    ctrl.update(1 / 60, 0);
  }
  assert.ok(
    Math.abs(player.horizontalSpeed - GAME_CONFIG.player.runSpeed) < 0.08,
    `Expected run speed ~${GAME_CONFIG.player.runSpeed}, got ${player.horizontalSpeed}`
  );
});

test('PlayerController moves relative to rotated cameraYaw', () => {
  const player = new Player();
  player.position.set(0, 0, 0);
  const input = new MockInput();
  const physics = new PhysicsWorld();
  const ctrl = new PlayerController(player, /** @type {any} */ (input), physics);

  // Camera yaw = PI/2 looks along -X; holding W should move toward -X
  input.down.add('KeyW');
  for (let i = 0; i < 30; i += 1) {
    ctrl.update(1 / 60, Math.PI * 0.5);
  }
  assert.ok(player.position.x < -0.5, `Expected -X motion, got x=${player.position.x}`);
  assert.ok(Math.abs(player.position.z) < 0.05, `Expected ~0 Z drift, got z=${player.position.z}`);
});

test('PlayerController jumps, lands, prevents building walk-through, and calls onResetRequested on R', () => {
  const player = new Player();
  const input = new MockInput();
  const physics = new PhysicsWorld();
  physics.addStaticBox('wall', 4, 0, 1, 10, 8, 4);

  let resetCalled = false;
  const ctrl = new PlayerController(player, /** @type {any} */ (input), physics);
  ctrl.onResetRequested = () => {
    resetCalled = true;
    player.reset();
  };

  input.pressed.add('Space');
  ctrl.update(1 / 60, 0);
  assert.equal(player.grounded, false);
  assert.ok(player.position.y > GAME_CONFIG.player.spawn.y);

  for (let i = 0; i < 90; i += 1) {
    ctrl.update(1 / 60, 0);
  }
  assert.equal(player.grounded, true);

  input.down.add('KeyW');
  for (let i = 0; i < 120; i += 1) {
    ctrl.update(1 / 60, 0);
  }
  assert.ok(player.position.z >= 4 + player.radius - 1e-4, `Penetrated wall: z=${player.position.z}`);

  input.down.clear();
  input.pressed.add('KeyR');
  ctrl.update(1 / 60, 0);
  assert.equal(resetCalled, true);
  assert.equal(player.position.x, GAME_CONFIG.player.spawn.x);
  assert.equal(player.position.z, GAME_CONFIG.player.spawn.z);
});
