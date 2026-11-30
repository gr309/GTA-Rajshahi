import * as THREE from 'three';

/**
 * TrafficVehicleAI — autonomous vehicle controller using road graph waypoints.
 *
 * AI states: SPAWNING | IDLE | DRIVING | BRAKING | WAITING | AVOIDING | BLOCKED | RECOVERING | DESPAWNING
 *
 * Uses lookahead steering: steers toward the waypoint that is a fixed lookahead
 * distance ahead along the remaining path.
 */
export class TrafficVehicleAI {
  /**
   * @param {import('../vehicles/Vehicle.js').Vehicle} vehicle
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {import('../navigation/RoadGraph.js').RoadGraph} roadGraph
   */
  constructor(vehicle, routePlanner, roadGraph) {
    this.vehicle = vehicle;
    this.routePlanner = routePlanner;
    this.roadGraph = roadGraph;

    /** @type {'SPAWNING'|'IDLE'|'DRIVING'|'BRAKING'|'WAITING'|'AVOIDING'|'BLOCKED'|'RECOVERING'|'DESPAWNING'} */
    this.state = 'SPAWNING';
    /** @type {Array<{x:number,z:number}>} */
    this.waypoints = [];
    this.waypointIdx = 0;

    this.targetSpeed = 0;       // m/s
    this.detectionRange = 18;   // metres ahead for obstacle detection
    this.followDistance = 5.5;  // metres minimum gap to leading vehicle
    this.lookaheadDist = 6.0;   // metres along path for steering target

    this._stuckTimer = 0;
    this._blockedTimer = 0;
    this._idleTimer = 0;
    this._rng = Math.random(); // per-vehicle random seed

    // Throttle/brake/steer output fed to VehiclePhysics
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: false };

