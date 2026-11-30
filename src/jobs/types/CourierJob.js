import { DeliveryJobController } from './DeliveryJob.js';

/**
 * Lightweight on-foot Courier job reusing DeliveryJobController with pedestrian-only guidance.
 */
export class CourierJobController extends DeliveryJobController {
  start(context) {
    super.start({ ...context, activeVehicle: null });
    this.job.currentObjective = `Walk to collect Document Envelope at ${this.job.pickup.label}`;
  }
}
