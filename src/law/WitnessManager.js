import { POLICE_CONFIG } from '../config/police.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Integrates pedestrian NPCs as witnesses to nearby offences,
 * checking distance and building line-of-sight before reporting.
 */
export class WitnessManager {
  /**
   * @param {import('./CrimeManager.js').CrimeManager} crimeManager
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(crimeManager, events, physics = null) {
    this.crime = crimeManager;
    this.events = events;
    this.physics = physics;

    /** @type {Array<{ incident: object, witnessNpc: any, timer: number }>} */
    this.pendingReports = [];
    this._unsubs = [];

    this._npcEntriesRef = [];
    this._policeUnitsRef = [];

    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.OFFENCE_COMMITTED, ({ incident }) => {
        if (!incident.reported) {
          this._evaluateWitnesses(incident);
        }
      })
    );
  }

  setEntityRefs(npcEntries, policeUnits) {
    this._npcEntriesRef = npcEntries ?? [];
    this._policeUnitsRef = policeUnits ?? [];
  }

  _hasLineOfSight(ax, az, bx, bz) {
    if (!this.physics || typeof this.physics.raycastStatic !== 'function') return true;
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.5) return true;
    const hit = this.physics.raycastStatic(
      { x: ax, y: 1.4, z: az },
      { x: dx / dist, y: 0, z: dz / dist },
      dist
    );
    return !hit;
  }

  _evaluateWitnesses(incident) {
    const pos = incident.position;

    // 1. Police units nearby directly witness offences immediately
    for (const unit of this._policeUnitsRef) {
      const d = Math.hypot(unit.position.x - pos.x, unit.position.z - pos.z);
      if (d <= POLICE_CONFIG.detection.policeViewRange && this._hasLineOfSight(unit.position.x, unit.position.z, pos.x, pos.z)) {
        this.crime.confirmIncidentReported(incident, unit.id);
        return;
      }
    }

    // 2. Check existing pedestrian NPCs within witness range (never spawn witnesses)
    const range = Math.min(incident.detectionRadius ?? 24, POLICE_CONFIG.detection.witnessRange);
    for (const entry of this._npcEntriesRef) {
      const npc = entry.npc;
      if (!npc || npc.witnessState === 'REPORTING') continue;
      const d = Math.hypot(npc.position.x - pos.x, npc.position.z - pos.z);
      if (d <= range && this._hasLineOfSight(npc.position.x, npc.position.z, pos.x, pos.z)) {
        npc.witnessState = 'ALERTED';
        npc.state = 'REACTING';
        npc._reactTimer = 2.5;
        this.events.emit(GAMEPLAY_EVENTS.OFFENCE_WITNESSED, { incident, witnessId: npc.id });
        this.pendingReports.push({
          incident,
          witnessNpc: npc,
          timer: POLICE_CONFIG.detection.witnessReportDelaySec,
        });
        return; // One witness per incident prevents duplicate reporting
      }
    }
  }

  update(dt) {
    for (let i = this.pendingReports.length - 1; i >= 0; i -= 1) {
      const p = this.pendingReports[i];
      p.timer -= dt;
      if (p.timer <= 0) {
        if (!p.incident.reported) {
          p.witnessNpc.witnessState = 'REPORTING';
          this.crime.confirmIncidentReported(p.incident, p.witnessNpc.id);
        }
        p.witnessNpc.witnessState = 'RECOVERING';
        this.pendingReports.splice(i, 1);
      }
    }
  }

  clear() {
    this.pendingReports = [];
  }

  dispose() {
    this.clear();
    for (const u of this._unsubs) u();
    this._unsubs = [];
  }
}
