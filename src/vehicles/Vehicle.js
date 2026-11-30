import * as THREE from 'three';
import { VehicleCondition } from './VehicleCondition.js';
import { VehicleFuel } from './FuelManager.js';

/**
 * Base vehicle entity managing physical simulation state, visual model assembly,
 * oriented collision footprint, wheel/steering/light animations, and driver attachment.
 */
export class Vehicle {
  /**
   * @param {string} instanceId
   * @param {object} config
   * @param {{ x: number, y: number, z: number, yaw: number }} spawn
   * @param {import('../core/AssetManager.js').AssetManager | null} [assets]
   */
  constructor(instanceId, config, spawn, assets = null) {
    this.id = instanceId;
    this.config = config;
    this.assets = assets;

    this.dimensions = { ...config.dimensions };
    this.wheelRadius = config.wheelRadius ?? 0.3;
    this.wheelbase = config.wheelbase ?? 2.0;

    this.spawn = {
      x: spawn.x,
      y: spawn.y ?? 0,
      z: spawn.z,
      yaw: spawn.yaw ?? 0,
    };

    this.position = new THREE.Vector3(this.spawn.x, this.spawn.y, this.spawn.z);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.yaw = this.spawn.yaw;

    this.forwardSpeed = 0; // m/s signed (+forward, -reverse)
    this.lateralSpeed = 0; // m/s
    this.steerAngle = 0;   // rad
    this.leanAngle = 0;    // rad (for motorcycle)
    this.pitchAngle = 0;   // rad (acceleration squat / brake dive)
    this.wheelSpin = 0;    // rad cumulative

    this.isBraking = false;
    this.isReversing = false;
    this.isHandbraking = false;
    this.throttleInput = 0;

    /** @type {import('../player/Player.js').Player | null} */
    this.driver = null;
    this.ownership = spawn.ownership ?? 'PUBLIC_AVAILABLE';
    this.condition = new VehicleCondition(this.id);
    this.fuel = new VehicleFuel(this.config);
    this.isFallback = true;

    this.group = new THREE.Group();
    this.group.name = `Vehicle_${instanceId}`;

    this.bodyPivot = new THREE.Group();
    this.bodyPivot.name = 'VehicleBodyPivot';
    this.group.add(this.bodyPivot);

    this.seatAnchor = new THREE.Group();
    this.seatAnchor.name = 'DriverSeatAnchor';
    const seat = config.driverSeat ?? { x: 0, y: 0.48, z: 0.2 };
    this.seatAnchor.position.set(seat.x, seat.y, seat.z);
    this.bodyPivot.add(this.seatAnchor);

    // Visual animation hooks populated by procedural builders or GLB rig mapping
    /** @type {THREE.Object3D[]} */
    this.wheelMeshes = [];
    /** @type {THREE.Object3D[]} */
    this.frontSteerPivots = [];
    /** @type {THREE.Object3D | null} */
    this.steeringControl = null;
    /** @type {THREE.MeshStandardMaterial | null} */
    this.brakeLightMat = null;
    /** @type {THREE.MeshStandardMaterial | null} */
    this.reverseLightMat = null;

    this.syncTransform();
  }

  /** Speed in km/h derived directly from simulated velocity. */
  get speedKmh() {
    return this.forwardSpeed * 3.6;
  }

  /** Direction string for HUD ('FWD' | 'REV' | 'NEU'). */
  get gearLabel() {
    if (this.forwardSpeed > 0.25) return 'FWD';
    if (this.forwardSpeed < -0.2) return 'REV';
    return 'NEU';
  }

  /** Reset vehicle velocity and orientation back to spawn or provided safe pose. */
  reset(pose = this.spawn) {
    this.position.set(pose.x, pose.y ?? 0, pose.z);
    this.velocity.set(0, 0, 0);
    this.yaw = pose.yaw ?? 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.isBraking = false;
    this.isReversing = false;
    this.isHandbraking = false;
    this.syncTransform();
  }

  /**
   * Attach an external GLB visual model or procedural model parts.
   * @param {THREE.Object3D} modelGroup
   */
  setVisualModel(modelGroup, isFallback = true) {
    this.bodyPivot.clear();
    this.bodyPivot.add(this.seatAnchor);
    this.bodyPivot.add(modelGroup);
    this.isFallback = isFallback;
  }

  /**
   * Compute world-space driver seat coordinates.
   * @param {THREE.Vector3} out
   */
  getWorldSeatPosition(out) {
    this.group.updateMatrixWorld(true);
    this.seatAnchor.getWorldPosition(out);
    return out;
  }

  /**
   * Compute candidate world-space exit positions from config.exitOffsets.
   * @returns {Array<{ x: number, y: number, z: number }>}
   */
  getWorldExitCandidates() {
    const offsets = this.config.exitOffsets ?? [
      { x: -1.4, y: 0, z: 0 },
      { x: 1.4, y: 0, z: 0 },
      { x: 0, y: 0, z: -2.2 },
    ];
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const rightX = cosY;
    const rightZ = -sinY;

    return offsets.map((off) => ({
      x: this.position.x + rightX * off.x + sinY * off.z,
      y: this.position.y + (off.y ?? 0),
      z: this.position.z + rightZ * off.x + cosY * off.z,
    }));
  }

  /** Sync Three.js transforms and update wheel, steering, lean, pitch, and light animations. */
  updateVisuals(dt) {
    // Wheel angular rotation from ground velocity
    this.wheelSpin += (this.forwardSpeed / Math.max(0.15, this.wheelRadius)) * dt;
    for (let i = 0; i < this.wheelMeshes.length; i += 1) {
      this.wheelMeshes[i].rotation.x = this.wheelSpin;
    }

    // Front wheel steering knuckles & steering wheel / handlebar
    for (let i = 0; i < this.frontSteerPivots.length; i += 1) {
      this.frontSteerPivots[i].rotation.y = this.steerAngle;
    }
    if (this.steeringControl) {
      if (this.config.category === 'sedan') {
        this.steeringControl.rotation.z = -this.steerAngle * 2.2;
      } else {
        this.steeringControl.rotation.y = this.steerAngle;
      }
    }

    // Subtle chassis pitch on acceleration/braking and lean on motorcycle turns
    const targetPitch = this.isBraking
      ? 0.028
      : this.throttleInput > 0.1
        ? -0.022
        : 0;
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, Math.min(1, dt * 8));

    if (this.config.maxLeanAngle) {
      const speedNorm = Math.min(1, Math.abs(this.forwardSpeed) / 14);
      const targetLean = -this.steerAngle * speedNorm * 0.72;
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, targetLean, Math.min(1, dt * 8));
    } else {
      // Subtle body roll for 3/4-wheel vehicles
      const speedNorm = Math.min(1, Math.abs(this.forwardSpeed) / 16);
      const targetRoll = this.steerAngle * speedNorm * 0.045;
      this.leanAngle = THREE.MathUtils.lerp(this.leanAngle, targetRoll, Math.min(1, dt * 8));
    }

    this.bodyPivot.rotation.x = this.pitchAngle;
    this.bodyPivot.rotation.z = this.leanAngle;

    if (this.brakeLightMat) {
      this.brakeLightMat.emissiveIntensity = this.isBraking || this.isHandbraking ? 2.4 : 0.25;
    }
    if (this.reverseLightMat) {
      this.reverseLightMat.emissiveIntensity = this.isReversing ? 1.8 : 0.05;
    }

    this.syncTransform();
  }

  syncTransform() {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  /** Dispose visual geometries & materials owned by this vehicle. */
  dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !this.assets) m.dispose();
        }
      }
    });
  }
}
