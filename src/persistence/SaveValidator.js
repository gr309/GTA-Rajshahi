import { GAME_CONFIG } from '../config/game.config.js';
import { COMBAT_CONFIG } from '../config/combat.config.js';
import { SAVE_SCHEMA_VERSION, MAX_IMPORT_BYTES } from './SaveSchema.js';
import { migrateSave } from './SaveMigration.js';

/**
 * Validate, sanitize, and clamp a save payload.
 * Filters unknown items/missions/maps safely without crashing.
 * @param {any} input
 * @param {{
 *   validMapIds?: Set<string>,
 *   validItemIds?: Set<string>,
 *   validMissionIds?: Set<string>,
 * }} [registries]
 * @returns {{ ok: boolean, data: any, warnings: string[], error: string | null }}
 */
export function validateSaveData(input, registries = {}) {
  if (typeof input === 'string') {
    if (input.length > MAX_IMPORT_BYTES) {
      return { ok: false, data: null, warnings: [], error: 'Save file exceeds maximum allowed size (2 MB).' };
    }
    try {
      input = JSON.parse(input);
    } catch {
      return { ok: false, data: null, warnings: [], error: 'Invalid JSON syntax in save data.' };
    }
  }

  const migrated = migrateSave(input);
  if (!migrated.ok) {
    return { ok: false, data: null, warnings: [], error: migrated.error };
  }

  const raw = migrated.data;
  const warnings = [];
  if (migrated.migrated) warnings.push('Migrated legacy save schema to v1.');

  if (typeof raw.saveId !== 'string' || !raw.saveId.trim()) {
    return { ok: false, data: null, warnings, error: 'Missing required field: saveId.' };
  }
  if (!raw.player || typeof raw.player !== 'object') {
    return { ok: false, data: null, warnings, error: 'Missing required section: player.' };
  }
  if (!raw.economy || typeof raw.economy !== 'object') {
    return { ok: false, data: null, warnings, error: 'Missing required section: economy.' };
  }

  const validMaps = registries.validMapIds ?? new Set(Object.keys(GAME_CONFIG.maps));
  let activeMapId = typeof raw.world?.activeMapId === 'string' ? raw.world.activeMapId : GAME_CONFIG.defaultMap;
  if (!validMaps.has(activeMapId)) {
    warnings.push(`Unknown map "${activeMapId}", falling back to ${GAME_CONFIG.defaultMap}.`);
    activeMapId = GAME_CONFIG.defaultMap;
  }

  const pos = raw.player.position ?? {};
  const playerPos = {
    x: finiteOr(pos.x, 0),
    y: clamp(finiteOr(pos.y, 0.05), -5, 100),
    z: finiteOr(pos.z, 0),
  };

  const money = Math.max(0, Math.round(finiteOr(raw.economy.money, 500)));
  const maxHp = clamp(Math.round(finiteOr(raw.combat?.maxHealth, COMBAT_CONFIG.health.playerMax)), 1, 500);
  const health = clamp(Math.round(finiteOr(raw.combat?.health, maxHp)), 0, maxHp);
  const maxSt = clamp(Math.round(finiteOr(raw.combat?.maxStamina, COMBAT_CONFIG.stamina.max)), 1, 500);
  const stamina = clamp(finiteOr(raw.combat?.stamina, maxSt), 0, maxSt);

  // Filter inventory items if registry provided
  const rawItems = raw.inventory?.items && typeof raw.inventory.items === 'object' ? raw.inventory.items : {};
  const cleanItems = {};
  for (const [itemId, qty] of Object.entries(rawItems)) {
    if (registries.validItemIds && !registries.validItemIds.has(itemId)) {
      warnings.push(`Ignored unknown inventory item "${itemId}".`);
      continue;
    }
    const cleanQty = Math.max(0, Math.floor(finiteOr(qty, 0)));
    if (cleanQty > 0) cleanItems[itemId] = cleanQty;
  }

  // Filter mission IDs if registry provided
  const filterMissions = (arr) => {
    if (!Array.isArray(arr)) return [];
    return arr.filter((id) => {
      if (typeof id !== 'string') return false;
      if (registries.validMissionIds && !registries.validMissionIds.has(id)) {
        warnings.push(`Ignored unknown mission "${id}".`);
        return false;
      }
      return true;
    });
  };

  const validEquipIds = new Set(Object.keys(COMBAT_CONFIG.equipment));
  const ownedEquip = Array.isArray(raw.combat?.ownedEquipment)
    ? raw.combat.ownedEquipment.filter((id) => validEquipIds.has(id))
    : ['unarmed', 'bamboo_staff', 'paint_blaster'];
  if (!ownedEquip.includes('unarmed')) ownedEquip.unshift('unarmed');
  const selectedEquipment = validEquipIds.has(raw.combat?.selectedEquipment)
    ? raw.combat.selectedEquipment
    : 'unarmed';

  const clean = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    gameVersion: typeof raw.gameVersion === 'string' ? raw.gameVersion : '0.12.0',
    saveId: raw.saveId,
    slotId: typeof raw.slotId === 'string' ? raw.slotId : 'autosave',
    label: typeof raw.label === 'string' ? raw.label.slice(0, 64) : 'Save',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    playTimeSeconds: Math.max(0, finiteOr(raw.playTimeSeconds, 0)),
    world: { activeMapId },
    player: {
      position: playerPos,
      yaw: finiteOr(raw.player.yaw, 0),
      isDriving: Boolean(raw.player.isDriving),
      occupiedVehicleId: typeof raw.player.occupiedVehicleId === 'string' ? raw.player.occupiedVehicleId : null,
    },
    economy: {
      money,
      totalEarnings: Math.max(0, Math.round(finiteOr(raw.economy.totalEarnings, 0))),
      totalSpent: Math.max(0, Math.round(finiteOr(raw.economy.totalSpent, 0))),
      transactions: Array.isArray(raw.economy.transactions) ? raw.economy.transactions.slice(-50) : [],
    },
    inventory: {
      items: cleanItems,
      ownedItems: Array.isArray(raw.inventory?.ownedItems) ? raw.inventory.ownedItems.filter((s) => typeof s === 'string') : [],
    },
    progression: {
      experience: Math.max(0, Math.round(finiteOr(raw.progression?.experience, 0))),
      level: Math.max(1, Math.floor(finiteOr(raw.progression?.level, 1))),
      unlockedActivities: Array.isArray(raw.progression?.unlockedActivities) ? [...raw.progression.unlockedActivities] : [],
    },
    campaign: {
      currentChapterId: typeof raw.campaign?.currentChapterId === 'string' ? raw.campaign.currentChapterId : 'chapter-01',
      activeMissionId:
        typeof raw.campaign?.activeMissionId === 'string' &&
        (!registries.validMissionIds || registries.validMissionIds.has(raw.campaign.activeMissionId))
          ? raw.campaign.activeMissionId
          : null,
      activeObjectiveIndex: Math.max(0, Math.floor(finiteOr(raw.campaign?.activeObjectiveIndex, 0))),
      completedMissionIds: filterMissions(raw.campaign?.completedMissionIds),
      failedMissionIds: filterMissions(raw.campaign?.failedMissionIds),
      completedChapterIds: Array.isArray(raw.campaign?.completedChapterIds) ? [...raw.campaign.completedChapterIds] : [],
      unlockedChapters: Array.isArray(raw.campaign?.unlockedChapters) && raw.campaign.unlockedChapters.length > 0
        ? [...raw.campaign.unlockedChapters]
        : ['chapter-01'],
    },
    jobs: {
      currentJobId: typeof raw.jobs?.currentJobId === 'string' ? raw.jobs.currentJobId : null,
      completedJobIds: Array.isArray(raw.jobs?.completedJobIds) ? raw.jobs.completedJobIds.filter((s) => typeof s === 'string') : [],
      activeJobSnapshot: raw.jobs?.activeJobSnapshot && typeof raw.jobs.activeJobSnapshot === 'object'
        ? { ...raw.jobs.activeJobSnapshot }
        : null,
    },
    law: {
      wantedPoints: clamp(finiteOr(raw.law?.wantedPoints, 0), 0, 1000),
      wantedLevel: clamp(Math.floor(finiteOr(raw.law?.wantedLevel, 0)), 0, 5),
      totalOffences: Math.max(0, Math.floor(finiteOr(raw.law?.totalOffences, 0))),
      arrestCount: Math.max(0, Math.floor(finiteOr(raw.law?.arrestCount, 0))),
      totalFinesPaid: Math.max(0, Math.round(finiteOr(raw.law?.totalFinesPaid, 0))),
      arrestHistory: Array.isArray(raw.law?.arrestHistory) ? raw.law.arrestHistory.slice(-20) : [],
    },
    combat: {
      health,
      maxHealth: maxHp,
      stamina,
      maxStamina: maxSt,
      selectedEquipment,
      ownedEquipment: ownedEquip,
      ammo: {
        paint_blaster: clamp(Math.floor(finiteOr(raw.combat?.ammo?.paint_blaster, 24)), 0, 999),
      },
      defeatCount: Math.max(0, Math.floor(finiteOr(raw.combat?.defeatCount, 0))),
      respawnCount: Math.max(0, Math.floor(finiteOr(raw.combat?.respawnCount, 0))),
      medicalExpenses: Math.max(0, Math.round(finiteOr(raw.combat?.medicalExpenses, 0))),
      vehicleRepairExpenses: Math.max(0, Math.round(finiteOr(raw.combat?.vehicleRepairExpenses, 0))),
      damageDealt: Math.max(0, Math.round(finiteOr(raw.combat?.damageDealt, 0))),
      damageTaken: Math.max(0, Math.round(finiteOr(raw.combat?.damageTaken, 0))),
    },
    vehicles: Array.isArray(raw.vehicles)
      ? raw.vehicles
          .filter((v) => v && typeof v === 'object' && typeof v.id === 'string' && typeof v.category === 'string')
          .map((v) => ({
            id: v.id,
            category: v.category,
            position: {
              x: finiteOr(v.position?.x, 0),
              y: finiteOr(v.position?.y, 0),
              z: finiteOr(v.position?.z, 0),
            },
            yaw: finiteOr(v.yaw, 0),
            ownership: typeof v.ownership === 'string' ? v.ownership : 'PLAYER_OWNED',
            condition: clamp(finiteOr(v.condition, 100), 0, 100),
            fuel: clamp(finiteOr(v.fuel, 100), 0, 100),
          }))
      : [],
    waypoints: {
      activeWaypoint: raw.waypoints?.activeWaypoint && typeof raw.waypoints.activeWaypoint === 'object'
        ? {
            x: finiteOr(raw.waypoints.activeWaypoint.x, 0),
            z: finiteOr(raw.waypoints.activeWaypoint.z, 0),
            label: String(raw.waypoints.activeWaypoint.label ?? 'Destination'),
            kind: String(raw.waypoints.activeWaypoint.kind ?? 'destination'),
          }
        : null,
      customWaypoint: raw.waypoints?.customWaypoint && typeof raw.waypoints.customWaypoint === 'object'
        ? {
            x: finiteOr(raw.waypoints.customWaypoint.x, 0),
            z: finiteOr(raw.waypoints.customWaypoint.z, 0),
            label: String(raw.waypoints.customWaypoint.label ?? 'Custom Waypoint'),
          }
        : null,
    },
    tutorial: {
      completedHints: Array.isArray(raw.tutorial?.completedHints)
        ? raw.tutorial.completedHints.filter((s) => typeof s === 'string')
        : [],
    },
    worldState: {
      timeMinutes: clamp(finiteOr(raw.worldState?.timeMinutes, 510), 0, 1439.9),
      dayCount: Math.max(1, Math.floor(finiteOr(raw.worldState?.dayCount, 1))),
      weatherId: typeof raw.worldState?.weatherId === 'string' ? raw.worldState.weatherId : 'CLEAR',
    },
    garage: {
      ownedVehicles: Array.isArray(raw.garage?.ownedVehicles) ? raw.garage.ownedVehicles.map((v) => ({ ...v })) : [],
      activeOwnedId: typeof raw.garage?.activeOwnedId === 'string' ? raw.garage.activeOwnedId : null,
    },
    discoveredLandmarks: Array.isArray(raw.discoveredLandmarks)
      ? raw.discoveredLandmarks.filter((s) => typeof s === 'string')
      : [],
    achievements: Array.isArray(raw.achievements)
      ? raw.achievements.filter((s) => typeof s === 'string')
      : [],
    statistics: {
      jobsCompleted: Math.max(0, Math.floor(finiteOr(raw.statistics?.jobsCompleted, 0))),
      jobsFailed: Math.max(0, Math.floor(finiteOr(raw.statistics?.jobsFailed, 0))),
      jobsCancelled: Math.max(0, Math.floor(finiteOr(raw.statistics?.jobsCancelled, 0))),
      totalEarnings: Math.max(0, Math.round(finiteOr(raw.statistics?.totalEarnings, 0))),
      totalSpent: Math.max(0, Math.round(finiteOr(raw.statistics?.totalSpent, 0))),
      distanceTravelled: Math.max(0, finiteOr(raw.statistics?.distanceTravelled, 0)),
      passengerTripsCompleted: Math.max(0, Math.floor(finiteOr(raw.statistics?.passengerTripsCompleted, 0))),
      deliveriesCompleted: Math.max(0, Math.floor(finiteOr(raw.statistics?.deliveriesCompleted, 0))),
      courierCompleted: Math.max(0, Math.floor(finiteOr(raw.statistics?.courierCompleted, 0))),
    },
  };

  return { ok: true, data: clean, warnings, error: null };
}

function finiteOr(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
