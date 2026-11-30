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
    /** @type {import('../health/StaminaManager.js').StaminaManager | null} */
    this.stamina = null;
    /** @type {((impactSpeedMs: number) => void) | null} */
    this.onLandingImpact = null;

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

    const isDown = (action, code) =>
      typeof this.input.isActionDown === 'function' ? this.input.isActionDown(action) : this.input.isKeyDown(code);
    const consume = (action, code) =>
      typeof this.input.consumeActionPress === 'function' ? this.input.consumeActionPress(action) : this.input.consumeKeyPress(code);

    if (consume('reload', 'KeyR')) {
      if (this.onResetRequested) this.onResetRequested();
      else this.player.reset();
      return;
    }

    let forwardInput = 0;
    let rightInput = 0;
    if (isDown('moveForward', 'KeyW')) forwardInput += 1;
    if (isDown('moveBackward', 'KeyS')) forwardInput -= 1;
    if (isDown('moveRight', 'KeyD')) rightInput += 1;
    if (isDown('moveLeft', 'KeyA')) rightInput -= 1;

    const hasMoveInput = forwardInput !== 0 || rightInput !== 0;
    const wantRun = typeof this.input.isActionDown === 'function'
      ? this.input.isActionDown('sprint')
      : (this.input.isKeyDown('ShiftLeft') || this.input.isKeyDown('ShiftRight'));
    const canSprint = !this.stamina || this.stamina.canSprint();
    this.player.isRunning = wantRun && hasMoveInput && canSprint;
    this.stamina?.update(dt, this.player.isRunning);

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
    const jumpPressed = typeof this.input.consumeActionPress === 'function'
      ? this.input.consumeActionPress('jump')
      : this.input.consumeKeyPress('Space');
    if (jumpPressed && (this.player.grounded || this._coyoteTimer > 0)) {
      if (!this.stamina || this.stamina.canPerform(12)) {
        this.stamina?.consume(12);
        this.player.velocity.y = cfg.jumpSpeed;
        this.player.grounded = false;
        this._coyoteTimer = 0;
      }
    }

    // Smooth character rotation toward movement vector
    if (hasMoveInput) {
      const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z);
      const diff = shortestAngleDiff(this.player.yaw, targetYaw);
      const rotBlend = 1 - Math.exp(-cfg.turnSpeed * dt);
      this.player.yaw += diff * rotBlend;
    }

    const wasGrounded = this.player.grounded;
    const preVy = this.player.velocity.y;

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

    if (!wasGrounded && this.player.grounded && preVy < 0) {
      this.onLandingImpact?.(Math.abs(preVy));
    }

    this.player.horizontalSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    this.player.syncTransform();
  }
}
