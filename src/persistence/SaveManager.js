import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { COMBAT_CONFIG } from '../config/combat.config.js';
import {
  AUTOSAVE_SLOT_ID,
  AUTOSAVE_BACKUP_SLOT_ID,
  VISIBLE_SAVE_SLOT_IDS,
  createSavePayload,
  buildSaveSummary,
} from './SaveSchema.js';
import { validateSaveData } from './SaveValidator.js';
import { IndexedDBStorage } from './IndexedDBStorage.js';

/**
 * Centralized save/load orchestrator handling IndexedDB persistence, validation,
 * autosave backup recovery, safe position restoration, and JSON export/import.
 */
export class SaveManager {
  /**
   * @param {{
   *   storage?: IndexedDBStorage,
   *   events?: import('../gameplay/GameplayEvents.js').GameplayEvents | null,
   * }} [opts]
   */
  constructor(opts = {}) {
    this.storage = opts.storage ?? new IndexedDBStorage();
    this.events = opts.events ?? null;
    this._saveInFlight = false;
  }

  /**
   * Capture a strictly serializable snapshot from live game subsystems.
   * @param {any} game
   * @param {string} slotId
   * @param {string} [label]
   */
  captureState(game, slotId = AUTOSAVE_SLOT_ID, label = undefined) {
    const gs = game.gameState;
    const activeVeh = game.playerState?.isDriving ? game.playerState.currentVehicle : null;
    const pos = activeVeh ? activeVeh.position : game.player.position;

    // Persist player-owned or player-touched vehicles (never all ambient traffic)
    const vehicles = (game.vehicleManager?.vehicles ?? []).map((v) => ({
      id: v.id,
      category: v.config?.id ?? v.category ?? 'sedan',
      position: {
        x: Number(v.position.x.toFixed(3)),
        y: Number(v.position.y.toFixed(3)),
        z: Number(v.position.z.toFixed(3)),
      },
      yaw: Number((v.yaw ?? 0).toFixed(4)),
      ownership: v.ownership ?? 'PLAYER_OWNED',
      condition: v.condition?.currentCondition ?? 100,
      fuel: v.fuel?.current ?? 100,
    }));

    const activeJob = game.jobManager?.activeJob ?? null;
    const activeJobSnapshot = activeJob
      ? {
          id: activeJob.id,
          type: activeJob.type,
          stage: activeJob.stage,
          pickup: activeJob.pickup ? { ...activeJob.pickup } : null,
          dropoff: activeJob.dropoff ? { ...activeJob.dropoff } : null,
          remainingSeconds: activeJob.remainingSeconds ?? null,
          requiredItemId: activeJob.requiredItemId ?? null,
        }
      : null;

    return createSavePayload({
      slotId,
      label: label ?? (slotId === AUTOSAVE_SLOT_ID ? 'Autosave' : `Save ${slotId}`),
      playTimeSeconds: Math.round(gs.playTimeSeconds ?? 0),
      world: { activeMapId: game.activeMapId ?? 'shaheb-bazar' },
      player: {
        position: {
          x: Number(pos.x.toFixed(3)),
          y: Number(pos.y.toFixed(3)),
          z: Number(pos.z.toFixed(3)),
        },
        yaw: Number((game.player.yaw ?? 0).toFixed(4)),
        isDriving: Boolean(activeVeh),
        occupiedVehicleId: activeVeh?.id ?? null,
      },
      economy: {
        money: gs.money,
        totalEarnings: gs.stats.totalEarnings,
        totalSpent: gs.stats.totalSpent,
        transactions: (game.economy?.transactions ?? []).slice(-50),
      },
      inventory: {
        items: { ...gs.inventory },
        ownedItems: [...gs.ownedItems],
      },
      progression: {
        experience: gs.experience,
        level: gs.level,
        unlockedActivities: [...gs.unlockedActivities],
      },
      campaign: {
        currentChapterId: gs.campaign.currentChapterId,
        activeMissionId: game.missionManager?.activeMission?.id ?? gs.campaign.activeMissionId ?? null,
        activeObjectiveIndex: game.missionManager?.activeMission?.currentStageIndex ?? 0,
        completedMissionIds: [...gs.campaign.completedMissionIds],
        failedMissionIds: [...gs.campaign.failedMissionIds],
        completedChapterIds: [...gs.campaign.completedChapterIds],
        unlockedChapters: [...gs.campaign.unlockedChapters],
      },
      jobs: {
        currentJobId: activeJob ? activeJob.id : null,
        completedJobIds: [...gs.completedJobIds],
        activeJobSnapshot,
      },
      law: {
        wantedPoints: gs.law.wantedPoints,
        wantedLevel: gs.law.wantedLevel,
        totalOffences: gs.law.totalOffences,
        arrestCount: gs.law.arrestCount,
        totalFinesPaid: gs.law.totalFinesPaid,
        arrestHistory: gs.law.arrestHistory.map((a) => ({ ...a })),
      },
      combat: {
        health: game.playerHealth?.currentHealth ?? gs.combat.health,
        maxHealth: game.playerHealth?.maxHealth ?? gs.combat.maxHealth,
        stamina: game.stamina?.stamina ?? gs.combat.stamina,
        maxStamina: game.stamina?.maxStamina ?? gs.combat.maxStamina,
        selectedEquipment: game.equipmentManager?.selectedId ?? gs.combat.selectedEquipment,
        ownedEquipment: [...gs.combat.ownedEquipment],
        ammo: { ...gs.combat.ammo },
        defeatCount: gs.combat.defeatCount,
        respawnCount: gs.combat.respawnCount,
        medicalExpenses: gs.combat.medicalExpenses,
        vehicleRepairExpenses: gs.combat.vehicleRepairExpenses,
        damageDealt: gs.combat.damageDealt,
        damageTaken: gs.combat.damageTaken,
      },
      vehicles,
      waypoints: {
        activeWaypoint: gs.activeWaypoint ? { ...gs.activeWaypoint } : null,
        customWaypoint: gs.customWaypoint ? { ...gs.customWaypoint } : null,
      },
      tutorial: {
        completedHints: [...(gs.completedTutorialHints ?? [])],
      },
      worldState: { ...(gs.worldState ?? { timeMinutes: 510, dayCount: 1, weatherId: 'CLEAR' }) },
      garage: {
        ownedVehicles: (gs.garage?.ownedVehicles ?? []).map((v) => ({ ...v })),
        activeOwnedId: gs.garage?.activeOwnedId ?? null,
      },
      discoveredLandmarks: [...(gs.discoveredLandmarks ?? [])],
      achievements: [...(gs.achievements ?? [])],
      statistics: { ...gs.stats },
    });
  }

