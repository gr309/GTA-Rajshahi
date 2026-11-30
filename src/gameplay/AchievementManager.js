import { GAMEPLAY_EVENTS } from './GameplayEvents.js';

export const ACHIEVEMENT_DEFS = [
  { id: 'first_job', title: 'First Honest Taka', desc: 'Complete your first job in Rajshahi.', xp: 50 },
  { id: 'first_mission', title: 'Padma Storyteller', desc: 'Complete a Chapter 1 story mission.', xp: 60 },
  { id: 'first_landmark', title: 'Rajshahi Explorer', desc: 'Discover your first verified landmark.', xp: 40 },
  { id: 'explorer_5', title: 'City Cartographer', desc: 'Discover 5 verified Rajshahi landmarks.', xp: 100 },
  { id: 'distance_2km', title: 'Road Runner', desc: 'Travel 2,000 meters across Rajshahi.', xp: 80 },
  { id: 'vehicle_owner', title: 'Keys in Hand', desc: 'Purchase a vehicle from a Rajshahi Garage.', xp: 100 },
  { id: 'chapter_1', title: 'Chapter 1 Complete', desc: 'Complete all 10 Chapter 1 story missions.', xp: 250 },
  { id: 'wealth_2000', title: 'Zero Point Merchant', desc: 'Hold ৳2,000 or more at once.', xp: 120 },
];

/**
 * Tracks gameplay milestones, unlocks achievements idempotently, and awards XP bonuses.
 */
export class AchievementManager {
  /**
   * @param {{
   *   gameState: import('./GameState.js').GameState,
   *   progression: import('./ProgressionManager.js').ProgressionManager,
   *   events: import('./GameplayEvents.js').GameplayEvents,
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.progression = deps.progression;
    this.events = deps.events;

    this._unsubs = [
      this.events.on(GAMEPLAY_EVENTS.JOB_COMPLETED, () => this.unlock('first_job')),
      this.events.on(GAMEPLAY_EVENTS.MISSION_COMPLETED, () => this.unlock('first_mission')),
      this.events.on(GAMEPLAY_EVENTS.CHAPTER_COMPLETED, () => this.unlock('chapter_1')),
      this.events.on(GAMEPLAY_EVENTS.VEHICLE_PURCHASED, () => this.unlock('vehicle_owner')),
      this.events.on(GAMEPLAY_EVENTS.LANDMARK_DISCOVERED, ({ totalDiscovered }) => {
        this.unlock('first_landmark');
        if (totalDiscovered >= 5) this.unlock('explorer_5');
      }),
      this.events.on(GAMEPLAY_EVENTS.MONEY_CHANGED, ({ balance }) => {
        if (balance >= 2000) this.unlock('wealth_2000');
      }),
    ];
  }

  checkDistance() {
    if ((this.state.stats?.distanceTravelled ?? 0) >= 2000) {
      this.unlock('distance_2km');
    }
  }

  unlock(achievementId) {
    if (this.state.achievements.includes(achievementId)) return false;
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === achievementId);
    if (!def) return false;
    this.state.achievements.push(achievementId);
    this.progression?.addExperience(def.xp);
    this.events.emit(GAMEPLAY_EVENTS.ACHIEVEMENT_UNLOCKED, { achievement: def });
    return true;
  }

  dispose() {
    for (const u of this._unsubs) u();
    this._unsubs = [];
  }
}
