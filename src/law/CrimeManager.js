import { OffenceRegistry } from './OffenceRegistry.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Evaluates and records fictional offences with cooldown deduplication
 * so repeated contact frames never spam duplicate wanted points.
 */
export class CrimeManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   * @param {import('./WantedManager.js').WantedManager} wantedManager
   */
  constructor(gameState, events, wantedManager) {
    this.state = gameState;
    this.events = events;
    this.wanted = wantedManager;
    this.registry = new OffenceRegistry();

    /** @type {Map<string, number>} offenceKey -> lastTimestampMs */
    this._cooldowns = new Map();
    this._incidentSeq = 0;
    this._simTimeSec = 0;

    /** @type {Array<{ id: string, position: {x:number,z:number}, radius: number }>} */
    this.restrictedZones = [];
  }

  update(dt, context = {}) {
    this._simTimeSec += dt;

    // Check restricted zones
    const pos = context.focusPos;
    if (pos && this.restrictedZones.length > 0) {
      for (const z of this.restrictedZones) {
        if (Math.hypot(pos.x - z.position.x, pos.z - z.position.z) <= z.radius) {
          this.reportOffence('RESTRICTED_ZONE', pos, { targetId: z.id, immediate: true });
        }
      }
    }
  }

  /**
   * Attempt to register an offence. Returns incident object if accepted, or null if on cooldown.
   * @param {string} offenceId
   * @param {{ x: number, z: number }} position
   * @param {{ targetId?: string, immediate?: boolean, speedMs?: number }} [meta={}]
   */
  reportOffence(offenceId, position, meta = {}) {
    const def = this.registry.get(offenceId);
    if (!def) return null;

    // Filter low-speed accidental contact
    if (offenceId === 'VEHICLE_COLLISION' && typeof meta.speedMs === 'number' && meta.speedMs < 4.5) {
      return null;
    }
    if (offenceId === 'PEDESTRIAN_COLLISION' && typeof meta.speedMs === 'number' && meta.speedMs < 2.2) {
      return null;
    }

    const key = meta.targetId ? `${offenceId}:${meta.targetId}` : offenceId;
    const lastTime = this._cooldowns.get(key) ?? -9999;
    if (this._simTimeSec - lastTime < (def.cooldownSec ?? 5)) {
      return null;
    }
    this._cooldowns.set(key, this._simTimeSec);

    this.state.law.totalOffences += 1;
    const incident = {
      id: `inc_${++this._incidentSeq}`,
      offenceId: def.id,
      label: def.label,
      severity: def.severity,
      wantedPoints: def.wantedPoints,
      detectionRadius: def.detectionRadius,
      requiresWitness: def.requiresWitness,
      position: { x: position?.x ?? 0, z: position?.z ?? 0 },
      reported: false,
      simTime: this._simTimeSec,
    };

    this.events.emit(GAMEPLAY_EVENTS.OFFENCE_COMMITTED, { incident });

    // Direct police/immediate offences skip witness delay
    if (!def.requiresWitness || meta.immediate) {
      this.confirmIncidentReported(incident, 'direct');
    }

    return incident;
  }

  /** Called by WitnessManager or direct police sight to escalate wanted points. */
  confirmIncidentReported(incident, reporterId = 'witness') {
    if (!incident || incident.reported) return false;
    incident.reported = true;
    this.events.emit(GAMEPLAY_EVENTS.OFFENCE_REPORTED, { incident, reporterId });
    this.wanted.addWantedPoints(incident.wantedPoints, incident);
    return true;
  }

  resetCooldowns() {
    this._cooldowns.clear();
  }
}
