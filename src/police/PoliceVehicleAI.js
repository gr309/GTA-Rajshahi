import { POLICE_CONFIG } from '../config/police.config.js';
import { POLICE_AI_STATES } from './PoliceUnit.js';

/**
 * Vehicle pursuit & patrol AI reusing RoutePlanner and VehiclePhysics inputs.
 * Switches cleanly between PATROLLING, DISPATCHED, PURSUING, and SEARCHING.
 */
export class PoliceVehicleAI {
  /**
   * @param {import('../vehicles/Vehicle.js').Vehicle} vehicle
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {import('../navigation/RoadGraph.js').RoadGraph} roadGraph
   */
  constructor(vehicle, routePlanner, roadGraph) {
    this.vehicle = vehicle;
    this.routePlanner = routePlanner;
    this.roadGraph = roadGraph;

    this.waypoints = [];
    this.waypointIdx = 0;
    this.targetPos = null;

    this._repathTimer = 0;
    this._stuckTimer = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  }

  setTarget(x, z) {
    this.targetPos = { x, z };
    const route = this.routePlanner?.planVehicleRoute(
      this.vehicle.position.x,
      this.vehicle.position.z,
      x,
      z
    );
    if (route && route.length > 0) {
      this.waypoints = route;
      this.waypointIdx = 0;
    } else {
      this.waypoints = [{ x, z }];
      this.waypointIdx = 0;
    }
  }

  pickPatrolDestination() {
    const dest = this.routePlanner?.randomVehicleDestination(this.roadGraph, Math.random());
    if (dest) this.setTarget(dest.x, dest.z);
  }

  update(dt, unit, wanted, playerPos, allVehicles) {
    const v = this.vehicle;
    this._repathTimer += dt;

    if (wanted.wantedLevel > 0) {
      if (unit.hasLineOfSight && playerPos) {
        unit.aiState = POLICE_AI_STATES.PURSUING;
        if (this._repathTimer >= POLICE_CONFIG.detection.pursuitRouteUpdateSec || this.waypoints.length === 0) {
          this._repathTimer = 0;
          this.setTarget(playerPos.x, playerPos.z);
        }
      } else if (wanted.lastKnownPos) {
        unit.aiState = wanted.responseState === 'SEARCHING'
          ? POLICE_AI_STATES.SEARCHING
          : POLICE_AI_STATES.DISPATCHED;
        if (
          !this.targetPos ||
          Math.hypot(this.targetPos.x - wanted.lastKnownPos.x, this.targetPos.z - wanted.lastKnownPos.z) > 6 ||
          this.waypointIdx >= this.waypoints.length
        ) {
          this.setTarget(wanted.lastKnownPos.x, wanted.lastKnownPos.z);
        }
      }
    } else {
      unit.aiState = POLICE_AI_STATES.PATROLLING;
      if (this.waypointIdx >= this.waypoints.length || !this.targetPos) {
        this.pickPatrolDestination();
      }
    }

    // Drive along waypoints
    if (this.waypointIdx >= this.waypoints.length) {
      if (unit.aiState === POLICE_AI_STATES.SEARCHING) {
        this.pickPatrolDestination(); // wander around area while searching
      } else {
        this._setInput(0, 0, 0, true);
      }
      return;
    }

    while (this.waypointIdx < this.waypoints.length) {
      const wp = this.waypoints[this.waypointIdx];
      if (Math.hypot(wp.x - v.position.x, wp.z - v.position.z) < 4.0) {
        this.waypointIdx += 1;
      } else {
        break;
      }
    }

    if (this.waypointIdx >= this.waypoints.length) {
      this._setInput(0, 0, 0, true);
      return;
    }

    // Stop near player if pursuing closely so arrest/warning can occur without ramming
    if (unit.aiState === POLICE_AI_STATES.PURSUING && playerPos) {
      const distToPlayer = Math.hypot(playerPos.x - v.position.x, playerPos.z - v.position.z);
      if (distToPlayer < 5.2) {
        this._setInput(0, 0, 0, true);
        return;
      }
    }

    // Avoid slamming into civilian traffic ahead when patrolling
    if (unit.aiState === POLICE_AI_STATES.PATROLLING && this._vehicleAhead(allVehicles)) {
      this._setInput(0, 0, 0, true);
      return;
    }

    const wp = this.waypoints[this.waypointIdx];
    const targetYaw = Math.atan2(wp.x - v.position.x, wp.z - v.position.z);
    let yawDiff = targetYaw - v.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, yawDiff * 1.5));
    const maxCruise = unit.aiState === POLICE_AI_STATES.PURSUING ? 15.5 : 8.5;
    const turnFactor = Math.abs(yawDiff) > 0.45 ? 0.55 : 1.0;
    const targetSpeed = maxCruise * turnFactor;

    let throttle = 0;
    let brake = 0;
    if (v.forwardSpeed < targetSpeed - 0.4) throttle = 0.85;
    else if (v.forwardSpeed > targetSpeed + 0.8) brake = 0.6;

    this._setInput(throttle, brake, steer, false);

    // Stuck recovery
    if (Math.abs(v.forwardSpeed) < 0.25) {
      this._stuckTimer += dt;
      if (this._stuckTimer > 4.5) {
        this._stuckTimer = 0;
        this.pickPatrolDestination();
      }
    } else {
      this._stuckTimer = 0;
    }
  }

  _vehicleAhead(allVehicles) {
    const v = this.vehicle;
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    for (const o of allVehicles) {
      if (o === v) continue;
      const dx = o.position.x - v.position.x;
      const dz = o.position.z - v.position.z;
      const fwd = dx * sinY + dz * cosY;
      const lat = Math.abs(dx * cosY - dz * sinY);
      if (fwd > 0.5 && fwd < 12 && lat < v.dimensions.width * 1.3) return true;
    }
    return false;
  }

  _setInput(throttle, brake, steer, handbrake) {
    this.input.throttle = throttle;
    this.input.brake = brake;
    this.input.steer = steer;
    this.input.handbrake = handbrake;
  }
}
