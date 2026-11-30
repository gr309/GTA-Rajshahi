import * as THREE from 'three';

export const POLICE_AI_STATES = {
  IDLE: 'IDLE',
  PATROLLING: 'PATROLLING',
  DISPATCHED: 'DISPATCHED',
  INVESTIGATING: 'INVESTIGATING',
  PURSUING: 'PURSUING',
  SEARCHING: 'SEARCHING',
  APPROACHING_PLAYER: 'APPROACHING_PLAYER',
  WARNING: 'WARNING',
  ARRESTING: 'ARRESTING',
  RETURNING: 'RETURNING',
  DESPAWNING: 'DESPAWNING',
};

/**
 * Attaches a lightweight procedural red/blue roof light bar onto a Sedan vehicle.
 * @param {import('../vehicles/Vehicle.js').Vehicle} vehicle
 */
export function attachPoliceLightBar(vehicle) {
  const bar = new THREE.Group();
  bar.name = 'PoliceLightBar';
  bar.position.set(0, (vehicle.dimensions?.height ?? 1.5) + 0.04, -0.05);

  const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.22), redMat);
  red.position.x = -0.18;
  const blue = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.22), blueMat);
  blue.position.x = 0.18;

  bar.add(red, blue);
  vehicle.bodyPivot.add(bar);
  return { bar, redMat, blueMat };
}

/**
 * Wrapper representing either a Police Vehicle unit or an On-Foot Police Officer.
 */
export class PoliceUnit {
  /**
   * @param {{
   *   id: string,
   *   unitType: 'PATROL_CAR' | 'PURSUIT_CAR' | 'FOOT_OFFICER',
   *   entity: any,
   *   ai: any,
   *   isTemporary?: boolean
   * }} opts
   */
  constructor(opts) {
    this.id = opts.id;
    this.unitType = opts.unitType;
    this.entity = opts.entity; // Vehicle or NPC
    this.ai = opts.ai;
    this.isTemporary = Boolean(opts.isTemporary);

    this.aiState = POLICE_AI_STATES.PATROLLING;
    this.assignment = null;
    this.targetPos = null;
    this.available = true;
    this.priority = opts.unitType === 'PURSUIT_CAR' ? 2 : 1;
    this.activeDuration = 0;
    this.hasLineOfSight = false;
  }

  get position() {
    return this.entity.position;
  }

  dispose() {
    this.entity?.dispose?.();
  }
}
