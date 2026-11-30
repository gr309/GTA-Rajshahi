import { POLICE_CONFIG } from '../config/police.config.js';
import { POLICE_AI_STATES } from './PoliceUnit.js';

/**
 * On-foot Police Officer AI reusing PedestrianGraph and RoutePlanner.
 */
export class PolicePedestrianAI {
  /**
   * @param {import('../npc/NPC.js').NPC} npc
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {import('../navigation/PedestrianGraph.js').PedestrianGraph} pedGraph
   */
  constructor(npc, routePlanner, pedGraph) {
    this.npc = npc;
    this.routePlanner = routePlanner;
    this.pedGraph = pedGraph;

    this.waypoints = [];
    this.waypointIdx = 0;
    this._repathTimer = 0;
    this.walkSpeed = 1.4;
    this.chaseSpeed = 3.8;
  }

  setTarget(x, z) {
    const route = this.routePlanner?.planPedRoute(this.npc.position.x, this.npc.position.z, x, z);
    if (route && route.length > 0) {
      this.waypoints = route;
      this.waypointIdx = 0;
    } else {
      this.waypoints = [{ x, z }];
      this.waypointIdx = 0;
    }
  }

  pickPatrolDestination() {
    const dest = this.routePlanner?.randomPedDestination(this.pedGraph, Math.random());
    if (dest) this.setTarget(dest.x, dest.z);
  }

  update(dt, unit, wanted, playerPos) {
    const n = this.npc;
    this._repathTimer += dt;

    if (wanted.wantedLevel > 0 && (unit.hasLineOfSight || wanted.lastKnownPos)) {
      const target = unit.hasLineOfSight && playerPos ? playerPos : wanted.lastKnownPos;
      const distToTarget = Math.hypot(target.x - n.position.x, target.z - n.position.z);

      if (distToTarget <= POLICE_CONFIG.arrest.radiusM && unit.hasLineOfSight) {
        unit.aiState = wanted.wantedLevel === 1 && wanted.responseState === 'WARNED'
          ? POLICE_AI_STATES.WARNING
          : POLICE_AI_STATES.ARRESTING;
        return;
      }

      unit.aiState = unit.hasLineOfSight
        ? POLICE_AI_STATES.APPROACHING_PLAYER
        : POLICE_AI_STATES.SEARCHING;

      if (this._repathTimer >= 1.2 || this.waypoints.length === 0) {
        this._repathTimer = 0;
        this.setTarget(target.x, target.z);
      }
    } else {
      unit.aiState = POLICE_AI_STATES.PATROLLING;
      if (this.waypointIdx >= this.waypoints.length) {
        this.pickPatrolDestination();
      }
    }

    if (this.waypointIdx >= this.waypoints.length) return;

    while (this.waypointIdx < this.waypoints.length) {
      const wp = this.waypoints[this.waypointIdx];
      if (Math.hypot(wp.x - n.position.x, wp.z - n.position.z) < 1.1) {
        this.waypointIdx += 1;
      } else {
        break;
      }
    }
    if (this.waypointIdx >= this.waypoints.length) return;

    const wp = this.waypoints[this.waypointIdx];
    const dx = wp.x - n.position.x;
    const dz = wp.z - n.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return;

    const spd = unit.aiState === POLICE_AI_STATES.PATROLLING ? this.walkSpeed : this.chaseSpeed;
    const step = Math.min(dist, spd * dt);
    n.position.x += (dx / dist) * step;
    n.position.z += (dz / dist) * step;
    n.yaw = Math.atan2(-dx, -dz);
    n.syncTransform();
  }
}
