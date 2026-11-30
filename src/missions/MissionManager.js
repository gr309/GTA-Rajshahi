import { MISSION_STATES } from './MissionState.js';
import { Mission } from './Mission.js';
import { MissionCheckpoint } from './MissionCheckpoint.js';
import { ObjectiveManager } from './ObjectiveManager.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Orchestrates story mission availability, prerequisites, active objective sequencing,
 * timers, failure/retry, and idempotent rewards.
 */
export class MissionManager {
  /**
   * @param {{
   *   registry: import('./MissionRegistry.js').MissionRegistry,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   progression: import('../gameplay/ProgressionManager.js').ProgressionManager,
   *   inventory: import('../inventory/InventoryManager.js').InventoryManager,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager,
   *   storyCharacters: import('../npc/StoryCharacterManager.js').StoryCharacterManager,
   *   dialogueManager: import('../dialogue/DialogueManager.js').DialogueManager
   * }} deps
   */
  constructor(deps) {
    this.registry = deps.registry;
    this.state = deps.gameState;
    this.events = deps.events;
    this.economy = deps.economy;
    this.progression = deps.progression;
    this.inventory = deps.inventory;
    this.interactions = deps.interactions;
    this.waypointManager = deps.waypointManager;
    this.storyCharacters = deps.storyCharacters;
    this.dialogueManager = deps.dialogueManager;

    this.checkpoint = new MissionCheckpoint();
    this.objectiveManager = new ObjectiveManager({
      events: this.events,
      interactions: this.interactions,
      inventory: this.inventory,
      waypointManager: this.waypointManager,
      storyCharacters: this.storyCharacters,
      dialogueManager: this.dialogueManager,
      gameState: this.state,
      checkpoint: this.checkpoint,
      onAllCompleted: () => this._advanceObjective(),
    });

    /** @type {Map<string, Mission>} */
    this.missions = new Map();
    /** @type {Mission | null} */
    this.activeMission = null;

    this._nav = null;
    this._unsubLaw = [
      this.events.on(GAMEPLAY_EVENTS.PLAYER_ARRESTED, () => {
        if (this.activeMission?.def?.failOnArrest) {
          this.failActiveMission('Arrested during mission');
        }
      }),
      this.events.on(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, ({ level }) => {
        const maxW = this.activeMission?.def?.maxWantedLevel;
        if (typeof maxW === 'number' && level > maxW) {
          this.failActiveMission(`Wanted level exceeded ${maxW} stars`);
        }
      }),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_DEFEATED, () => {
        if (this.activeMission) {
          this.failActiveMission('Player incapacitated');
        }
      }),
    ];
    this._initMissions();
  }

  _initMissions() {
    this.missions.clear();
    for (const def of this.registry.list()) {
      this.missions.set(def.id, new Mission(def));
    }
    this.refreshAvailability();
  }

  syncFromRegistry() {
    this._initMissions();
  }

  /** Update LOCKED -> AVAILABLE based on prerequisites & player level. */
  refreshAvailability() {
    const completed = new Set(this.state.campaign.completedMissionIds);
    const failed = new Set(this.state.campaign.failedMissionIds);

    for (const m of this.missions.values()) {
      if (completed.has(m.id)) {
        m.state = MISSION_STATES.COMPLETED;
        m.rewardPaid = true;
        continue;
      }
      if (this.activeMission?.id === m.id) continue;
      if (failed.has(m.id)) {
        m.state = MISSION_STATES.FAILED;
        continue;
      }

      const prereqsMet = m.prerequisites.every((pid) => completed.has(pid));
      const levelMet = this.state.level >= m.minLevel;
      const nextState = prereqsMet && levelMet ? MISSION_STATES.AVAILABLE : MISSION_STATES.LOCKED;
      if (m.state !== nextState && nextState === MISSION_STATES.AVAILABLE) {
        m.state = MISSION_STATES.AVAILABLE;
        this.events.emit(GAMEPLAY_EVENTS.MISSION_AVAILABLE, { mission: m });
      } else {
        m.state = nextState;
      }
    }
  }

  buildForMap(nav) {
    this._nav = nav;
    this.objectiveManager.setNavigation(nav);

    // Handle active mission cleanly on map switch: suspend/reset temporary markers without losing history
    if (this.activeMission) {
      this.objectiveManager.clear();
      this.checkpoint.cleanupTemporaryItems(this.inventory);
      this.activeMission.state = MISSION_STATES.FAILED;
      if (!this.state.campaign.failedMissionIds.includes(this.activeMission.id)) {
        this.state.campaign.failedMissionIds.push(this.activeMission.id);
      }
      this.activeMission = null;
      this.state.campaign.activeMissionId = null;
    }
    this.refreshAvailability();
  }

  /**
   * Start an AVAILABLE or FAILED (retryable) mission.
   * @param {string} missionId
   * @param {any} [context={}]
   */
  startMission(missionId, context = {}) {
    this.refreshAvailability();
    if (this.activeMission) {
      return { ok: false, reason: 'Finish or abandon your active story mission first' };
    }

    const mission = this.missions.get(missionId);
    if (!mission) return { ok: false, reason: 'Mission not found' };
    if (mission.state === MISSION_STATES.COMPLETED) {
      return { ok: false, reason: 'Mission already completed' };
    }
    if (mission.state === MISSION_STATES.LOCKED) {
      return { ok: false, reason: 'Prerequisites or level not met' };
    }
    if (mission.state === MISSION_STATES.FAILED && !mission.retryable) {
      return { ok: false, reason: 'Mission cannot be retried' };
    }

    const wasFailed = mission.state === MISSION_STATES.FAILED;
    if (wasFailed) {
      this.state.campaign.failedMissionIds = this.state.campaign.failedMissionIds.filter((id) => id !== mission.id);
    }

    mission.state = MISSION_STATES.IN_PROGRESS;
    mission.objectiveIndex = 0;
    mission.remainingTimeSec = mission.timeLimitSec;

    this.activeMission = mission;
    this.state.campaign.activeMissionId = mission.id;

    this.events.emit(
      wasFailed ? GAMEPLAY_EVENTS.MISSION_RESTARTED : GAMEPLAY_EVENTS.MISSION_STARTED,
      { mission }
    );

    const firstObj = mission.currentObjectiveDef;
    if (firstObj) {
      this.objectiveManager.activate(firstObj, context);
      this.events.emit(GAMEPLAY_EVENTS.MISSION_OBJECTIVE_STARTED, {
        mission,
        objective: firstObj,
      });
    } else {
      this._completeActiveMission();
    }

    return { ok: true, mission };
  }

  restartMission(missionId, context = {}) {
    const mission = this.missions.get(missionId);
    if (!mission) return { ok: false, reason: 'Mission not found' };
    if (this.activeMission?.id === missionId) {
      this.failActiveMission('Restarting mission');
    }
    this.checkpoint.cleanupTemporaryItems(this.inventory);
    return this.startMission(missionId, context);
  }

  /** Route story NPC E-key interaction to active objective or start an available mission from giver. */
  handleNpcInteraction(npcId, context = {}) {
    if (this.activeMission && this.objectiveManager.handleNpcInteraction(npcId)) {
      return true;
    }

    // If no active mission, check if this NPC offers an AVAILABLE mission
    if (!this.activeMission) {
      this.refreshAvailability();
      for (const m of this.missions.values()) {
        if (m.state === MISSION_STATES.AVAILABLE && m.giver === npcId) {
          this.startMission(m.id, context);
          // Immediately evaluate if first objective is TALK_TO_NPC for this same giver
          this.objectiveManager.handleNpcInteraction(npcId);
          return true;
        }
      }
    }
    return false;
  }

  _advanceObjective() {
    const m = this.activeMission;
    if (!m) return;
    const completedDef = m.currentObjectiveDef;
    this.events.emit(GAMEPLAY_EVENTS.MISSION_OBJECTIVE_COMPLETED, {
      mission: m,
      objective: completedDef,
    });

    m.objectiveIndex += 1;
    const nextDef = m.currentObjectiveDef;
    if (nextDef) {
      this.objectiveManager.activate(nextDef, {});
      this.events.emit(GAMEPLAY_EVENTS.MISSION_OBJECTIVE_STARTED, {
        mission: m,
        objective: nextDef,
      });
    } else {
      this._completeActiveMission();
    }
  }

  _completeActiveMission() {
    const m = this.activeMission;
    if (!m || m.state === MISSION_STATES.COMPLETED) return;

    m.state = MISSION_STATES.COMPLETED;
    this.objectiveManager.clear();
    this.checkpoint.cleanupTemporaryItems(this.inventory);
    this.waypointManager?.clearWaypoint();

    if (!this.state.campaign.completedMissionIds.includes(m.id)) {
      this.state.campaign.completedMissionIds.push(m.id);
    }

    let paidMoney = 0;
    if (!m.rewardPaid) {
      m.rewardPaid = true;
      if (m.rewards.money > 0) {
        const pay = this.economy.rewardJob(`mission_${m.id}`, m.rewards.money, `Mission: ${m.title}`);
        if (pay.ok) paidMoney = m.rewards.money;
      }
      if (m.rewards.xp > 0) {
        this.progression.addExperience(m.rewards.xp);
      }
      for (const item of m.rewards.items ?? []) {
        this.inventory?.addItem(item.itemId, item.qty ?? 1);
      }
    }

    this.activeMission = null;
    this.state.campaign.activeMissionId = null;

    this.events.emit(GAMEPLAY_EVENTS.MISSION_COMPLETED, {
      mission: m,
      money: paidMoney,
      xp: m.rewards.xp,
    });
    this.refreshAvailability();
  }

  failActiveMission(reason = 'Mission failed') {
    const m = this.activeMission;
    if (!m) return { ok: false };

    m.state = MISSION_STATES.FAILED;
    this.objectiveManager.clear();
    this.checkpoint.cleanupTemporaryItems(this.inventory);
    this.waypointManager?.clearWaypoint();

    if (!this.state.campaign.failedMissionIds.includes(m.id)) {
      this.state.campaign.failedMissionIds.push(m.id);
    }

    this.activeMission = null;
    this.state.campaign.activeMissionId = null;

    this.events.emit(GAMEPLAY_EVENTS.MISSION_FAILED, { mission: m, reason });
    return { ok: true, mission: m };
  }

  /** Set minimap waypoint to an available mission's start anchor (Track in Journal). */
  trackMission(missionId, fromPos = null, isDriving = false) {
    const m = this.missions.get(missionId);
    if (!m || m.state !== MISSION_STATES.AVAILABLE) return false;
    const ch = this.storyCharacters?.getCharacter(m.giver);
    const target = ch?.position ?? m.startAnchor;
    this.waypointManager?.setWaypoint(
      target.x,
      target.z,
      `${m.title} (${ch?.def?.name ?? m.giver})`,
      'mission',
      fromPos,
      isDriving
    );
    return true;
  }

  update(dt, context = {}) {
    if (!this.activeMission) return;

    if (typeof this.activeMission.remainingTimeSec === 'number') {
      this.activeMission.remainingTimeSec = Math.max(0, this.activeMission.remainingTimeSec - dt);
      if (this.activeMission.remainingTimeSec === 0) {
        this.failActiveMission('Time limit exceeded');
        return;
      }
    }

    this.objectiveManager.update(dt, context);
  }

  dispose() {
    for (const u of this._unsubLaw) u();
    this._unsubLaw = [];
    this.objectiveManager.clear();
    this.activeMission = null;
  }
}
