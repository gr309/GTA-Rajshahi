# 37 — Mission Engine

## Overview

V0.9 introduces a data-driven story mission engine (`src/missions/`) separate from repeatable jobs (`src/jobs/`) while reusing `EconomyManager`, `InventoryManager`, `InteractionManager`, `WaypointManager`, and `ProgressionManager`.

## Architecture

- `src/missions/MissionState.js`: Defines `MISSION_STATES` (`LOCKED`, `AVAILABLE`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`).
- `src/missions/Mission.js`: Runtime mission wrapper holding definition, active `state`, `objectiveIndex`, `remainingTimeSec`, and `rewardPaid` guard.
- `src/missions/MissionRegistry.js`: Loads mission JSON definitions from `/gameplay/missions/chapter-01-missions.json`.
- `src/missions/MissionCheckpoint.js`: Records mission-spawned items (`delivery_package`, `document_envelope`) and removes them on failure/restart without touching purchased consumables.
- `src/missions/MissionManager.js`: Enforces prerequisites and `minLevel`, prevents multiple active missions, grants idempotent rewards via `EconomyManager.rewardJob('mission_' + id, ...)`, handles timed failure and `restartMission()`, and cleans up temporary markers on map switch while preserving completed mission history in `GameState.campaign`.

## Adding a New Mission

1. Add a mission JSON object to `public/gameplay/missions/chapter-01-missions.json` (or a new chapter file).
2. Reference an existing `giver` from `public/gameplay/characters/characters.json` and any dialogue IDs from `public/gameplay/dialogues/chapter-01-dialogues.json`.
3. Define sequential or `PARALLEL` objectives using supported types in `ObjectiveManager.js`. No core engine changes are required.
