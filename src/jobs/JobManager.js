import { JOB_STATES } from './Job.js';
import { JobRegistry } from './JobRegistry.js';
import { JobGenerator } from './JobGenerator.js';
import { TransportJobController } from './types/TransportJob.js';
import { DeliveryJobController } from './types/DeliveryJob.js';
import { CourierJobController } from './types/CourierJob.js';
import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Orchestrates available contracts, single-active-job lifecycle, job provider markers,
 * reward payout (with duplicate-reward prevention), and map-switch cleanup.
 */
export class JobManager {
  /**
   * @param {{
   *   scene?: THREE.Scene | null,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   inventory: import('../inventory/InventoryManager.js').InventoryManager,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents
   * }} deps
   */
  constructor(deps) {
    this.scene = deps.scene ?? null;
    this.state = deps.gameState;
    this.economy = deps.economy;
    this.inventory = deps.inventory;
    this.interactions = deps.interactions;
    this.waypointManager = deps.waypointManager;
    this.events = deps.events;

    this.registry = new JobRegistry();
    this.generator = new JobGenerator(this.registry);

    /** @type {import('./Job.js').Job[]} */
    this.availableJobs = [];
    /** @type {import('./Job.js').Job | null} */
    this.activeJob = null;
    /** @type {TransportJobController | DeliveryJobController | CourierJobController | null} */
    this._activeController = null;

    this._nav = null;
    this._providerIds = [];
    /** @type {(() => void) | null} */
    this.onOpenJobBoardRequested = null;

    this._unsubArrest = this.events?.on?.(GAMEPLAY_EVENTS.PLAYER_ARRESTED, () => {
      if (this.activeJob) {
        this.failActiveJob('Arrested by police');
      }
    }) ?? null;
    this._unsubDefeat = this.events?.on?.(GAMEPLAY_EVENTS.PLAYER_DEFEATED, () => {
      if (this.activeJob) {
        this.failActiveJob('Player incapacitated');
      }
    }) ?? null;
  }

  /**
   * Generate valid jobs and place Job Provider desks on valid map locations.
   * Cancels any active job cleanly when switching maps.
   * @param {{
   *   roadGraph: import('../navigation/RoadGraph.js').RoadGraph,
   *   pedGraph: import('../navigation/PedestrianGraph.js').PedestrianGraph,
   *   routePlanner: import('../navigation/RoutePlanner.js').RoutePlanner
   * }} nav
   */
  buildForMap(nav) {
    if (this.activeJob) {
      this.cancelActiveJob('Map switched');
    }
    this._clearProviders();

    this._nav = nav;
    this.waypointManager?.setRoutePlanner(nav.routePlanner ?? null);
    this.availableJobs = this.generator.generateJobs(nav, 6);

    // Place 2 accessible Job Provider kiosks near Zero Point / main pedestrian nodes
    const anchors = [
      { id: 'job_provider_zero_point', name: 'Zero Point Dispatch Board (Fictional)', x: 8, z: -8 },
      { id: 'job_provider_south', name: 'Bazar Rider Stand (Fictional)', x: -10, z: 10 },
    ];

    for (const a of anchors) {
      let x = a.x;
      let z = a.z;
      if (nav.pedGraph?.nodeCount > 0) {
        const nearest = nav.pedGraph.nearestNode(x, z);
        if (nearest) { x = nearest.x; z = nearest.z; }
      }
      this._providerIds.push(a.id);
      this.interactions?.register(
        new Interactable({
          id: a.id,
          type: INTERACTION_TYPES.JOB_PROVIDER,
          name: a.name,
          promptLabel: `Open Jobs at ${a.name}`,
          position: { x, y: 0, z },
          radius: 3.6,
          showMarker: true,
          onInteract: () => {
            this.onOpenJobBoardRequested?.();
          },
        })
      );
    }
  }

