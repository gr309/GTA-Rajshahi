import { CollisionSystem } from '../physics/CollisionSystem.js';

/**
 * PedestrianAI — behaviour state machine for a single pedestrian NPC.
 *
 * Pedestrians walk along PedestrianGraph waypoints, pause occasionally,
 * react to nearby vehicles, and perform simple road-crossing.
 */
export class PedestrianAI {
  /**
   * @param {import('../npc/NPC.js').NPC} npc
   * @param {import('../navigation/RoutePlanner.js').RoutePlanner} routePlanner
   * @param {import('../navigation/PedestrianGraph.js').PedestrianGraph} pedGraph
   */
  constructor(npc, routePlanner, pedGraph) {
    this.npc = npc;
    this.routePlanner = routePlanner;
    this.pedGraph = pedGraph;

    this._rng = Math.random();
  }

  /** Assign random destination and plan route. */
  assignRandomDestination() {
    const n = this.npc;
    for (let attempt = 0; attempt < 6; attempt++) {
      const dest = this.routePlanner.randomPedDestination(this.pedGraph, Math.random());
      if (!dest) continue;
      const route = this.routePlanner.planPedRoute(n.position.x, n.position.z, dest.x, dest.z);
      if (route && route.length > 0) {
        n.waypoints = route;
        n.waypointIdx = 0;
        n.state = 'WALKING';
        n._stuckTimer = 0;
        return;
      }
    }
    n.state = 'IDLE';
  }

  /**
   * Per-frame update.
   * @param {number} dt
   * @param {Array<import('../vehicles/Vehicle.js').Vehicle>} allVehicles
   * @param {{ position: { x:number,y:number,z:number } }} playerEntity
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physics
   */
  update(dt, allVehicles, playerEntity, physics) {
    const n = this.npc;

    switch (n.state) {
      case 'IDLE':
        n._idleTimer -= dt;
        if (n._idleTimer <= 0) {
          n._idleTimer = 1.5 + Math.random() * 3;
          this.assignRandomDestination();
        }
        break;

      case 'WALKING':
        this._walkUpdate(dt, allVehicles, playerEntity, physics);
        break;

      case 'WAITING':
        n._crossTimer -= dt;
        if (n._crossTimer <= 0 || !this._vehicleNearby(allVehicles, 8)) {
          n.state = 'WALKING';
        }
        break;

      case 'CROSSING_ROAD':
        this._walkUpdate(dt, allVehicles, playerEntity, physics);
        // Switch back to WALKING after a few steps
        n._crossTimer -= dt;
        if (n._crossTimer <= 0) n.state = 'WALKING';
        break;

      case 'REACTING':
        n._reactTimer -= dt;
        if (n._reactTimer <= 0) n.state = 'WALKING';
        break;

      case 'STUCK':
        n._stuckTimer += dt;
        if (n._stuckTimer > 3.0) {
          n._stuckTimer = 0;
          this.assignRandomDestination();
        }
        break;

      case 'AVOIDING':
        n.state = 'WALKING';
        break;

      case 'DESPAWNING':
        break;
    }

    // React to very close vehicles (startle)
    if (n.state === 'WALKING' || n.state === 'IDLE') {
      if (this._vehicleNearby(allVehicles, 5)) {
        n.state = 'REACTING';
        n._reactTimer = 1.5 + Math.random();
        // Step sideways slightly
        n.position.x += Math.cos(n.yaw) * 0.5;
        n.position.z -= Math.sin(n.yaw) * 0.5;
      }
    }
  }

  /** @private */
  _walkUpdate(dt, allVehicles, playerEntity, physics) {
    const n = this.npc;

    if (n.waypointIdx >= n.waypoints.length) {
      n.state = 'IDLE';
      n._idleTimer = 1.0 + Math.random() * 2;
      return;
    }

    // Advance past close waypoints
    while (n.waypointIdx < n.waypoints.length) {
      const wp = n.waypoints[n.waypointIdx];
      if (Math.hypot(wp.x - n.position.x, wp.z - n.position.z) < 1.2) n.waypointIdx++;
      else break;
    }
    if (n.waypointIdx >= n.waypoints.length) { n.state = 'IDLE'; return; }

    const wp = n.waypoints[n.waypointIdx];
    const dx = wp.x - n.position.x;
    const dz = wp.z - n.position.z;
    const dist = Math.hypot(dx, dz);

    // Rotate toward target
    const targetYaw = Math.atan2(-dx, -dz);
    let yawDiff = targetYaw - n.yaw;
    while (yawDiff >  Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    n.yaw += yawDiff * Math.min(1, dt * 6);

    // Move forward
    const spd = n.speed * dt;
    const step = Math.min(spd, dist);
    n.position.x += (dx / dist) * step;
    n.position.z += (dz / dist) * step;

    // Simple NPC-NPC avoidance
    this._avoidOtherNPCs(allVehicles);

    // Stuck detection
    if (step < 0.005) {
      n._stuckTimer += dt;
      if (n._stuckTimer > 4) { n.state = 'STUCK'; n._stuckTimer = 0; }
    } else {
      n._stuckTimer = 0;
    }

    n.syncTransform();
  }

  /** @private */
  _vehicleNearby(allVehicles, maxDist) {
    const n = this.npc;
    for (const v of allVehicles) {
      if (Math.abs(v.forwardSpeed) < 0.5) continue; // parked
      if (Math.hypot(v.position.x - n.position.x, v.position.z - n.position.z) < maxDist) return true;
    }
    return false;
  }

  /** Simple separation from nearby NPCs via position perturbation. @private */
  _avoidOtherNPCs(_allVehicles) {
    // Lightweight: handled by NPCManager spatial grid separation pass
  }
}
