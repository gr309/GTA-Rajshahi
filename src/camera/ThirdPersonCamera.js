import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * GTA-inspired smooth third-person orbit camera with clamped pitch,
 * exponential target following, scroll-wheel distance control, and
 * multi-ray near-plane collision pull-in against buildings.
 */
export class ThirdPersonCamera {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} [physics]
   */
  constructor(camera, physics = null) {
    this.camera = camera;
    this.physics = physics;

    const cfg = GAME_CONFIG.camera;
    this.yaw = cfg.initialYaw;
    this.pitch = cfg.initialPitch;
    this.targetDistance = cfg.distance;
    this.currentDistance = cfg.distance;

    this._mouseDelta = { x: 0, y: 0 };
    this._smoothTarget = new THREE.Vector3();
    this._desiredTarget = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._rayOrigin = new THREE.Vector3();
    this._desiredCamPos = new THREE.Vector3();
    this._initialized = false;
  }

  /** Reset camera orientation and distance behind default spawn. */
  reset() {
    const cfg = GAME_CONFIG.camera;
    this.yaw = cfg.initialYaw;
    this.pitch = cfg.initialPitch;
    this.targetDistance = cfg.distance;
    this.currentDistance = cfg.distance;
    this._initialized = false;
  }

  /**
   * Update camera orbit angles, target follow, and multi-ray collision avoidance.
   * @param {number} dt
   * @param {THREE.Vector3} targetPosition
   * @param {import('../input/InputManager.js').InputManager} input
   */
  update(dt, targetPosition, input) {
    const cfg = GAME_CONFIG.camera;

    input.consumeMouseDelta(this._mouseDelta);
    this.yaw -= this._mouseDelta.x * cfg.sensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + this._mouseDelta.y * cfg.sensitivity,
      cfg.pitchMin,
      cfg.pitchMax
    );

    const wheel = input.consumeWheelDelta();
    if (wheel !== 0) {
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + wheel * 0.003,
        3.0,
        7.2
      );
    }

    // Shoulder-offset pivot slightly above character chest/head
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this._desiredTarget.set(
      targetPosition.x + rightX * cfg.shoulderOffset,
      targetPosition.y + cfg.targetHeight,
      targetPosition.z + rightZ * cfg.shoulderOffset
    );

    if (!this._initialized) {
      this._smoothTarget.copy(this._desiredTarget);
      this._initialized = true;
    } else {
      const followBlend = 1 - Math.exp(-cfg.followLerp * dt);
      this._smoothTarget.lerp(this._desiredTarget, followBlend);
    }

    // Spherical offset direction from target to camera
    const cosPitch = Math.cos(this.pitch);
    this._rayDir.set(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch
    );

    // Multi-ray whisker check around camera frustum center to prevent corner clipping
    let allowedDist = this.targetDistance;
    if (this.physics) {
      const probeLen = this.targetDistance + cfg.collisionMargin;
      const centerHit = this.physics.raycastStatic(this._smoothTarget, this._rayDir, probeLen);
      if (centerHit !== null) {
        allowedDist = Math.min(allowedDist, Math.max(cfg.minDistance, centerHit - cfg.collisionMargin));
      }

      const sideOffset = 0.24;
      for (const s of [-1, 1]) {
        this._rayOrigin.set(
          this._smoothTarget.x + rightX * sideOffset * s,
          this._smoothTarget.y,
          this._smoothTarget.z + rightZ * sideOffset * s
        );
        const sideHit = this.physics.raycastStatic(this._rayOrigin, this._rayDir, probeLen);
        if (sideHit !== null) {
          allowedDist = Math.min(allowedDist, Math.max(cfg.minDistance, sideHit - cfg.collisionMargin));
        }
      }
    }

    // Pull in fast if occluded, ease out smoothly when clear
    const distRate =
      allowedDist < this.currentDistance ? cfg.collisionLerp : cfg.collisionLerp * 0.4;
    const distBlend = 1 - Math.exp(-distRate * dt);
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      allowedDist,
      distBlend
    );

    this._desiredCamPos
      .copy(this._smoothTarget)
      .addScaledVector(this._rayDir, this.currentDistance);

    // Never clip below ground level
    if (this._desiredCamPos.y < 0.38) {
      this._desiredCamPos.y = 0.38;
    }

    this.camera.position.copy(this._desiredCamPos);
    this.camera.lookAt(this._smoothTarget);
  }
}
