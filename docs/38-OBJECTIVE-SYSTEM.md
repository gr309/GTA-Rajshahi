# 38 — Objective System

## Architecture (`src/missions/ObjectiveManager.js`)

`ObjectiveManager` evaluates only the currently active objective (or `PARALLEL` group of child objectives) and unsubscribes event listeners immediately on completion or mission failure.

## Supported Objective Types

| Type | Evaluation Source |
|---|---|
| `REACH_LOCATION` | Player/focus position within `radius` of resolved `PedestrianGraph` node |
| `DRIVE_TO_LOCATION` | Eligible `activeVehicle` within `radius` of resolved `RoadGraph` node |
| `TALK_TO_NPC` | `E` interaction with `StoryCharacterManager` NPC -> `DialogueManager` completion |
| `RETURN_TO_CONTACT` | `E` interaction with `npcId` (optionally consuming `consumeItemId`) |
| `ENTER_VEHICLE` | `VEHICLE_ENTERED` event or active driving state matching `vehicleType` |
| `COLLECT_ITEM` | World `PICKUP` interactable (`E`), adds item to `InventoryManager` & `MissionCheckpoint` |
| `DELIVER_ITEM` | World `DELIVERY` interactable (`E`), verifies & removes item from `InventoryManager` |
| `INVESTIGATE_LOCATION` / `INTERACT_WITH_OBJECT` | World `MISSION_MARKER` interactable (`E`) |
| `PURCHASE_ITEM` | `SHOP_PURCHASED` event matching `itemId` or `fallbackItemIds` |
| `COMPLETE_JOB` | `JOB_COMPLETED` event matching `jobTypeId` (or any job if `null`) |
| `EARN_MONEY` | `MONEY_CHANGED` positive `delta` accumulated *during* the active objective (never raw wallet balance) |
| `REACH_LEVEL` | `PLAYER_LEVEL_CHANGED` or immediate check against `GameState.level` |
| `WAIT` | Simulation-time elapsed check (`dt`) |
| `PARALLEL` | Activates `children[]` simultaneously and advances only when all children complete |
