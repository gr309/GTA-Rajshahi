import * as THREE from 'three';
import { POLICE_CONFIG } from '../config/police.config.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { VehicleRegistry } from '../vehicles/VehicleRegistry.js';
import { VehiclePhysics } from '../vehicles/VehiclePhysics.js';
import { buildSedanVisual } from '../vehicles/types/Sedan.js';
import { NPC } from '../npc/NPC.js';
import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { PoliceUnit, attachPoliceLightBar } from './PoliceUnit.js';
import { PoliceVehicleAI } from './PoliceVehicleAI.js';
import { PolicePedestrianAI } from './PolicePedestrianAI.js';
import { PoliceDispatchManager } from './PoliceDispatchManager.js';
import { RoadblockManager } from './RoadblockManager.js';

/**
 * Coordinates ambient police patrols, dispatch, vehicle/foot pursuit,
 * line-of-sight detection, roadblocks, civilian slowing, and map-switch cleanup.
 */
export class PoliceManager {
  /**
   * @param {{
   *   scene?: THREE.Scene | null,
   *   physics: import('../physics/PhysicsWorld.js').PhysicsWorld,
   *   wanted: import('../law/WantedManager.js').WantedManager,
   *   crime: import('../law/CrimeManager.js').CrimeManager,
   *   witness: import('../law/WitnessManager.js').WitnessManager,
   *   arrest: import('./ArrestManager.js').ArrestManager,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents
   * }} deps
   */
  constructor(deps) {
    this.scene = deps.scene ?? null;
    this.physics = deps.physics;
    this.wanted = deps.wanted;
    this.crime = deps.crime;
    this.witness = deps.witness;
    this.arrest = deps.arrest;
    this.interactions = deps.interactions;
    this.events = deps.events;

    this.vehiclePhysics = new VehiclePhysics(this.physics);
    this.dispatch = new PoliceDispatchManager(this.events, this.wanted);
    this.roadblocks = new RoadblockManager(this.scene, this.physics);

    this.root = new THREE.Group();
    this.root.name = 'PoliceRoot';
    if (this.scene) this.scene.add(this.root);

    /** @type {PoliceUnit[]} */
    this.units = [];
    this._nav = null;
    this._station = null;
    this._seq = 0;

    this._aiAccum = 0;
    this._AI_FREQ = 1 / 20; // 20 Hz AI
    this.lastAiUpdateMs = 0;
  }

  get station() {
    return this._station;
  }

  get policeVehicles() {
    return this.units
      .filter((u) => u.unitType !== 'FOOT_OFFICER')
      .map((u) => u.entity);
  }

  buildForMap(mapId, nav) {
    this.clear();
    this._nav = nav;

    const stationCfg = POLICE_CONFIG.stations[mapId] ?? POLICE_CONFIG.stations['shaheb-bazar'];
    let sx = stationCfg.anchor.x;
    let sz = stationCfg.anchor.z;
    if (nav?.pedGraph?.nodeCount > 0) {
      const n = nav.pedGraph.nearestNode(sx, sz);
      if (n) { sx = n.x; sz = n.z; }
    }
    this._station = { ...stationCfg, location: { x: sx, y: 0, z: sz } };

    this.interactions?.register(
      new Interactable({
        id: `police_station_${mapId}`,
        type: INTERACTION_TYPES.SERVICE,
        name: this._station.name,
        promptLabel: `Report to ${this._station.name}`,
        position: this._station.location,
        radius: 3.8,
        showMarker: true,
        markerColor: 0x3b82f6,
        isAvailable: () => this.wanted.wantedLevel === 1,
        onInteract: () => this.arrest.surrender(),
      })
    );

    // Spawn ambient patrols (1 patrol car + 2 foot officers)
    for (let i = 0; i < POLICE_CONFIG.patrol.vehicleCount; i += 1) {
      this._spawnPoliceVehicle('PATROL_CAR', { x: sx, z: sz }, false);
    }
    for (let i = 0; i < POLICE_CONFIG.patrol.footOfficerCount; i += 1) {
      this._spawnFootOfficer({ x: sx + i * 3, z: sz + i * 3 });
    }
  }

  _spawnPoliceVehicle(unitType, nearPos, isTemporary = true) {
    const segs = this._nav?.roadGraph?.segments ?? [];
    if (segs.length === 0) return null;

    let chosen = null;
    for (let i = 0; i < segs.length; i += 1) {
      const s = segs[(this._seq * 7 + i) % segs.length];
      const mx = (s.x0 + s.x1) * 0.5;
      const mz = (s.z0 + s.z1) * 0.5;
      const d = Math.hypot(mx - nearPos.x, mz - nearPos.z);
      if (isTemporary && (d < POLICE_CONFIG.patrol.spawnMinDist || d > POLICE_CONFIG.patrol.spawnMaxDist)) {
        continue;
      }
      chosen = s;
      break;
    }
    if (!chosen) chosen = segs[this._seq % segs.length];

    const mx = (chosen.x0 + chosen.x1) * 0.5;
    const mz = (chosen.z0 + chosen.z1) * 0.5;
    const id = `police_veh_${++this._seq}`;
    const cfg = VehicleRegistry.getDefaults('sedan');
    const vehicle = new Vehicle(id, cfg, { x: mx, y: 0.03, z: mz, yaw: chosen.yaw }, null);
    vehicle.ownership = 'POLICE_OWNED';
    buildSedanVisual(vehicle, 0x1e3a8a);
    attachPoliceLightBar(vehicle);
    this.root.add(vehicle.group);

    const ai = new PoliceVehicleAI(vehicle, this._nav.routePlanner, this._nav.roadGraph);
    ai.pickPatrolDestination();

    const unit = new PoliceUnit({ id, unitType, entity: vehicle, ai, isTemporary });
    this.units.push(unit);
    return unit;
  }

