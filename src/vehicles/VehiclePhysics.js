import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem.js';

/**
 * Arcade bicycle-model vehicle physics with adaptive substepping,
 * speed-sensitive steering, reverse handling, lateral grip, and oriented
 * multi-circle spine collision against buildings, static props, bounds, and other vehicles.
 */
export class VehiclePhysics {
  /**
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physicsWorld
   */
  constructor(physicsWorld) {
    this.physics = physicsWorld;
    this._probePos = { x: 0, y: 0, z: 0 };
    /** @type {((vehicle: any, impactSpeedMs: number) => void) | null} */
    this.onCollisionImpact = null;
    this.weatherGripScale = 1.0;
  }

  /**
   * Step vehicle kinematics and resolve collisions.
   * @param {import('./Vehicle.js').Vehicle} vehicle
   * @param {{ throttle: number, brake: number, steer: number, handbrake: boolean }} input
   * @param {number} dt
   * @param {Array<import('./Vehicle.js').Vehicle>} allVehicles
   */
  step(vehicle, input, dt, allVehicles = []) {
    const maxStepDist = 0.25;
    const approxMove = Math.abs(vehicle.forwardSpeed) * dt;
    const subSteps = Math.max(1, Math.min(6, Math.ceil(Math.max(approxMove / maxStepDist, dt / 0.02))));
    const subDt = dt / subSteps;

    for (let s = 0; s < subSteps; s += 1) {
      this._stepSub(vehicle, input, subDt, allVehicles);
    }
  }

  _stepSub(vehicle, input, dt, allVehicles) {
    vehicle.condition?.update?.(dt);
    const condScale = vehicle.condition?.getPerformanceScale?.() ?? 1.0;
    const fuelEmpty = Boolean(vehicle.fuel?.isEmpty);
    const weatherGrip = Math.max(0.6, Math.min(1.0, this.weatherGripScale || 1.0));
    const cfg = vehicle.config;
    const maxForward = (cfg.maxSpeedKmh / 3.6) * Math.max(0.05, condScale);
    const maxReverse = (cfg.reverseMaxKmh ?? 15) / 3.6;
    const accel = (cfg.acceleration ?? 6.5) * condScale * weatherGrip;
    const brakeDecel = (cfg.brakeDecel ?? 14.0) * weatherGrip;
    const handbrakeDecel = (cfg.handbrakeDecel ?? 18.0) * weatherGrip;
    const rollingDrag = cfg.rollingDrag ?? 1.4;

    const throttle = (condScale === 0 || fuelEmpty) ? 0 : Math.max(0, Math.min(1, input.throttle ?? 0));
    const brake = Math.max(0, Math.min(1, input.brake ?? 0));
    const steerInput = Math.max(-1, Math.min(1, input.steer ?? 0));
    const handbrake = Boolean(input.handbrake) || condScale === 0;

    if (vehicle.fuel && vehicle.driver) {
      vehicle.fuel.consume(Math.abs(vehicle.forwardSpeed) * dt, throttle);
    }

    vehicle.throttleInput = throttle;
    vehicle.isHandbraking = handbrake;

    let fwd = vehicle.forwardSpeed;
    let isBraking = false;
    let isReversing = false;

    if (handbrake) {
      isBraking = true;
      if (Math.abs(fwd) > 0.05) {
        const sign = Math.sign(fwd);
        fwd -= sign * handbrakeDecel * dt;
        if (Math.sign(fwd) !== sign) fwd = 0;
      } else {
        fwd = 0;
      }
    } else if (throttle > 0 && brake === 0) {
      if (fwd < -0.25) {
        // Braking while rolling backwards
        isBraking = true;
        fwd = Math.min(0, fwd + brakeDecel * dt);
      } else {
        fwd = Math.min(maxForward, fwd + accel * throttle * dt);
      }
    } else if (brake > 0) {
      if (fwd > 0.35) {
        // Braking from forward motion
        isBraking = true;
        fwd = Math.max(0, fwd - brakeDecel * brake * dt);
      } else {
        // Reversing
        isReversing = true;
        fwd = Math.max(-maxReverse, fwd - accel * 0.65 * brake * dt);
      }
    } else {
      // Natural coasting rolling resistance
      if (Math.abs(fwd) > 0.04) {
        const sign = Math.sign(fwd);
        fwd -= sign * rollingDrag * dt;
        if (Math.sign(fwd) !== sign) fwd = 0;
      } else {
        fwd = 0;
      }
    }

    vehicle.forwardSpeed = fwd;
    vehicle.isBraking = isBraking;
    vehicle.isReversing = isReversing || fwd < -0.2;

    // Speed-sensitive steering limit
    const speedRatio = Math.min(1, Math.abs(fwd) / Math.max(1, maxForward));
    const steerGain = THREE.MathUtils.lerp(1.0, cfg.highSpeedSteerFactor ?? 0.45, speedRatio);
    const targetSteer = steerInput * (cfg.maxSteerAngle ?? 0.55) * steerGain;
    const steerBlend = 1 - Math.exp(-(cfg.steerSpeed ?? 4.0) * 2.2 * dt);
    vehicle.steerAngle = THREE.MathUtils.lerp(vehicle.steerAngle, targetSteer, steerBlend);

    // Bicycle model angular yaw rate: omega = (v / wheelbase) * tan(steerAngle)
    const wheelbase = Math.max(0.8, cfg.wheelbase ?? 2.0);
    if (Math.abs(fwd) > 0.08) {
      // In Three.js +Y up, positive steerInput (A = left) increases yaw CCW
      const angularVel = (fwd / wheelbase) * Math.tan(vehicle.steerAngle);
      vehicle.yaw += angularVel * dt;
    }

    // Damp lateral slip tightly (reduced grip when handbraking)
    const grip = handbrake ? (cfg.lateralGrip ?? 8) * 0.35 : (cfg.lateralGrip ?? 8);
    vehicle.lateralSpeed *= Math.exp(-grip * dt);

    const sinY = Math.sin(vehicle.yaw);
    const cosY = Math.cos(vehicle.yaw);
    const rightX = cosY;
    const rightZ = -sinY;

    const vx = sinY * vehicle.forwardSpeed + rightX * vehicle.lateralSpeed;
    const vz = cosY * vehicle.forwardSpeed + rightZ * vehicle.lateralSpeed;
    vehicle.velocity.set(vx, 0, vz);

    vehicle.position.x += vx * dt;
    vehicle.position.z += vz * dt;

    this._resolveCollisions(vehicle, allVehicles);
  }