  /**
   * Save live game state to `slotId` (with optional createdAt preservation on overwrite).
   * @param {any} game
   * @param {string} slotId
   * @param {string} [label]
   */
  async saveGame(game, slotId = AUTOSAVE_SLOT_ID, label = undefined) {
    if (this._saveInFlight) {
      return { ok: false, error: 'A save operation is already in progress.' };
    }
    this._saveInFlight = true;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.events?.emit(GAMEPLAY_EVENTS.SAVE_STARTED, { slotId });

    try {
      const existing = await this.storage.get(slotId).catch(() => null);
      if (slotId === AUTOSAVE_SLOT_ID && existing) {
        // Rotate previous valid autosave into backup slot for corruption recovery
        const prevValid = validateSaveData(existing);
        if (prevValid.ok) {
          await this.storage.put(AUTOSAVE_BACKUP_SLOT_ID, { ...prevValid.data, slotId: AUTOSAVE_BACKUP_SLOT_ID }, null).catch(() => {});
        }
      }

      const payload = this.captureState(game, slotId, label);
      if (existing?.createdAt) {
        payload.createdAt = existing.createdAt;
      }
      const summary = buildSaveSummary(payload);
      await this.storage.put(slotId, payload, summary);
      const durationMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

      this.events?.emit(GAMEPLAY_EVENTS.SAVE_COMPLETED, { slotId, summary, durationMs });
      return { ok: true, save: payload, summary, durationMs };
    } catch (err) {
      const message = err?.message || 'Failed to persist save data.';
      this.events?.emit(GAMEPLAY_EVENTS.SAVE_FAILED, { slotId, error: message });
      return { ok: false, error: message };
    } finally {
      this._saveInFlight = false;
    }
  }