  _spawnFootOfficer(nearPos) {
    const pedGraph = this._nav?.pedGraph;
    if (!pedGraph || pedGraph.nodeCount === 0) return null;

    const n = pedGraph.nearestNode(nearPos.x, nearPos.z);
    if (!n) return null;

    const id = `police_foot_${++this._seq}`;
    const npc = new NPC(id, n.x, n.z, 0x1d4ed8);
    this.root.add(npc.group);

    const ai = new PolicePedestrianAI(npc, this._nav.routePlanner, pedGraph);
    ai.pickPatrolDestination();

    const unit = new PoliceUnit({ id, unitType: 'FOOT_OFFICER', entity: npc, ai, isTemporary: false });
    this.units.push(unit);
    return unit;
  }

  _hasLineOfSight(ax, az, bx, bz) {
    if (!this.physics || typeof this.physics.raycastStatic !== 'function') return true;
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) return true;
    const hit = this.physics.raycastStatic(
      { x: ax, y: 1.5, z: az },
      { x: dx / dist, y: 0, z: dz / dist },
      dist
    );
    return !hit;
  }

  update(dt, context) {
    const t0 = performance.now();
    const playerPos = context.focusPos;
    const allVehicles = [...(context.allVehicles ?? []), ...this.policeVehicles];

    this.witness.setEntityRefs(context.npcEntries ?? [], this.units);
    this.witness.update(dt);
    this.crime.update(dt, context);

    // Line-of-sight evaluation
    let anySighting = false;
    for (const unit of this.units) {
      unit.activeDuration += dt;
      const dist = Math.hypot(unit.position.x - playerPos.x, unit.position.z - playerPos.z);
      unit.hasLineOfSight =
        dist <= POLICE_CONFIG.detection.policeViewRange &&
        this._hasLineOfSight(unit.position.x, unit.position.z, playerPos.x, playerPos.z);
      if (unit.hasLineOfSight) anySighting = true;
    }

    if (this.wanted.wantedLevel > 0) {
      if (anySighting) {
        this.wanted.reportConfirmedSighting(playerPos);
      } else {
        this.wanted.reportContactLost();
      }
      this.dispatch.evaluateDispatch(this.units, playerPos, (p) =>
        this._spawnPoliceVehicle('PURSUIT_CAR', p, true)
      );
      this.roadblocks.updateForWanted(this.wanted.wantedLevel, playerPos, this._nav?.roadGraph);
    } else {
      if (this.roadblocks.roadblocks.length > 0) this.roadblocks.clear();
      // Despawn distant temporary pursuit cars once clear
      for (let i = this.units.length - 1; i >= 0; i -= 1) {
        const u = this.units[i];
        if (!u.isTemporary) continue;
        const d = Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z);
        if (d > POLICE_CONFIG.patrol.despawnDist || u.activeDuration > 60) {
          this.root.remove(u.entity.group);
          u.dispose();
          this.units.splice(i, 1);
        }
      }
    }

    this.wanted.update(dt);
    this.arrest.update(dt, this.units, playerPos, context.playerSpeedMs ?? 0);

    // Throttled 20 Hz AI update
    this._aiAccum += dt;
    const runAi = this._aiAccum >= this._AI_FREQ;
    if (runAi) this._aiAccum -= this._AI_FREQ;

    for (const u of this.units) {
      if (u.unitType === 'FOOT_OFFICER') {
        if (runAi) u.ai.update(this._AI_FREQ, u, this.wanted, playerPos);
      } else {
        if (runAi) u.ai.update(this._AI_FREQ, u, this.wanted, playerPos, allVehicles);
        if (!u.entity.driver) {
          this.vehiclePhysics.step(u.entity, u.ai.input, dt, allVehicles);
        }
        u.entity.updateVisuals(dt);
      }
    }

    this.lastAiUpdateMs = performance.now() - t0;
  }

  getDebugStats() {
    const states = {};
    for (const u of this.units) {
      states[u.aiState] = (states[u.aiState] ?? 0) + 1;
    }
    return {
      units: this.units.length,
      roadblocks: this.roadblocks.roadblocks.length,
      wantedLevel: this.wanted.wantedLevel,
      wantedPoints: this.wanted.wantedPoints,
      responseState: this.wanted.responseState,
      confirmedDetection: this.wanted.confirmedDetection,
      searchTimer: +this.wanted.searchTimer.toFixed(1),
      cooldownTimer: +this.wanted.cooldownTimer.toFixed(1),
      aiMs: +this.lastAiUpdateMs.toFixed(2),
      states,
    };
  }

  clear() {
    this.roadblocks.clear();
    this.witness.clear();
    for (const u of this.units) {
      if (u.entity?.group && u.entity.group.parent === this.root) {
        this.root.remove(u.entity.group);
      }
      u.dispose();
    }
    this.units = [];
    if (this._station) {
      this.interactions?.unregister(`police_station_shaheb-bazar`);
      this.interactions?.unregister(`police_station_padma-para`);
    }
  }

  dispose() {
    this.clear();
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
