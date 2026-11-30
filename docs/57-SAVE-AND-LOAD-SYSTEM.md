# 57 — Save and Load System (V0.12)

## Storage Architecture (`src/persistence/IndexedDBStorage.js`)
- **Primary Saves:** Stored asynchronously in browser `IndexedDB` (`padma-saves-db`, object store `saves`, keyed by `slotId`).
- **Slot Summaries:** Lightweight metadata cached in `localStorage` (`padma.saveMeta.v1`) for instant Main Menu `Continue` detection and Save/Load slot listing.
- **Fallback & Errors:** Falls back to an in-memory map when `indexedDB` is unavailable (e.g., Node automated tests), and surfaces explicit `QuotaExceededError` / storage errors without silently discarding progress.

## Save Slots & Operations (`src/persistence/SaveManager.js`, `src/ui/SaveLoadPanel.js`)
- **Slots:** 1 dedicated `autosave` slot + 5 manual slots (`slot-1` .. `slot-5`) + hidden `autosave-backup` slot for corruption recovery.
- **Operations:** Create, Overwrite (with confirmation), Load, Delete (with confirmation), Export JSON, and Import JSON.
- **Duplicate Reward Prevention:** Restoring a save writes `economy.money`, `completedJobIds`, and `campaign.completedMissionIds` directly to `GameState` without re-emitting completion or reward events.

## Autosave (`src/persistence/AutosaveManager.js`)
- Debounced/queued autosave triggered on `MISSION_COMPLETED`, `JOB_COMPLETED`, `PLAYER_RESPAWNED`, `PLAYER_RELEASED`, `map_switch`, `return_to_menu`, and periodic interval (`120 s` default, configurable `30–300 s`).
- Rotates the previous valid autosave into `autosave-backup` before overwriting `autosave`.
- Displays a bottom-center `.autosave-indicator` pill during save operations.