  /**
   * Load and validate a save slot, recovering from autosave backup if primary autosave is corrupted.
   * @param {string} slotId
   * @param {object} [registries]
   */
  async loadSaveData(slotId, registries = {}) {
    this.events?.emit(GAMEPLAY_EVENTS.LOAD_STARTED, { slotId });
    try {
      const raw = await this.storage.get(slotId);
      if (!raw) {
        const msg = `No save found in slot "${slotId}".`;
        this.events?.emit(GAMEPLAY_EVENTS.LOAD_FAILED, { slotId, error: msg });
        return { ok: false, data: null, error: msg, warnings: [] };
      }

      const validated = validateSaveData(raw, registries);
      if (validated.ok) {
        return { ok: true, data: validated.data, warnings: validated.warnings, recoveredFromBackup: false, error: null };
      }

      // Attempt recovery from autosave-backup if primary autosave was corrupted
      if (slotId === AUTOSAVE_SLOT_ID) {
        const backupRaw = await this.storage.get(AUTOSAVE_BACKUP_SLOT_ID).catch(() => null);
        if (backupRaw) {
          const backupValid = validateSaveData(backupRaw, registries);
          if (backupValid.ok) {
            return {
              ok: true,
              data: { ...backupValid.data, slotId: AUTOSAVE_SLOT_ID },
              warnings: [...backupValid.warnings, 'Primary autosave was corrupted; recovered from previous autosave backup.'],
              recoveredFromBackup: true,
              error: null,
            };
          }
        }
      }

      this.events?.emit(GAMEPLAY_EVENTS.LOAD_FAILED, { slotId, error: validated.error });
      return { ok: false, data: null, warnings: validated.warnings, error: validated.error };
    } catch (err) {
      const msg = err?.message || 'Storage read error.';
      this.events?.emit(GAMEPLAY_EVENTS.LOAD_FAILED, { slotId, error: msg });
      return { ok: false, data: null, warnings: [], error: msg };
    }
  }

  /**
   * Validate and resolve a safe player spawn position on the active world.
   * Checks map bounds, building collision clearance, and water-body clearance.
   * @param {{ x: number, y?: number, z: number }} pos
   * @param {any} world
   * @param {any} physics
   * @param {any} population
   */
  resolveSafePosition(pos, world, physics = null, population = null) {
    const fallback = world?.spawnPoint ?? { x: 0, z: 0 };
    const bounds = world?.mapData?.bounds ?? { minX: -240, maxX: 240, minZ: -240, maxZ: 240 };

    let x = Number(pos?.x);
    let z = Number(pos?.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      return { position: { x: fallback.x, y: 0.05, z: fallback.z }, recovered: true, reason: 'Invalid saved coordinates.' };
    }

    const outOfBounds =
      x < bounds.minX + 2 || x > bounds.maxX - 2 || z < bounds.minZ + 2 || z > bounds.maxZ - 2;

    if (outOfBounds) {
      const safe = this._nearestSafeNode(x, z, population, fallback);
      return { position: { x: safe.x, y: 0.05, z: safe.z }, recovered: true, reason: 'Saved position was outside map bounds.' };
    }

    // Check water body clearance
    const waterList = world?.mapData?.water ?? [];
    for (const w of waterList) {
      if (w?.polygon && pointInPolygon2D(x, z, w.polygon)) {
        const safe = this._nearestSafeNode(x, z, population, fallback);
        return { position: { x: safe.x, y: 0.05, z: safe.z }, recovered: true, reason: 'Saved position was inside a water body.' };
      }
    }

    // Check building / static collision clearance
    if (physics?.resolveCircle) {
      const test = { x, z };
      const hit = physics.resolveCircle(test, 0.55);
      if (hit && Math.hypot(test.x - x, test.z - z) > 0.35) {
        // Still try resolved spot, or snap to nearest ped/road node if stuck
        const test2 = { x: test.x, z: test.z };
        const hit2 = physics.resolveCircle(test2, 0.55);
        if (hit2 && Math.hypot(test2.x - test.x, test2.z - test.z) > 0.35) {
          const safe = this._nearestSafeNode(x, z, population, fallback);
          return { position: { x: safe.x, y: 0.05, z: safe.z }, recovered: true, reason: 'Saved position overlapped a building.' };
        }
        return { position: { x: test.x, y: 0.05, z: test.z }, recovered: true, reason: 'Adjusted position clear of obstacle.' };
      }
    }

    return { position: { x, y: 0.05, z }, recovered: false, reason: null };
  }

  _nearestSafeNode(x, z, population, fallback) {
    const pedNode = population?.pedGraph?.nearestNode?.(x, z);
    if (pedNode) return { x: pedNode.x, z: pedNode.z };
    const roadNode = population?.roadGraph?.nearestNode?.(x, z);
    if (roadNode) return { x: roadNode.x, z: roadNode.z };
    return { x: fallback.x, z: fallback.z };
  }

