# 31 — World Interaction System

## Overview

V0.8 introduces a unified world interaction system (`src/interactions/`) allowing the player to approach and interact with shops, job providers, pickup/delivery points, vehicle service points, and NPCs using the **`E`** key, while preserving **`F`** for vehicle entry/exit.

## Architecture

- `src/interactions/Interactable.js`: Defines `INTERACTION_TYPES` (`NPC`, `SHOP`, `JOB_PROVIDER`, `VEHICLE`, `PICKUP`, `DELIVERY`, `SERVICE`, `MISSION_MARKER`, `COLLECTIBLE`), position, trigger radius, `isAvailable(context)` guard, `onInteract(context)` callback, and optional 3D glowing ring/pillar markers.
- `src/interactions/InteractionManager.js`: Tracks all registered interactables per map, selects the single highest-priority closest in-range candidate (prioritizing active job `PICKUP`/`DELIVERY` over background kiosks), prevents overlapping triggers, and clears markers cleanly on map switch.

## Controls & UI

- **`E`**: Trigger the active contextual prompt shown at the bottom of the HUD.
- **`F`**: Preserved exclusively for vehicle boarding and exit.
- **`Escape`**: Closes any open interaction modal (`ShopPanel`, `JobPanel`, `InventoryPanel`) before opening the Pause Menu.