    this._tmp = new THREE.Vector2();
  }

  /**
   * @param {number} x @param {number} z destination world position
   */
  setDestination(x, z) {
    const v = this.vehicle;
    const route = this.routePlanner.planVehicleRoute(v.position.x, v.position.z, x, z);
    if (route && route.length > 0) {
      this.waypoints = route;
      this.waypointIdx = 0;
      this.state = 'DRIVING';
      this._stuckTimer = 0;
      this._blockedTimer = 0;
    } else {
      this.state = 'BLOCKED';
    }
  }

  /**
   * Assign a random destination and begin routing.
   * @param {number} [seed]
   */
  assignRandomDestination(seed) {
    const base = seed ?? Math.random();
    const v = this.vehicle;
    for (let attempt = 0; attempt < 5; attempt++) {
      const s = (base + attempt * 0.237) % 1;
      const dest = this.routePlanner.randomVehicleDestination(this.roadGraph, s);
      if (!dest) continue;
      const route = this.routePlanner.planVehicleRoute(v.position.x, v.position.z, dest.x, dest.z);
      if (route && route.length > 0) {
        this.waypoints = route;
        this.waypointIdx = 0;
        this.state = 'DRIVING';
        this._stuckTimer = 0;
        this._blockedTimer = 0;
        return;
      }
    }
    this.state = 'IDLE';
  }

  /**
   * Per-frame update (called at reduced frequency for distant NPCs).
   * @param {number} dt
   * @param {Array<import('../vehicles/Vehicle.js').Vehicle>} allVehicles
   * @param {{ position: THREE.Vector3 }} playerEntity  player or player vehicle
   */
  update(dt, allVehicles, playerEntity) {
    const v = this.vehicle;

    switch (this.state) {
      case 'SPAWNING':
        this.assignRandomDestination(this._rng);
        break;

      case 'IDLE':
        this._idleTimer += dt;
        if (this._idleTimer > 1.5) {
          this._idleTimer = 0;
          this.assignRandomDestination(Math.random());
        }
        this._applyInput(0, 0, 0, true); // stop cleanly with handbrake
        break;

      case 'DRIVING':
        this._drivingUpdate(dt, allVehicles, playerEntity);
        break;

      case 'BRAKING':
        this._applyInput(0, v.forwardSpeed > 0.4 ? 1 : 0, 0, v.forwardSpeed <= 0.4);
        this._blockedTimer += dt;
        if (this._blockedTimer > 4.0) { this.state = 'BLOCKED'; this._blockedTimer = 0; }
        else if (!this._obstacleAhead(allVehicles, playerEntity)) {
          this.state = 'DRIVING';
          this._blockedTimer = 0;
        }
        break;

      case 'WAITING':
        this._applyInput(0, 0, 0, true);
        this._blockedTimer += dt;
        if (this._blockedTimer > 6.0) { this.state = 'RECOVERING'; this._blockedTimer = 0; }
        break;

      case 'BLOCKED':
        this._applyInput(0, 0, 0, true);
        this._blockedTimer += dt;
        if (this._blockedTimer > 2.0) {
          this._blockedTimer = 0;
          this.state = 'RECOVERING';
        }
        break;

      case 'RECOVERING':
        this.assignRandomDestination(Math.random());
        this._blockedTimer = 0;
        break;

      case 'DESPAWNING':
        this._applyInput(0, 0, 0, true);
        break;
    }

    // Stuck detection: vehicle not moving but should be
    if (this.state === 'DRIVING') {
      if (Math.abs(v.forwardSpeed) < 0.3) {
        this._stuckTimer += dt;
        if (this._stuckTimer > 5.0) {
          this._stuckTimer = 0;
          this.state = 'RECOVERING';
        }
      } else {
        this._stuckTimer = 0;
      }
    }
  }

  /**
   * @private
   */
  _drivingUpdate(dt, allVehicles, playerEntity) {
    const v = this.vehicle;

    // Arrived at destination?
    if (this.waypointIdx >= this.waypoints.length) {
      this.state = 'IDLE';
      this._idleTimer = 0;
      this._applyInput(0, 1, 0);
      return;
    }

    // Advance past close waypoints
    while (this.waypointIdx < this.waypoints.length) {
      const wp = this.waypoints[this.waypointIdx];
      const dist = Math.hypot(wp.x - v.position.x, wp.z - v.position.z);
      if (dist < 3.5) this.waypointIdx++;
      else break;
    }

    if (this.waypointIdx >= this.waypoints.length) {
      this.state = 'IDLE';
      this._applyInput(0, 1, 0);
      return;
    }

    // Obstacle / vehicle ahead detection
    if (this._obstacleAhead(allVehicles, playerEntity)) {
      this.state = 'BRAKING';
      this._blockedTimer = 0;
      this._applyInput(0, 1, 0);
      return;
    }

    // Lookahead steering target
    const target = this._lookaheadTarget();
    if (!target) { this.state = 'IDLE'; return; }

    // Steering: compute angle difference to target direction
    const dx = target.x - v.position.x;
    const dz = target.z - v.position.z;
    const targetYaw = Math.atan2(dx, dz);
    let yawDiff = targetYaw - v.yaw;
    // Normalize to [-PI, PI]
    while (yawDiff >  Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, yawDiff * 1.4));

    // Speed: slow before sharp turns
    const cfg = v.config;
    const maxSpeedMs = cfg.maxSpeedKmh / 3.6;
    const cruiseRatio = 0.72; // autonomous vehicles drive slower than max
    let targetSpeedMs = maxSpeedMs * cruiseRatio;
    // Reduce speed for sharp turns
    const turnSharpness = Math.abs(yawDiff);
    if (turnSharpness > 0.4) targetSpeedMs *= Math.max(0.35, 1 - turnSharpness * 0.8);

    // Distance to next waypoint
    const wp = this.waypoints[this.waypointIdx];
    const distToWp = Math.hypot(wp.x - v.position.x, wp.z - v.position.z);
    if (distToWp < 8 && this.waypointIdx === this.waypoints.length - 1) {
      targetSpeedMs = Math.min(targetSpeedMs, distToWp * 0.5);
    }

    const spd = v.forwardSpeed;
    let throttle = 0, brake = 0;
    if (spd < targetSpeedMs - 0.3) throttle = Math.min(1, (targetSpeedMs - spd) * 0.4);
    else if (spd > targetSpeedMs + 0.5) brake = Math.min(1, (spd - targetSpeedMs) * 0.3);

    this._applyInput(throttle, brake, steer);
  }

  /**
   * Compute lookahead target point along remaining waypoints.
   * @private @returns {{ x:number, z:number } | null}
   */
  _lookaheadTarget() {
    const v = this.vehicle;
    let remaining = this.lookaheadDist;
    let cx = v.position.x, cz = v.position.z;

    for (let i = this.waypointIdx; i < this.waypoints.length; i++) {
      const wp = this.waypoints[i];
      const seg = Math.hypot(wp.x - cx, wp.z - cz);
      if (seg >= remaining) {
        const t = remaining / seg;
        return { x: cx + (wp.x - cx) * t, z: cz + (wp.z - cz) * t };
      }
      remaining -= seg;
      cx = wp.x; cz = wp.z;
    }
    return this.waypoints[this.waypoints.length - 1] ?? null;
  }

  /**
   * Check if there's an obstacle ahead (vehicle or player).
   * Uses a simple forward cone test.
   * @private
   */
  _obstacleAhead(allVehicles, playerEntity) {
    const v = this.vehicle;
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);

    const checkPos = (ox, oz) => {
      const dx = ox - v.position.x;
      const dz = oz - v.position.z;
      const fwd = dx * sinY + dz * cosY;   // forward projection
      const lat = Math.abs(dx * cosY - dz * sinY); // lateral
      return fwd > 0.5 && fwd < this.detectionRange && lat < v.dimensions.width * 1.4;
    };

    for (const other of allVehicles) {
      if (other === v) continue;
      if (checkPos(other.position.x, other.position.z)) return true;
    }

    if (playerEntity) {
      const p = playerEntity.position ?? playerEntity;
      if (checkPos(p.x, p.z)) return true;
    }

    return false;
  }

  /**
   * @private
   */
  _applyInput(throttle, brake, steer, handbrake = false) {
    this.input.throttle = throttle;
    this.input.brake = brake;
    this.input.steer = steer;
    this.input.handbrake = handbrake;
  }
}
