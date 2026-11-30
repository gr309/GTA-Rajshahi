import { GAMEPLAY_CONFIG } from '../../config/gameplay.config.js';
import { NPC } from '../../npc/NPC.js';

/**
 * Shared passenger transportation handler for Auto-Rickshaw and Taxi (Sedan) jobs.
 * Avoids duplicating pickup, boarding, waypoint handoff, and drop-off logic.
 */
export class TransportJobController {
  /**
   * @param {import('../Job.js').Job} job
   * @param {object} deps
   */
  constructor(job, deps) {
    this.job = job;
    this.scene = deps.scene ?? null;
    this.waypointManager = deps.waypointManager ?? null;
    this.onObjectiveCompleted = deps.onObjectiveCompleted ?? (() => {});
    this.onCompleted = deps.onCompleted ?? (() => {});

    /** @type {NPC | null} */
    this.passenger = null;
    this.stage = 'PICKUP'; // 'PICKUP' | 'DROP_OFF' | 'DONE'
  }

  start(context) {
    this.stage = 'PICKUP';
    const vehLabel = this.job.requiredVehicleType === 'auto-rickshaw' ? 'Auto-Rickshaw' : 'Urban Sedan';
    this.job.stage = this.stage;
    this.job.currentObjective = `Drive an ${vehLabel} to pick up passenger`;

    // Spawn dedicated job NPC outside PopulationManager despawn pool
    this.passenger = new NPC(
      `job_passenger_${this.job.id}`,
      this.job.pickup.x,
      this.job.pickup.z,
      0xf59e0b
    );
    this.passenger.state = 'WAITING';
    if (this.scene) {
      this.scene.add(this.passenger.group);
    }

    const pos = context?.focusPos ?? this.job.pickup;
    this.waypointManager?.setWaypoint(
      this.job.pickup.x,
      this.job.pickup.z,
      this.job.pickup.label,
      'pickup',
      pos,
      Boolean(context?.activeVehicle)
    );
  }

  update(_dt, context) {
    if (this.stage === 'DONE') return;

    const veh = context?.activeVehicle ?? null;
    const isEligible = Boolean(veh && veh.config?.id === this.job.requiredVehicleType);
    const speedMs = veh ? Math.abs(veh.forwardSpeed) : 999;
    const isStopped = speedMs <= GAMEPLAY_CONFIG.jobs.vehicleStopSpeedMs;

    if (this.stage === 'PICKUP') {
      if (!isEligible || !isStopped) return;
      const dist = Math.hypot(
        veh.position.x - this.job.pickup.x,
        veh.position.z - this.job.pickup.z
      );
      if (dist <= GAMEPLAY_CONFIG.jobs.pickupRadius) {
        // Passenger boards vehicle
        if (this.passenger) {
          this.passenger.state = 'TRAVELLING';
          this.passenger.group.visible = false;
        }
        this.stage = 'DROP_OFF';
        this.job.stage = this.stage;
        this.job.currentObjective = `Drive passenger to ${this.job.destination.label}`;

        this.waypointManager?.setWaypoint(
          this.job.destination.x,
          this.job.destination.z,
          this.job.destination.label,
          'destination',
          veh.position,
          true
        );
        this.onObjectiveCompleted(this.job, 'Passenger picked up');
      }
    } else if (this.stage === 'DROP_OFF') {
      if (!isEligible || !isStopped) return;
      const dist = Math.hypot(
        veh.position.x - this.job.destination.x,
        veh.position.z - this.job.destination.z
      );
      if (dist <= GAMEPLAY_CONFIG.jobs.deliveryRadius) {
        // Passenger exits safely
        if (this.passenger) {
          this.passenger.position.set(this.job.destination.x + 1.4, 0, this.job.destination.z + 1.4);
          this.passenger.syncTransform();
          this.passenger.group.visible = true;
          this.passenger.state = 'COMPLETED';
        }
        this.stage = 'DONE';
        this.job.stage = this.stage;
        this.job.currentObjective = 'Completed';
        this.onCompleted(this.job);
      }
    }
  }

  cleanup() {
    if (this.passenger) {
      if (this.scene && this.passenger.group.parent === this.scene) {
        this.scene.remove(this.passenger.group);
      }
      this.passenger.dispose();
      this.passenger = null;
    }
  }
}
