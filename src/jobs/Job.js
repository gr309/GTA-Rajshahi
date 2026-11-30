export const JOB_STATES = {
  AVAILABLE: 'AVAILABLE',
  ACCEPTED: 'ACCEPTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
};

/**
 * Base job entity representing a contract offered to the player.
 */
export class Job {
  /**
   * @param {{
   *   id: string,
   *   typeId: string,
   *   category: 'transport' | 'delivery' | 'courier',
   *   providerName: string,
   *   title: string,
   *   description: string,
   *   pickup: { x: number, z: number, label: string },
   *   destination: { x: number, z: number, label: string },
   *   distanceM: number,
   *   reward: number,
   *   xpReward: number,
   *   requiredVehicleType?: string | null,
   *   itemId?: string | null,
   *   timeLimitSec?: number | null,
   *   minLevel?: number
   * }} opts
   */
  constructor(opts) {
    this.id = opts.id;
    this.typeId = opts.typeId;
    this.category = opts.category;
    this.providerName = opts.providerName;
    this.title = opts.title;
    this.description = opts.description;

    this.pickup = { ...opts.pickup };
    this.destination = { ...opts.destination };
    this.distanceM = opts.distanceM;
    this.reward = Math.round(opts.reward);
    this.xpReward = Math.round(opts.xpReward ?? 30);

    this.requiredVehicleType = opts.requiredVehicleType ?? null;
    this.itemId = opts.itemId ?? null;
    this.timeLimitSec = opts.timeLimitSec ?? null;
    this.remainingTimeSec = opts.timeLimitSec ?? null;
    this.minLevel = opts.minLevel ?? 1;

    this.state = JOB_STATES.AVAILABLE;
    this.stage = 'INIT';
    this.currentObjective = 'Accept job to begin';
    this.rewardPaid = false;
  }
}
