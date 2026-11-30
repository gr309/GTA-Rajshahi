# 54 — Medical Services, Defeat and Respawn (V0.11)

## Medical Items & Fictional Clinics (`src/services/MedicalServiceManager.js`)
- **Inventory Consumables:** Using `water` (`+12 HP`, `+25 ST`), `tea` (`+10 HP`, `+30 ST`), `bread` (`+20 HP`), `rice_meal` (`+40 HP`, `+20 ST`), or `first_aid_kit` (`+65 HP`) from `InventoryPanel` restores health/stamina and emits `GameplayEvents.MEDICAL_ITEM_USED`.
- **Fictional Clinics:** Each map defines a clinic point (`COMBAT_CONFIG.clinics`):
  - `shaheb-bazar`: **Shaheb Bazar Fictional Medical Clinic** (`{ x: -1.7, z: 22.6 }`)
  - `padma-para`: **Padma Para Fictional Clinic** (`{ x: -6, z: 14 }`)
- Visiting a clinic interaction point provides instant treatment (`৳40`) restoring full HP and stamina.

## Player Defeat & Respawn (`PlayerLifecycle.js`, `RespawnManager.js`, `DefeatPanel.js`)
1. When player health reaches `0`, `PlayerLifecycle` transitions from `ACTIVE` to `DEFEATED`, emits `GameplayEvents.PLAYER_DEFEATED`, exits any active vehicle, clears active pursuit/wanted state cleanly, and fails active `JobManager` / `MissionManager` runs.
2. `DefeatPanel` displays the incapacitation summary, cause, and clinic treatment fee (`৳100`, capped to affordable `EconomyManager` balance so players are never soft-locked at `৳0`).
3. Clicking **Respawn at Clinic** (`RespawnManager.respawnAtClinic()`) deducts the affordable fee, teleports the player to the active map's clinic spawn, restores `100 HP` and `100 ST` with `3.0 s` post-respawn invulnerability, and emits `GameplayEvents.PLAYER_RESPAWNED`.
