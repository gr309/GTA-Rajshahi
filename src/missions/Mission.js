import { MISSION_STATES } from './MissionState.js';

/**
 * Runtime instance of a data-driven story mission.
 */
export class Mission {
  /**
   * @param {object} def
   */
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.chapterId = def.chapterId ?? 'chapter-01';
    this.title = def.title;
    this.description = def.description;
    this.giver = def.giver;
    this.prerequisites = [...(def.prerequisites ?? [])];
    this.minLevel = def.minLevel ?? 1;
    this.startAnchor = def.startAnchor ? { ...def.startAnchor } : { x: 0, z: 0 };
    this.rewards = {
      money: def.rewards?.money ?? 0,
      xp: def.rewards?.xp ?? 0,
      items: def.rewards?.items ?? [],
    };
    this.timeLimitSec = def.timeLimitSec ?? null;
    this.retryable = def.retryable !== false;

    this.state = MISSION_STATES.LOCKED;
    this.objectiveIndex = 0;
    this.remainingTimeSec = this.timeLimitSec;
    this.rewardPaid = false;
  }

  get currentObjectiveDef() {
    return this.def.objectives?.[this.objectiveIndex] ?? null;
  }
}
