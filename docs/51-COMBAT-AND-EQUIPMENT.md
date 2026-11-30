# 51 — Combat, Equipment and Hit Detection (V0.11)

## Design Constraints
All combat mechanics in Project Padma V0.11 are **fictional and non-graphic**, using abstract game props (no realistic firearm ballistics, no gore, no ragdoll physics).

## Equipment Registry (`src/combat/EquipmentRegistry.js`)
Three starter equipment items are registered:
1. **`unarmed`** (`1`) — Melee punch (`18` damage, `2.2 m` range, `0.48 s` cooldown, `10` stamina).
2. **`bamboo_staff`** (`2`) — Fictional Bamboo Training Staff (`28` damage, `2.6 m` range, `0.58 s` cooldown, `10` stamina).
3. **`paint_blaster`** (`3`) — Arcade Marker Blaster (Fictional) (`25` damage, `34 m` range, `0.32 s` cooldown, `12`-round clip / `24` reserve, `1.3 s` reload via `R`).

## Controls & EquipmentManager (`src/combat/EquipmentManager.js`)
- `1`, `2`, `3`: Direct slot selection.
- `Q`: Cycle unlocked equipment.
- `Left Click` (while Pointer Lock is active): Primary action (`CombatManager.performPlayerAttack()`).
- `Right Click`: Focus / aim stance.
- `R` (on foot): Reload ranged marker blaster.
- **Safety Gate:** Equipment actions are disabled while driving (`VehicleEntrySystem.isDriving()`), paused, or when any modal UI panel (`DialoguePanel`, `ShopPanel`, `JobPanel`, `InventoryPanel`, `MissionJournal`, `ArrestPanel`, `DefeatPanel`) is open.

## Hit Detection (`src/combat/HitDetection.js`)
- **Melee Cone Check:** Evaluates horizontal distance `<= range`, vertical offset `<= 2.2 m`, and forward dot-product `>= cos(coneAngle)`.
- **Ranged Raycast & Occlusion:** Projects aim ray from player/camera forward, selects nearest valid target within `range`, and checks `PhysicsWorld.raycastStatic` so buildings block line-of-fire (`building occlusion`).
