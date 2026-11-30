import * as THREE from 'three';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages active navigation waypoint, A* route computation & deviation recalculation,
 * remaining distance tracking, and optional 3D world-space destination beacon.
 */
export class WaypointManager {
  /**
   * @param {import('./RoutePlanner.js').RoutePlanner | null} routePlanner
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   * @param {THREE.Scene | null} [scene=null]
   */
  constructor(routePlanner, gameState, events, scene = null) {
    this.routePlanner = routePlanner;
    this.state = gameState;
    this.events = events;
    this.scene = scene;

    /** @type {{ x: number, z: number, label: string, kind: string } | null} */
    this.waypoint = null;
    /** @type {{ x: number, z: number, label: string } | null} */
    this.customWaypoint = null;
    /** @type {Array<{ x: number, z: number }>} */
    this.routePoints = [];
    this.remainingDistance = 0;

    this._recalcTimer = 0;
    this._lastMode = 'ped';

    /** @type {THREE.Group | null} */
    this.beacon = null;
    if (this.scene) {
      this._createBeacon();
    }
  }

  _createBeacon() {
    const group = new THREE.Group();
    group.name = 'ActiveWaypointBeacon';
    group.visible = false;

    const ringGeo = new THREE.RingGeometry(1.1, 1.5, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.08;
    group.add(ring);

    const beamGeo = new THREE.CylinderGeometry(0.18, 0.35, 16, 10, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 8;
    group.add(beam);

    this.beacon = group;
    this.scene.add(group);
  }

  /** @param {import('./RoutePlanner.js').RoutePlanner | null} routePlanner */
  setRoutePlanner(routePlanner) {
    this.routePlanner = routePlanner;
  }

  /**
   * Set an active destination waypoint and compute initial A* route.
   * @param {number} x
   * @param {number} z
   * @param {string} [label='Destination']
   * @param {string} [kind='destination']
   * @param {{ x: number, z: number } | null} [fromPos=null]
   * @param {boolean} [isDriving=false]
   */
  setWaypoint(x, z, label = 'Destination', kind = 'destination', fromPos = null, isDriving = false) {
    this.waypoint = { x, z, label, kind };
    this.state.activeWaypoint = { ...this.waypoint };
    this._lastMode = isDriving ? 'vehicle' : 'ped';

    if (this.beacon) {
      this.beacon.position.set(x, 0, z);
      this.beacon.visible = true;
    }

    if (fromPos) {
      this.recalculateRoute(fromPos, isDriving);
    } else {
      this.routePoints = [{ x, z }];
      this.remainingDistance = 0;
    }

    this.events.emit(GAMEPLAY_EVENTS.WAYPOINT_CHANGED, {
      waypoint: this.waypoint,
      routePoints: this.routePoints,
    });
  }

  /**
   * Set a player-placed custom waypoint without silently overwriting mandatory mission/job objectives.
   * Snaps unreachable coordinates to the nearest valid navigation node when routePlanner is available.
   */
  setCustomWaypoint(x, z, label = 'Custom Waypoint', fromPos = null, isDriving = false) {
    let targetX = x;
    let targetZ = z;
    let snapped = false;
    const pedGraph = this.routePlanner?.pedGraph;
    const roadGraph = this.routePlanner?.roadGraph;
    const graph = isDriving ? (roadGraph ?? pedGraph) : (pedGraph ?? roadGraph);
    const nearest = graph?.nearestNode?.(x, z);
    if (nearest && Math.hypot(nearest.x - x, nearest.z - z) > 4) {
      targetX = nearest.x;
      targetZ = nearest.z;
      snapped = true;
    }

    this.customWaypoint = { x: targetX, z: targetZ, label };
    this.state.customWaypoint = { ...this.customWaypoint };

    // Priority: 1. Mission, 2. Job, 3. Custom
    const hasHigherPriority =
      this.waypoint && (this.waypoint.kind === 'mission' || this.waypoint.kind === 'job' || this.waypoint.kind === 'pickup' || this.waypoint.kind === 'dropoff');
    if (!hasHigherPriority) {
      this.setWaypoint(targetX, targetZ, label, 'custom', fromPos, isDriving);
    }

    this.events.emit(GAMEPLAY_EVENTS.CUSTOM_WAYPOINT_CHANGED, {
      customWaypoint: this.customWaypoint,
      snapped,
      activeOverrideBlocked: Boolean(hasHigherPriority),
    });
    return { ok: true, waypoint: this.customWaypoint, snapped, activeOverrideBlocked: Boolean(hasHigherPriority) };
  }

  clearCustomWaypoint(fromPos = null, isDriving = false) {
    this.customWaypoint = null;
    this.state.customWaypoint = null;
    if (this.waypoint?.kind === 'custom') {
      this.clearWaypoint();
    }
    this.events.emit(GAMEPLAY_EVENTS.CUSTOM_WAYPOINT_CHANGED, { customWaypoint: null });
    if (fromPos && this.waypoint) {
      this.recalculateRoute(fromPos, isDriving);
    }
  }

  clearWaypoint() {
    this.waypoint = null;
    this.state.activeWaypoint = null;
    this.routePoints = [];
    this.remainingDistance = 0;
    if (this.beacon) {
      this.beacon.visible = false;
    }
    this.events.emit(GAMEPLAY_EVENTS.WAYPOINT_CHANGED, {
      waypoint: null,
      routePoints: [],
    });
    // Fall back to custom waypoint if one is set
    if (this.customWaypoint) {
      this.setWaypoint(this.customWaypoint.x, this.customWaypoint.z, this.customWaypoint.label, 'custom');
    }
  }

  /**
   * Update distance and recalculate A* path only if mode changed or player deviated > 20 m.
   * @param {number} dt
   * @param {{ x: number, z: number }} playerPos
   * @param {boolean} isDriving
   */
  update(dt, playerPos, isDriving) {
    if (!this.waypoint || !playerPos) return;

    this.remainingDistance = Math.hypot(this.waypoint.x - playerPos.x, this.waypoint.z - playerPos.z);

    this._recalcTimer += dt;
    const mode = isDriving ? 'vehicle' : 'ped';
    const modeChanged = mode !== this._lastMode;
    const deviated = this._isDeviatedFromRoute(playerPos, 20);

    if ((modeChanged || deviated) && this._recalcTimer >= 2.0) {
      this._recalcTimer = 0;
      this._lastMode = mode;
      this.recalculateRoute(playerPos, isDriving);
    }
  }

  /**
   * Recompute route using RoadGraph (vehicle) or PedestrianGraph (on foot).
   * @param {{ x: number, z: number }} fromPos
   * @param {boolean} isDriving
   */
  recalculateRoute(fromPos, isDriving) {
    if (!this.waypoint || !this.routePlanner) return;
    let pts = isDriving
      ? this.routePlanner.planVehicleRoute(fromPos.x, fromPos.z, this.waypoint.x, this.waypoint.z)
      : this.routePlanner.planPedRoute(fromPos.x, fromPos.z, this.waypoint.x, this.waypoint.z);

    if (!pts || pts.length === 0) {
      pts = [{ x: fromPos.x, z: fromPos.z }, { x: this.waypoint.x, z: this.waypoint.z }];
    }
    this.routePoints = pts;
  }

  _isDeviatedFromRoute(pos, thresholdM) {
    if (!this.routePoints || this.routePoints.length === 0) return true;
    let minDist = Infinity;
    for (let i = 0; i < this.routePoints.length; i += 1) {
      const p = this.routePoints[i];
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < minDist) minDist = d;
    }
    return minDist > thresholdM;
  }

  dispose() {
    if (this.beacon) {
      this.beacon.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      if (this.scene && this.beacon.parent === this.scene) {
        this.scene.remove(this.beacon);
      }
      this.beacon = null;
    }
  }
}
