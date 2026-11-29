import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

export const VEHICLE_CAMERA_MODES = /** @type {const} */ (['Chase', 'Near', 'Driver']);

function wrapAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

/**
 * Multi-mode vehicle camera supporting smooth Chase, Near chase, and Driver viewpoints,
 * auto-follow yaw recovery, mouse orbit override, dynamic speed pullback, and
 * multi-ray building collision prevention.
 */
export class VehicleCamera {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} [physics]
   */
  constructor(camera, physics = null) {
    this.camera = camera;
    this.physics = physics;

    this.modeIndex = 0;
    this.yaw = Math.PI;
    this.pitch = 0.22;
    this.currentDistance = 5.0;

    this._mouseIdleTimer = 1.0;
    this._mouseDelta = { x: 0, y: 0 };
    this._smoothTarget = new THREE.Vector3();
    this._desiredTarget = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._rayOrigin = new THREE.Vector3();
    this._desiredCamPos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();
    this._initialized = false;
  }

  get modeName() {
    return VEHICLE_CAMERA_MODES[this.modeIndex];
  }

  /** Cycle through Chase -> Near -> Driver modes cleanly. */
  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % VEHICLE_CAMERA_MODES.length;
    return this.modeName;
  }

  /** Align camera smoothly behind the vehicle upon boarding. */
  reset(vehicle = null) {
    this.modeIndex = 0;
    this.pitch = 0.22;
    this._mouseIdleTimer = 1.0;
    if (vehicle) {
      this.yaw = vehicle.yaw + Math.PI;
      this.currentDistance = vehicle.config.camera?.chaseDistance ?? 5.0;
    } else {
      this.yaw = Math.PI;
      this.currentDistance = 5.0;
    }
    this._initialized = false;
  }

  /**
   * Step camera transform for the active driven vehicle.
   * @param {number} dt
   * @param {import('../vehicles/Vehicle.js').Vehicle} vehicle
   * @param {import('../input/InputManager.js').InputManager} input
   */
  update(dt, vehicle, input) {
    const camCfg = GAME_CONFIG.camera;
    const vCam = vehicle.config.camera ?? {};

    input.consumeMouseDelta(this._mouseDelta);
    const hasMouseInput =
      Math.abs(this._mouseDelta.x) > 0.01 || Math.abs(this._mouseDelta.y) > 0.01;

    if (hasMouseInput) {
      this.yaw -= this._mouseDelta.x * camCfg.sensitivity;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch + this._mouseDelta.y * camCfg.sensitivity,
        -0.18,
        0.92
      );
      this._mouseIdleTimer = 0;
    } else {
      this._mouseIdleTimer += dt;
    }

    const mode = this.modeName;
    const speedRatio = Math.min(
      1,
      Math.abs(vehicle.speedKmh) / Math.max(1, vehicle.config.maxSpeedKmh ?? 60)
    );

    if (mode === 'Driver') {
      const off = vCam.driverOffset ?? { x: 0, y: 1.32, z: 0.35 };
      const sinY = Math.sin(vehicle.yaw);
      const cosY = Math.cos(vehicle.yaw);
      const rightX = cosY;
      const rightZ = -sinY;

      this._desiredCamPos.set(
        vehicle.position.x + sinY * off.z + rightX * off.x,
        vehicle.position.y + off.y,
        vehicle.position.z + cosY * off.z + rightZ * off.x
      );

      // Gentle auto-center toward forward direction unless looking sideways
      const desiredViewYaw = vehicle.yaw;
      if (this._mouseIdleTimer > 0.6) {
        const currentViewYaw = this.yaw - Math.PI;
        const delta = wrapAngle(desiredViewYaw - currentViewYaw);
        const recentered = currentViewYaw + delta * (1 - Math.exp(-3.5 * dt));
        this.yaw = recentered + Math.PI;
      }

      const lookYaw = this.yaw - Math.PI;
      const lookPitch = THREE.MathUtils.clamp(-this.pitch * 0.45, -0.35, 0.4);
      this._lookTarget.set(
        this._desiredCamPos.x + Math.sin(lookYaw) * Math.cos(lookPitch) * 18,
        this._desiredCamPos.y + Math.sin(lookPitch) * 18,
        this._desiredCamPos.z + Math.cos(lookYaw) * Math.cos(lookPitch) * 18
      );

      this.camera.position.copy(this._desiredCamPos);
      this.camera.lookAt(this._lookTarget);
      return;
    }

    // Smooth auto-follow yaw behind vehicle when moving and mouse is idle
    const desiredBehindYaw =
      vehicle.forwardSpeed >= -0.8 ? vehicle.yaw + Math.PI : vehicle.yaw;
    if (this._mouseIdleTimer > 0.55 && Math.abs(vehicle.forwardSpeed) > 0.9) {
      const diff = wrapAngle(desiredBehindYaw - this.yaw);
      const autoFollowRate = 2.6 + speedRatio * 2.4;
      this.yaw += diff * (1 - Math.exp(-autoFollowRate * dt));
    }

    const baseDist =
      mode === 'Near'
        ? (vCam.nearDistance ?? 3.6)
        : (vCam.chaseDistance ?? 5.4) + speedRatio * 0.9;
    const targetHeight =
      mode === 'Near' ? (vCam.nearHeight ?? 1.65) : (vCam.chaseHeight ?? 2.05);

    this._desiredTarget.set(
      vehicle.position.x,
      vehicle.position.y + targetHeight * 0.62,
      vehicle.position.z
    );

    if (!this._initialized) {
      this._smoothTarget.copy(this._desiredTarget);
      this._initialized = true;
    } else {
      const targetBlend = 1 - Math.exp(-16 * dt);
      this._smoothTarget.lerp(this._desiredTarget, targetBlend);
    }

    const cosPitch = Math.cos(this.pitch);
    this._rayDir.set(
      Math.sin(this.yaw) * cosPitch,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cosPitch
    );

    let allowedDist = baseDist;
    if (this.physics) {
      const probeLen = baseDist + 0.3;
      const centerHit = this.physics.raycastStatic(this._smoothTarget, this._rayDir, probeLen);
      if (centerHit !== null) {
        allowedDist = Math.min(allowedDist, Math.max(1.4, centerHit - 0.3));
      }
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      for (const s of [-1, 1]) {
        this._rayOrigin.set(
          this._smoothTarget.x + rightX * 0.32 * s,
          this._smoothTarget.y,
          this._smoothTarget.z + rightZ * 0.32 * s
        );
        const sideHit = this.physics.raycastStatic(this._rayOrigin, this._rayDir, probeLen);
        if (sideHit !== null) {
          allowedDist = Math.min(allowedDist, Math.max(1.4, sideHit - 0.3));
        }
      }
    }

    const distRate = allowedDist < this.currentDistance ? 20 : 8;
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      allowedDist,
      1 - Math.exp(-distRate * dt)
    );

    this._desiredCamPos
      .copy(this._smoothTarget)
      .addScaledVector(this._rayDir, this.currentDistance);
    this._desiredCamPos.y = Math.max(
      this._desiredCamPos.y,
      vehicle.position.y + 0.55
    );

    this.camera.position.copy(this._desiredCamPos);
    this.camera.lookAt(
      this._smoothTarget.x,
      this._smoothTarget.y + targetHeight * 0.2,
      this._smoothTarget.z
    );
  }
}