  /**
   * Resolve oriented multi-circle spine collisions against buildings, static AABBs,
   * world bounds, and other vehicles.
   */
  _resolveCollisions(vehicle, allVehicles) {
    const halfW = vehicle.dimensions.width * 0.5;
    const halfL = vehicle.dimensions.length * 0.5;
    const spineRadius = halfW;
    const spineOffset = Math.max(0.1, halfL - spineRadius);
    const offsets = spineOffset > 0.45 ? [-spineOffset, 0, spineOffset] : [-spineOffset, spineOffset];

    const sinY = Math.sin(vehicle.yaw);
    const cosY = Math.cos(vehicle.yaw);

    let totalPushX = 0;
    let totalPushZ = 0;
    let collided = false;

    for (let i = 0; i < offsets.length; i += 1) {
      const off = offsets[i];
      const baseX = vehicle.position.x + sinY * off;
      const baseZ = vehicle.position.z + cosY * off;
      this._probePos.x = baseX;
      this._probePos.y = vehicle.position.y;
      this._probePos.z = baseZ;

      const limX = Math.max(4, this.physics.playableLimitX - 0.1);
      const limZ = Math.max(4, this.physics.playableLimitZ - 0.1);

      // Static props & boundary
      CollisionSystem.resolveHorizontalCircleVsBoxes(
        this._probePos,
        spineRadius,
        vehicle.dimensions.height,
        0.22,
        this.physics.staticColliders,
        limX,
        limZ
      );

      // Spatial-hashed OSM polygon buildings & ponds
      if (this.physics.polygonColliders.length > 0) {
        const pad = spineRadius + 0.6;
        const polys = this.physics._querySpatialPolygons(
          this._probePos.x - pad,
          this._probePos.z - pad,
          this._probePos.x + pad,
          this._probePos.z + pad,
          false
        );
        if (polys.length > 0) {
          CollisionSystem.resolveHorizontalCircleVsPolygons(
            this._probePos,
            spineRadius,
            vehicle.dimensions.height,
            0.22,
            polys,
            limX,
            limZ
          );
        }
      }

      // Other vehicles (circle vs OBB)
      for (let vIdx = 0; vIdx < allVehicles.length; vIdx += 1) {
        const other = allVehicles[vIdx];
        if (other === vehicle) continue;
        CollisionSystem.resolveHorizontalCircleVsOBB(
          this._probePos,
          spineRadius,
          other.position.x,
          other.position.z,
          other.yaw,
          other.dimensions.width * 0.5,
          other.dimensions.length * 0.5
        );
      }

      const dx = this._probePos.x - baseX;
      const dz = this._probePos.z - baseZ;
      if (Math.abs(dx) > 1e-5 || Math.abs(dz) > 1e-5) {
        collided = true;
        if (Math.abs(dx) > Math.abs(totalPushX)) totalPushX = dx;
        if (Math.abs(dz) > Math.abs(totalPushZ)) totalPushZ = dz;
      }
    }

    if (collided) {
      const impactSpeed = Math.abs(vehicle.forwardSpeed);
      vehicle.position.x += totalPushX;
      vehicle.position.z += totalPushZ;

      // Project velocity along wall tangent so vehicle scrapes cleanly instead of sticking
      const pLen = Math.hypot(totalPushX, totalPushZ);
      if (pLen > 1e-6) {
        const nx = totalPushX / pLen;
        const nz = totalPushZ / pLen;
        const vn = vehicle.velocity.x * nx + vehicle.velocity.z * nz;
        if (vn < 0) {
          vehicle.velocity.x -= nx * vn * 1.15;
          vehicle.velocity.z -= nz * vn * 1.15;
          vehicle.forwardSpeed = (vehicle.velocity.x * sinY + vehicle.velocity.z * cosY) * 0.85;
        }
      }
      this.onCollisionImpact?.(vehicle, impactSpeed);
    }
  }
}
