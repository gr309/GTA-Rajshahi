# 58 — Save Schema, Validation and Migration (V0.12)

## Schema (`src/persistence/SaveSchema.js`)
- `SAVE_SCHEMA_VERSION = 1`, `GAME_VERSION = '0.12.0'`.
- Strictly serializable JSON sections: `world`, `player`, `economy`, `inventory`, `progression`, `campaign`, `jobs`, `law`, `combat`, `vehicles`, `waypoints`, `tutorial`, `statistics`.
- Never serializes Three.js scenes, WebGL resources, DOM elements, animation mixers, or live physics objects.

## Validation & Recovery (`src/persistence/SaveValidator.js`, `src/persistence/SaveMigration.js`)
- `migrateSave()` upgrades legacy v0 snapshots to schema v1 and rejects unsupported future versions (`> 1`) or unrecognized payloads.
- `validateSaveData()` enforces required fields, clamps numerical ranges (`money >= 0`, `health 0..max`, `stamina 0..max`, `wantedLevel 0..5`), filters unknown items/missions against active registries, and enforces a `2 MB` import file limit.
- **Corrupted Autosave Recovery:** If `autosave` fails validation, `SaveManager.loadSaveData('autosave')` automatically recovers from `autosave-backup` and notifies the player.
- **Safe Position Restoration (`SaveManager.resolveSafePosition`):** Validates map bounds, water-body polygons, and building collision clearance; if invalid, snaps to the nearest `PedestrianGraph`/`RoadGraph` node or `world.spawnPoint`.
