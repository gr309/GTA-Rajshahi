import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Centralized serializable gameplay state, decoupled from Three.js scene objects.
 * Designed so future save/load can serialize `toJSON()` / `fromJSON()`.
 */
export class GameState {
  constructor() {
    this.money = GAMEPLAY_CONFIG.startingBalance;
    this.experience = 0;
    this.level = 1;

    /** @type {string | null} */
    this.currentJobId = null;
    /** @type {string[]} */
    this.completedJobIds = [];

    /** @type {Record<string, number>} */
    this.inventory = {};
    /** @type {string[]} */
    this.ownedItems = [];

    /** @type {{ x: number, z: number, label: string, kind: string } | null} */
    this.activeWaypoint = null;
    /** @type {{ x: number, z: number, label: string } | null} */
    this.customWaypoint = null;
    this.playTimeSeconds = 0;

    /** @type {string[]} */
    this.completedTutorialHints = [];

    this.worldState = {
      timeMinutes: 8 * 60 + 30, // 08:30 AM
      dayCount: 1,
      weatherId: 'CLEAR',
    };

    this.garage = {
      ownedVehicles: [], // [{ id, category, condition, fuel }]
      activeOwnedId: null,
    };

    /** @type {string[]} */
    this.discoveredLandmarks = [];
    /** @type {string[]} */
    this.achievements = [];

    this.stats = {
      jobsCompleted: 0,
      jobsFailed: 0,
      jobsCancelled: 0,
      totalEarnings: 0,
      totalSpent: 0,
      distanceTravelled: 0,
      passengerTripsCompleted: 0,
      deliveriesCompleted: 0,
      courierCompleted: 0,
    };

    /** @type {string[]} */
    this.unlockedActivities = [
      'auto-rickshaw-transport',
      'taxi-transport',
      'food-delivery',
      'parcel-delivery',
      'courier-walk',
    ];

    this.campaign = {
      currentChapterId: 'chapter-01',
      activeMissionId: null,
      completedMissionIds: [],
      failedMissionIds: [],
      completedChapterIds: [],
      unlockedChapters: ['chapter-01'],
    };

    this.law = {
      wantedPoints: 0,
      wantedLevel: 0,
      totalOffences: 0,
      arrestCount: 0,
      totalFinesPaid: 0,
      arrestHistory: [],
    };

    this.combat = {
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      selectedEquipment: 'unarmed',
      ownedEquipment: ['unarmed', 'bamboo_staff', 'paint_blaster'],
      ammo: { paint_blaster: 24 },
      defeatCount: 0,
      respawnCount: 0,
      medicalExpenses: 0,
      vehicleRepairExpenses: 0,
      damageDealt: 0,
      damageTaken: 0,
    };
  }

  /** Export plain JSON snapshot for future save/load support. */
  toJSON() {
    return {
      money: this.money,
      experience: this.experience,
      level: this.level,
      currentJobId: this.currentJobId,
      completedJobIds: [...this.completedJobIds],
      inventory: { ...this.inventory },
      ownedItems: [...this.ownedItems],
      activeWaypoint: this.activeWaypoint ? { ...this.activeWaypoint } : null,
      customWaypoint: this.customWaypoint ? { ...this.customWaypoint } : null,
      playTimeSeconds: this.playTimeSeconds,
      completedTutorialHints: [...this.completedTutorialHints],
      worldState: { ...this.worldState },
      garage: {
        ownedVehicles: this.garage.ownedVehicles.map((v) => ({ ...v })),
        activeOwnedId: this.garage.activeOwnedId,
      },
      discoveredLandmarks: [...this.discoveredLandmarks],
      achievements: [...this.achievements],
      stats: { ...this.stats },
      unlockedActivities: [...this.unlockedActivities],
      campaign: {
        ...this.campaign,
        completedMissionIds: [...this.campaign.completedMissionIds],
        failedMissionIds: [...this.campaign.failedMissionIds],
        completedChapterIds: [...this.campaign.completedChapterIds],
        unlockedChapters: [...this.campaign.unlockedChapters],
      },
      law: {
        ...this.law,
        arrestHistory: this.law.arrestHistory.map((a) => ({ ...a })),
      },
      combat: {
        ...this.combat,
        ownedEquipment: [...this.combat.ownedEquipment],
        ammo: { ...this.combat.ammo },
      },
    };
  }
}