  /**
   * Accept an available job by ID. Enforces single active job & player level requirements.
   * @param {string} jobId
   * @param {any} [context={}]
   */
  acceptJob(jobId, context = {}) {
    if (this.activeJob) {
      return { ok: false, reason: 'Finish or cancel your active job first' };
    }
    const idx = this.availableJobs.findIndex((j) => j.id === jobId);
    if (idx === -1) {
      return { ok: false, reason: 'Job not found' };
    }
    const job = this.availableJobs[idx];
    if (this.state.level < job.minLevel) {
      return { ok: false, reason: `Requires Level ${job.minLevel}` };
    }

    this.availableJobs.splice(idx, 1);
    job.state = JOB_STATES.IN_PROGRESS;
    this.activeJob = job;
    this.state.currentJobId = job.id;

    const controllerDeps = {
      scene: this.scene,
      inventory: this.inventory,
      interactions: this.interactions,
      waypointManager: this.waypointManager,
      onObjectiveCompleted: (j, note) => {
        this.events.emit(GAMEPLAY_EVENTS.OBJECTIVE_COMPLETED, { job: j, note });
      },
      onCompleted: (j) => this._finishJobSuccess(j),
      onFailed: (j, reason) => this.failActiveJob(reason),
    };

    if (job.category === 'transport') {
      this._activeController = new TransportJobController(job, controllerDeps);
    } else if (job.category === 'courier') {
      this._activeController = new CourierJobController(job, controllerDeps);
    } else {
      this._activeController = new DeliveryJobController(job, controllerDeps);
    }

    this.events.emit(GAMEPLAY_EVENTS.JOB_ACCEPTED, { job });
    this.events.emit(GAMEPLAY_EVENTS.JOB_STARTED, { job });
    this._activeController.start(context);

    return { ok: true, job };
  }

  /** Complete active job and pay out reward exactly once. */
  _finishJobSuccess(job) {
    if (!this.activeJob || this.activeJob.id !== job.id) return;
    if (job.state === JOB_STATES.COMPLETED || job.rewardPaid) return;

    job.state = JOB_STATES.COMPLETED;
    job.rewardPaid = true;

    const pay = this.economy.rewardJob(job.id, job.reward, `Completed: ${job.title}`);
    this._cleanupActiveJob();
    this.waypointManager?.clearWaypoint();

    this.events.emit(GAMEPLAY_EVENTS.JOB_COMPLETED, {
      job,
      reward: pay.ok ? job.reward : 0,
      balance: pay.balance,
    });

    // Replenish available job pool
    if (this._nav && this.availableJobs.length < 5) {
      const fresh = this.generator.generateJobs(this._nav, 2);
      this.availableJobs.push(...fresh);
    }
  }

  cancelActiveJob(reason = 'Cancelled by player') {
    if (!this.activeJob) return { ok: false, reason: 'No active job' };
    const job = this.activeJob;
    job.state = JOB_STATES.CANCELLED;
    this._cleanupActiveJob();
    this.waypointManager?.clearWaypoint();

    this.events.emit(GAMEPLAY_EVENTS.JOB_CANCELLED, { job, reason });
    return { ok: true, job };
  }

  failActiveJob(reason = 'Job failed') {
    if (!this.activeJob) return { ok: false, reason: 'No active job' };
    const job = this.activeJob;
    job.state = JOB_STATES.FAILED;
    this._cleanupActiveJob();
    this.waypointManager?.clearWaypoint();

    this.events.emit(GAMEPLAY_EVENTS.JOB_FAILED, { job, reason });
    return { ok: true, job };
  }

  /**
   * Restore an active job from a saved snapshot, or cancel cleanly if already completed or invalid.
   * Prevents duplicate payments by checking `completedJobIds`.
   */
  restoreJobSnapshot(snapshot, context = {}) {
    if (!snapshot || !snapshot.id || this.state.completedJobIds.includes(snapshot.id)) {
      this._cleanupActiveJob();
      return { ok: false, reason: 'Saved job was already completed or invalid.' };
    }
    const idx = this.availableJobs.findIndex((j) => j.id === snapshot.id || j.type === snapshot.type);
    if (idx === -1) {
      this._cleanupActiveJob();
      return { ok: false, reason: 'Saved job is no longer available on this map.' };
    }
    const job = this.availableJobs[idx];
    if (snapshot.pickup) job.pickup = { ...snapshot.pickup };
    if (snapshot.dropoff) job.dropoff = { ...snapshot.dropoff };
    if (typeof snapshot.remainingSeconds === 'number') {
      job.remainingSeconds = Math.max(5, snapshot.remainingSeconds);
    }
    const res = this.acceptJob(job.id, context);
    return res;
  }

  _cleanupActiveJob() {
    this._activeController?.cleanup();
    this._activeController = null;
    this.activeJob = null;
    this.state.currentJobId = null;
  }

  update(dt, context) {
    if (!this.activeJob || !this._activeController) return;
    if (this.activeJob.requiredVehicleType && context?.activeVehicle?.condition?.isDisabled) {
      this.failActiveJob('Required vehicle disabled');
      return;
    }
    this._activeController.update(dt, context);
  }

  _clearProviders() {
    for (const id of this._providerIds) {
      this.interactions?.unregister(id);
    }
    this._providerIds = [];
  }

  dispose() {
    this._unsubArrest?.();
    this._unsubArrest = null;
    this._unsubDefeat?.();
    this._unsubDefeat = null;
    this._cleanupActiveJob();
    this._clearProviders();
    this.availableJobs = [];
  }
}