  /**
   * Apply validated save data onto live game subsystems AFTER world & population are built.
   * Restores state silently without re-firing mission/job reward events.
   * @param {any} game
   * @param {any} saveData
   */
  applySaveToGame(game, saveData) {
    const gs = game.gameState;

    // 1. Economy, Inventory & Progression (direct restore, no duplicate reward events)
    gs.money = saveData.economy.money;
    gs.experience = saveData.progression.experience;
    gs.level = saveData.progression.level;
    gs.unlockedActivities = [...saveData.progression.unlockedActivities];
    gs.inventory = { ...saveData.inventory.items };
    gs.ownedItems = [...saveData.inventory.ownedItems];
    gs.completedJobIds = [...saveData.jobs.completedJobIds];
    gs.stats = { ...gs.stats, ...saveData.statistics, totalEarnings: saveData.economy.totalEarnings, totalSpent: saveData.economy.totalSpent };
    gs.playTimeSeconds = saveData.playTimeSeconds;
    gs.completedTutorialHints = [...(saveData.tutorial?.completedHints ?? [])];
    gs.worldState = { ...(saveData.worldState ?? { timeMinutes: 510, dayCount: 1, weatherId: 'CLEAR' }) };
    gs.garage = {
      ownedVehicles: (saveData.garage?.ownedVehicles ?? []).map((v) => ({ ...v })),
      activeOwnedId: saveData.garage?.activeOwnedId ?? null,
    };
    gs.discoveredLandmarks = [...(saveData.discoveredLandmarks ?? [])];
    gs.achievements = [...(saveData.achievements ?? [])];
    if (game.economy) {
      game.economy.transactions = [...(saveData.economy.transactions ?? [])];
    }

    // 2. Combat, Health, Stamina & Equipment
    gs.combat = {
      ...gs.combat,
      ...saveData.combat,
      ownedEquipment: [...saveData.combat.ownedEquipment],
      ammo: { ...saveData.combat.ammo },
    };
    if (game.playerHealth) {
      game.playerHealth.maxHealth = gs.combat.maxHealth;
      game.playerHealth.currentHealth = Math.max(1, gs.combat.health || COMBAT_CONFIG.health.playerMax);
      game.playerHealth.defeated = false;
      game.playerHealth.incapacitated = false;
      game.playerHealth.invulnTimer = 0;
    }
    if (game.stamina) {
      game.stamina.maxStamina = gs.combat.maxStamina;
      game.stamina.stamina = gs.combat.stamina;
      game.stamina.exhausted = gs.combat.stamina <= 0;
    }
    if (game.equipmentManager) {
      game.equipmentManager.isReloading = false;
      game.equipmentManager.reloadTimer = 0;
    }

    // 3. Campaign & Missions (preserve completed history; restart active mission checkpoint if any)
    gs.campaign = {
      ...gs.campaign,
      ...saveData.campaign,
      completedMissionIds: [...saveData.campaign.completedMissionIds],
      failedMissionIds: [...saveData.campaign.failedMissionIds],
      completedChapterIds: [...saveData.campaign.completedChapterIds],
      unlockedChapters: [...saveData.campaign.unlockedChapters],
    };
    if (game.missionManager) {
      game.missionManager.activeMission = null;
      game.missionManager.syncFromRegistry();
      if (saveData.campaign.activeMissionId && !gs.campaign.completedMissionIds.includes(saveData.campaign.activeMissionId)) {
        // Re-start active mission cleanly from beginning/checkpoint without duplicating rewards
        const ctx = game._getGameplayContext?.() ?? {};
        game.missionManager.startMission(saveData.campaign.activeMissionId, ctx);
      }
    }

    // 4. Law & Police reconstruction (preserve wanted state; rebuild police units cleanly)
    gs.law = {
      ...gs.law,
      ...saveData.law,
      arrestHistory: saveData.law.arrestHistory.map((a) => ({ ...a })),
    };
    if (game.wantedManager) {
      game.wantedManager.restoreState?.(gs.law);
    }

    // 5. Persistent Vehicles (match existing spawned vehicles by id/category; prevent duplicates)
    if (Array.isArray(saveData.vehicles) && game.vehicleManager?.vehicles) {
      const seenIds = new Set();
      for (const savedVeh of saveData.vehicles) {
        if (seenIds.has(savedVeh.id)) continue;
        seenIds.add(savedVeh.id);
        const liveVeh =
          game.vehicleManager.vehicles.find((v) => v.id === savedVeh.id) ??
          game.vehicleManager.vehicles.find((v) => v.config?.id === savedVeh.category && !seenIds.has(`matched:${v.id}`));
        if (liveVeh) {
          seenIds.add(`matched:${liveVeh.id}`);
          const safeVehPos = this.resolveSafePosition(savedVeh.position, game.world, game.physics, game.population);
          liveVeh.position.set(safeVehPos.position.x, 0, safeVehPos.position.z);
          liveVeh.yaw = savedVeh.yaw ?? 0;
          liveVeh.ownership = savedVeh.ownership ?? liveVeh.ownership;
          if (liveVeh.condition) {
            liveVeh.condition.currentCondition = savedVeh.condition ?? 100;
          }
          if (liveVeh.fuel) {
            liveVeh.fuel.current = savedVeh.fuel ?? 100;
          }
          liveVeh.syncMesh?.();
        }
      }
    }

    // 6. Safe Player Position & Optional Occupied Vehicle Restoration
    game.playerState?.reset(game.player);
    const safePosRes = this.resolveSafePosition(saveData.player.position, game.world, game.physics, game.population);
    game.player.position.set(safePosRes.position.x, safePosRes.position.y, safePosRes.position.z);
    game.player.yaw = saveData.player.yaw ?? 0;
    game.player.velocity.set(0, 0, 0);
    game.player.syncTransform();

    if (saveData.player.isDriving && saveData.player.occupiedVehicleId && game.vehicleManager?.vehicles) {
      const targetVeh = game.vehicleManager.vehicles.find((v) => v.id === saveData.player.occupiedVehicleId);
      if (targetVeh && !targetVeh.condition?.isDisabled) {
        game.playerState.beginEnter(targetVeh, game.player);
        game.playerState.state = 'DRIVING';
        game.playerAnimation?.setDrivingMode(true);
      }
    }

    // 7. Waypoints (custom waypoint restoration if no mandatory mission/job waypoint overrides it)
    if (saveData.waypoints?.customWaypoint && game.waypointManager?.setCustomWaypoint) {
      const cw = saveData.waypoints.customWaypoint;
      game.waypointManager.setCustomWaypoint(cw.x, cw.z, cw.label, safePosRes.position, Boolean(saveData.player.isDriving));
    }

    // 8. Active Job Policy: restore snapshot if valid or cancel cleanly
    if (saveData.jobs?.activeJobSnapshot && game.jobManager?.restoreJobSnapshot) {
      game.jobManager.restoreJobSnapshot(saveData.jobs.activeJobSnapshot, game._getGameplayContext?.());
    } else if (saveData.jobs?.currentJobId) {
      gs.currentJobId = null;
    }

    game.tutorialManager?.syncFromState?.();
    this.events?.emit(GAMEPLAY_EVENTS.LOAD_COMPLETED, {
      slotId: saveData.slotId,
      positionRecovered: safePosRes.recovered,
      recoveryReason: safePosRes.reason,
    });
    return { positionRecovered: safePosRes.recovered, recoveryReason: safePosRes.reason };
  }

