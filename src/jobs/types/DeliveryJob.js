import { GAMEPLAY_CONFIG } from '../../config/gameplay.config.js';
import { Interactable, INTERACTION_TYPES } from '../../interactions/Interactable.js';

/**
 * Shared delivery handler for Food Delivery, Parcel Delivery, and Courier jobs.
 * Manages inventory item collection (preventing duplicates), optional deadlines, and recipient handover.
 */
export class DeliveryJobController {
  /**
   * @param {import('../Job.js').Job} job
   * @param {object} deps
   */
  constructor(job, deps) {
    this.job = job;
    this.inventory = deps.inventory;
    this.interactions = deps.interactions;
    this.waypointManager = deps.waypointManager;
    this.onObjectiveCompleted = deps.onObjectiveCompleted ?? (() => {});
    this.onCompleted = deps.onCompleted ?? (() => {});
    this.onFailed = deps.onFailed ?? (() => {});

    this.stage = 'COLLECT'; // 'COLLECT' | 'DELIVER' | 'DONE'
    this._collected = false;
    this._pickupInteractId = `job_pickup_${this.job.id}`;
    this._dropInteractId = `job_drop_${this.job.id}`;
  }

  start(context) {
    this.stage = 'COLLECT';
    this._collected = false;
    this.job.stage = this.stage;
    const itemName = this.job.itemId === 'document_envelope' ? 'Document Envelope' : 'Delivery Package';
    this.job.currentObjective = `Collect ${itemName} at ${this.job.pickup.label}`;

    this.interactions?.register(
      new Interactable({
        id: this._pickupInteractId,
        type: INTERACTION_TYPES.PICKUP,
        name: `Collect ${itemName}`,
        promptLabel: `Collect ${itemName}`,
        position: this.job.pickup,
        radius: GAMEPLAY_CONFIG.jobs.onFootInteractRadius + 1.5,
        showMarker: true,
        isAvailable: () => this.stage === 'COLLECT' && !this._collected,
        onInteract: (ctx) => this.collectPackage(ctx),
      })
    );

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

  collectPackage(context) {
    if (this.stage !== 'COLLECT' || this._collected) return false;
    this._collected = true;
    const itemId = this.job.itemId ?? 'delivery_package';
    this.inventory?.addItem(itemId, 1);

    this.interactions?.unregister(this._pickupInteractId);

    this.stage = 'DELIVER';
    this.job.stage = this.stage;
    this.job.currentObjective = `Deliver to ${this.job.destination.label}`;

    this.interactions?.register(
      new Interactable({
        id: this._dropInteractId,
        type: INTERACTION_TYPES.DELIVERY,
        name: `Deliver to ${this.job.destination.label}`,
        promptLabel: `Deliver order to recipient`,
        position: this.job.destination,
        radius: GAMEPLAY_CONFIG.jobs.onFootInteractRadius + 1.5,
        showMarker: true,
        isAvailable: () => this.stage === 'DELIVER' && this.inventory?.hasItem(itemId, 1),
        onInteract: () => this.completeDelivery(),
      })
    );

    const pos = context?.focusPos ?? this.job.pickup;
    this.waypointManager?.setWaypoint(
      this.job.destination.x,
      this.job.destination.z,
      this.job.destination.label,
      'destination',
      pos,
      Boolean(context?.activeVehicle)
    );

    this.onObjectiveCompleted(this.job, 'Package collected');
    return true;
  }

  completeDelivery() {
    if (this.stage !== 'DELIVER') return false;
    const itemId = this.job.itemId ?? 'delivery_package';
    if (this.inventory && !this.inventory.hasItem(itemId, 1)) {
      return false;
    }

    this.inventory?.removeItem(itemId, 1);
    this.interactions?.unregister(this._dropInteractId);

    this.stage = 'DONE';
    this.job.stage = this.stage;
    this.job.currentObjective = 'Completed';
    this.onCompleted(this.job);
    return true;
  }

  update(dt) {
    if (this.stage === 'DONE') return;
    if (typeof this.job.remainingTimeSec === 'number') {
      this.job.remainingTimeSec = Math.max(0, this.job.remainingTimeSec - dt);
      if (this.job.remainingTimeSec === 0) {
        this.stage = 'DONE';
        this.onFailed(this.job, 'Delivery deadline expired');
      }
    }
  }

  cleanup() {
    this.interactions?.unregister(this._pickupInteractId);
    this.interactions?.unregister(this._dropInteractId);
    if (this._collected && this.stage !== 'DONE') {
      const itemId = this.job.itemId ?? 'delivery_package';
      if (this.inventory?.hasItem(itemId, 1)) {
        this.inventory.removeItem(itemId, 1);
      }
    }
  }
}
