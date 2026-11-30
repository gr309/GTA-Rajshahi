export const SAVE_SCHEMA_VERSION = 1;
export const GAME_VERSION = '1.0.0-alpha';

export const AUTOSAVE_SLOT_ID = 'autosave';
export const AUTOSAVE_BACKUP_SLOT_ID = 'autosave-backup';
export const MANUAL_SLOT_IDS = ['slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5'];
export const ALL_SAVE_SLOT_IDS = [AUTOSAVE_SLOT_ID, AUTOSAVE_BACKUP_SLOT_ID, ...MANUAL_SLOT_IDS];
export const VISIBLE_SAVE_SLOT_IDS = [AUTOSAVE_SLOT_ID, ...MANUAL_SLOT_IDS];

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Build a versioned, strictly serializable save payload.
 * Never includes Three.js objects, WebGL resources, DOM elements, or listeners.
 * @param {object} opts
 */
export function createSavePayload(opts = {}) {
  const now = new Date().toISOString();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    gameVersion: GAME_VERSION,
    saveId: opts.saveId ?? `save-${Date.now()}`,
    slotId: opts.slotId ?? AUTOSAVE_SLOT_ID,
    label: opts.label ?? (opts.slotId === AUTOSAVE_SLOT_ID ? 'Autosave' : `Manual Save`),
    createdAt: opts.createdAt ?? now,
    updatedAt: now,
    playTimeSeconds: Number(opts.playTimeSeconds) || 0,
    world: opts.world ?? {
      activeMapId: 'shaheb-bazar',
    },
    player: opts.player ?? {
      position: { x: 0, y: 0.05, z: 0 },
      yaw: 0,
      isDriving: false,
      occupiedVehicleId: null,
    },
    economy: opts.economy ?? {
      money: 500,
      totalEarnings: 0,
      totalSpent: 0,
      transactions: [],
    },
    inventory: opts.inventory ?? {
      items: {},
      ownedItems: [],
    },
    progression: opts.progression ?? {
      experience: 0,
      level: 1,
      unlockedActivities: [],
    },
    campaign: opts.campaign ?? {
      currentChapterId: 'chapter-01',
      activeMissionId: null,
      activeObjectiveIndex: 0,
      completedMissionIds: [],
      failedMissionIds: [],
      completedChapterIds: [],
      unlockedChapters: ['chapter-01'],
    },
    jobs: opts.jobs ?? {
      currentJobId: null,
      completedJobIds: [],
      activeJobSnapshot: null,
    },
    law: opts.law ?? {
      wantedPoints: 0,
      wantedLevel: 0,
      totalOffences: 0,
      arrestCount: 0,
      totalFinesPaid: 0,
      arrestHistory: [],
    },
    combat: opts.combat ?? {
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
    },
    vehicles: opts.vehicles ?? [],
    waypoints: opts.waypoints ?? {
      activeWaypoint: null,
      customWaypoint: null,
    },
    tutorial: opts.tutorial ?? {
      completedHints: [],
    },
    worldState: opts.worldState ?? {
      timeMinutes: 510,
      dayCount: 1,
      weatherId: 'CLEAR',
    },
    garage: opts.garage ?? {
      ownedVehicles: [],
      activeOwnedId: null,
    },
    discoveredLandmarks: opts.discoveredLandmarks ?? [],
    achievements: opts.achievements ?? [],
    statistics: opts.statistics ?? {
      jobsCompleted: 0,
      jobsFailed: 0,
      jobsCancelled: 0,
      totalEarnings: 0,
      totalSpent: 0,
      distanceTravelled: 0,
      passengerTripsCompleted: 0,
      deliveriesCompleted: 0,
      courierCompleted: 0,
    },
  };
}

/**
 * Lightweight summary stored in localStorage for instant Main Menu / Save Slot listing.
 * @param {any} save
 */
export function buildSaveSummary(save) {
  return {
    slotId: save.slotId,
    saveId: save.saveId,
    label: save.label ?? save.slotId,
    schemaVersion: save.schemaVersion,
    gameVersion: save.gameVersion,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    playTimeSeconds: Math.round(Number(save.playTimeSeconds) || 0),
    activeMapId: save.world?.activeMapId ?? 'shaheb-bazar',
    level: save.progression?.level ?? 1,
    money: save.economy?.money ?? 500,
    completedMissionsCount: save.campaign?.completedMissionIds?.length ?? 0,
  };
}
