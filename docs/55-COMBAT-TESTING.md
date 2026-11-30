# 55 — Combat, Health & Respawn Testing (V0.11)

## Automated Unit & Integration Tests (`tests/combat.test.js`)
Run with `npm test`:
- **Suite 1 (`HealthComponent`, `StaminaManager`, `DamageManager`):** Clamping, invulnerability windows, exhaustion & delayed stamina regen, fall impact scaling, and cooldown deduplication.
- **Suite 2 (`EquipmentManager`, `HitDetection`, `CombatManager`):** Slot selection/cycling, melee cone vs ranged building occlusion (`PhysicsWorld.raycastStatic` mock), reload, and `HostileNPCController` target defeat (`NPC_DEFEATED`).
- **Suite 3 (`VehicleCondition`, `VehicleRepairManager`):** `HEALTHY` -> `DAMAGED` -> `CRITICAL` -> `DISABLED` transitions and `৳150` service repair restoration.
- **Suite 4 (`MedicalServiceManager`, `PlayerLifecycle`, `RespawnManager`):** Consumable healing, defeat transition, affordable clinic fee capping, clinic respawn coordinates, and active job/mission failure on defeat.
- **Suite 5 (`GameState` & `C01`–`C03` Missions):** Serialization/restoration of `GameState.combat` and validation of `public/gameplay/missions/combat-side-missions.json`.

## Live Browser Verification (`verify_v011_live.py`)
Verified in headless Chrome (`SwiftShader` WebGL) against `npm run dev`:
- **Real Controls:** `Shift+W` sprint stamina drain & recovery, `Digit3` blaster equip, `KeyR` reload, `ShopPanel` `#btn-repair-vehicle` click, and `DefeatPanel` `#btn-respawn-continue` click.
- **CDP Test Helpers:** Used `__gameDebug` hooks for deterministic `performPlayerAttack`, `applyDamage`, and `padma-para` map switch verification.
- **Result:** `0` console/page errors, clean HUD layout (`HP`/`ST` above zone badge), vehicle repair (`0% -> 100%`, `-৳150`), defeat -> clinic respawn (`100 HP`, `100 ST`, `-৳100`), and map-switch state preservation.
