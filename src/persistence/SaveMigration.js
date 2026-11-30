import { SAVE_SCHEMA_VERSION, GAME_VERSION, createSavePayload } from './SaveSchema.js';

/**
 * Migrate older or partial save payloads up to SAVE_SCHEMA_VERSION.
 * Rejects unsupported future schema versions.
 * @param {any} raw
 * @returns {{ ok: boolean, data: any, migrated: boolean, error: string | null }}
 */
export function migrateSave(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, data: null, migrated: false, error: 'Save payload must be a JSON object.' };
  }

  const version = raw.schemaVersion ?? 0;
  if (!Number.isInteger(version) || version < 0) {
    return { ok: false, data: null, migrated: false, error: 'Invalid save schema version.' };
  }
  if (version > SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      data: null,
      migrated: false,
      error: `Unsupported save schema version ${version} (max supported: ${SAVE_SCHEMA_VERSION}).`,
    };
  }

  if (version === 0) {
    if (!raw.saveId && !raw.player && !raw.economy && typeof raw.money !== 'number') {
      return { ok: false, data: null, migrated: false, error: 'Corrupted or unrecognized save payload.' };
    }
    // Legacy GameState.toJSON() snapshot -> V0.12 schema v1
    const base = createSavePayload({
      saveId: raw.saveId ?? `migrated-${Date.now()}`,
      slotId: raw.slotId ?? 'autosave',
      label: raw.label ?? 'Migrated Save',
      createdAt: raw.createdAt,
      playTimeSeconds: raw.playTimeSeconds ?? 0,
      world: raw.world ?? { activeMapId: raw.activeMapId ?? 'shaheb-bazar' },
      player: raw.player,
      economy: raw.economy ?? {
        money: raw.money ?? 500,
        totalEarnings: raw.stats?.totalEarnings ?? 0,
        totalSpent: raw.stats?.totalSpent ?? 0,
        transactions: [],
      },
      inventory: raw.inventory && !raw.inventory.items
        ? { items: raw.inventory, ownedItems: raw.ownedItems ?? [] }
        : raw.inventory,
      progression: raw.progression ?? {
        experience: raw.experience ?? 0,
        level: raw.level ?? 1,
        unlockedActivities: raw.unlockedActivities ?? [],
      },
      campaign: raw.campaign,
      jobs: raw.jobs ?? {
        currentJobId: raw.currentJobId ?? null,
        completedJobIds: raw.completedJobIds ?? [],
        activeJobSnapshot: null,
      },
      law: raw.law,
      combat: raw.combat,
      vehicles: raw.vehicles ?? [],
      waypoints: raw.waypoints ?? { activeWaypoint: raw.activeWaypoint ?? null, customWaypoint: null },
      tutorial: raw.tutorial ?? { completedHints: raw.completedTutorialHints ?? [] },
      statistics: raw.statistics ?? raw.stats,
    });
    base.gameVersion = GAME_VERSION;
    return { ok: true, data: base, migrated: true, error: null };
  }

  return { ok: true, data: raw, migrated: false, error: null };
}
