import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Shortest angular distance in [-PI, PI].
 * @param {number} from
 * @param {number} to
 * @returns {number}
 */
function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Controls character movement relative to camera heading, including
 * walking, running, jumping, acceleration/deceleration, and facing rotation.
 */
export class PlayerController {
  /**
   * @param {import('./Player.js').Player} player
   * @param {import('../input/InputManager.js').InputManager} input
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(player, input, physics = null) {
    this.player = player;
    this.input = input;
    this.physics = physics;

    /** @type {(() => void) | null} */
    this.onResetRequested = null;

    this._coyoteTimer = 0;

    // Pre-allocated scratch vectors to avoid per-frame GC allocations
    this._moveDir = new THREE.Vector3();
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
  }

  /**
   * Update character velocity, rotation, and physics integration.
   * @param {number} dt
   * @param {number} cameraYaw
   */
  update(dt, cameraYaw) {
    const cfg = GAME_CONFIG.player;

    if (this.input.consumeKeyPress('KeyR')) {
      if (this.onResetRequested) this.onResetRequested();
      else this.player.reset();
      return;
    }

    let forwardInput = 0;
    let rightInput = 0;
    if (this.input.isKeyDown('KeyW')) forwardInput += 1;
    if (this.input.isKeyDown('KeyS')) forwardInput -= 1;
    if (this.input.isKeyDown('KeyD')) rightInput += 1;
    if (this.input.isKeyDown('KeyA')) rightInput -= 1;

    const hasMoveInput = forwardInput !== 0 || rightInput !== 0;
    const wantRun = this.input.isKeyDown('ShiftLeft') || this.input.isKeyDown('ShiftRight');
    this.player.isRunning = wantRun && hasMoveInput;

    // Camera-relative horizontal basis vectors
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    this._forward.set(-sinY, 0, -cosY);
    this._right.set(cosY, 0, -sinY);

    this._moveDir.set(0, 0, 0);
    if (hasMoveInput) {
      this._moveDir
        .addScaledVector(this._forward, forwardInput)
        .addScaledVector(this._right, rightInput)
        .normalize();
    }

    const targetSpeed = this.player.isRunning ? cfg.runSpeed : cfg.walkSpeed;
    const targetVx = this._moveDir.x * targetSpeed;
    const targetVz = this._moveDir.z * targetSpeed;

    const rateBase = hasMoveInput ? cfg.acceleration : cfg.deceleration;
    const rate = this.player.grounded ? rateBase : rateBase * cfg.airControl;
    const blend = 1 - Math.exp(-rate * dt);

    this.player.velocity.x = THREE.MathUtils.lerp(this.player.velocity.x, targetVx, blend);
    this.player.velocity.z = THREE.MathUtils.lerp(this.player.velocity.z, targetVz, blend);

    // Snap tiny residual velocity to zero
    if (!hasMoveInput && Math.hypot(this.player.velocity.x, this.player.velocity.z) < 0.03) {
      this.player.velocity.x = 0;
      this.player.velocity.z = 0;
    }

    if (this.player.grounded) {
      this._coyoteTimer = 0.12;
    } else {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    // Jump when grounded or within brief curb step-down coyote window
    if (this.input.consumeKeyPress('Space') && (this.player.grounded || this._coyoteTimer > 0)) {
      this.player.velocity.y = cfg.jumpSpeed;
      this.player.grounded = false;
      this._coyoteTimer = 0;
    }

    // Smooth character rotation toward movement vector
    if (hasMoveInput) {
      const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z);
      const diff = shortestAngleDiff(this.player.yaw, targetYaw);
      const rotBlend = 1 - Math.exp(-cfg.turnSpeed * dt);
      this.player.yaw += diff * rotBlend;
    }

    // Integrate physics & collisions
    if (this.physics) {
      this.physics.stepCharacter(this.player, dt);
    } else {
      // Fallback ground integration prior to Milestone 4 PhysicsWorld hookup
      this.player.velocity.y += GAME_CONFIG.physics.gravity * dt;
      this.player.position.addScaledVector(this.player.velocity, dt);
      if (this.player.position.y <= 0) {
        this.player.position.y = 0;
        this.player.velocity.y = 0;
        this.player.grounded = true;
      }
    }

    this.player.horizontalSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    this.player.syncTransform();
  }
}