  /** @returns {Promise<any[]>} */
  async listSlots() {
    const all = await this.storage.getAll().catch(() => []);
    const map = new Map();
    for (const item of all) {
      if (VISIBLE_SAVE_SLOT_IDS.includes(item.slotId)) {
        map.set(item.slotId, buildSaveSummary(item));
      }
    }
    return VISIBLE_SAVE_SLOT_IDS.map((slotId) => ({
      slotId,
      summary: map.get(slotId) ?? null,
    }));
  }

  async hasValidContinueSave() {
    const slots = await this.listSlots();
    return slots.some((s) => s.summary !== null);
  }

  async getMostRecentSlotId() {
    const slots = await this.listSlots();
    let best = null;
    for (const s of slots) {
      if (!s.summary) continue;
      if (!best || new Date(s.summary.updatedAt) > new Date(best.updatedAt)) {
        best = s.summary;
      }
    }
    return best?.slotId ?? null;
  }

  async deleteSlot(slotId) {
    return this.storage.delete(slotId);
  }

  async exportSaveJSON(slotId) {
    const raw = await this.storage.get(slotId);
    if (!raw) return { ok: false, json: null, error: `Slot "${slotId}" is empty.` };
    return { ok: true, json: JSON.stringify(raw, null, 2), error: null };
  }

  async importSaveJSON(jsonString, targetSlotId, registries = {}) {
    const validated = validateSaveData(jsonString, registries);
    if (!validated.ok) {
      return { ok: false, error: validated.error, warnings: validated.warnings };
    }
    const payload = {
      ...validated.data,
      slotId: targetSlotId,
      updatedAt: new Date().toISOString(),
    };
    const summary = buildSaveSummary(payload);
    try {
      await this.storage.put(targetSlotId, payload, summary);
      return { ok: true, data: payload, summary, warnings: validated.warnings, error: null };
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to store imported save.', warnings: validated.warnings };
    }
  }
}

function pointInPolygon2D(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
