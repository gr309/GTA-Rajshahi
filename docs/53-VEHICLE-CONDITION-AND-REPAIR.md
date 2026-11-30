# 53 — Vehicle Condition and Repair System (V0.11)

## VehicleCondition (`src/vehicles/VehicleCondition.js`)
Every `Vehicle` instance carries `this.condition = new VehicleCondition(this.id)` (`0–100`):
- **Condition States:**
  - `HEALTHY`: `70–100` (`1.0x` engine/speed multiplier)
  - `DAMAGED`: `30–69` (`0.82x` multiplier)
  - `CRITICAL`: `1–29` (`0.58x` multiplier)
  - `DISABLED`: `0` (`0.0x` engine force; vehicle coasts to a stop and cannot accelerate)
- **Damage Application:** `VehiclePhysics` detects significant wall/prop/vehicle collisions above `7.5 m/s` and routes impact damage through `DamageManager.applyVehicleCollisionDamage()`.

## VehicleRepairManager (`src/vehicles/VehicleRepairManager.js`)
- Repairs the player's active (or last-used) vehicle at fictional service points (e.g., **Zero Point Vehicle Service** / **Padma Para Vehicle Service**).
- Integrated directly into `ShopPanel` (`#btn-repair-vehicle`), deducting `৳150` via `EconomyManager`, restoring condition to `100` (`HEALTHY`), and emitting `GameplayEvents.VEHICLE_REPAIRED`.
- **HUD & Jobs:** `VehicleHUD` displays live vehicle condition percentage and status color while driving; `JobManager` fails vehicle-dependent jobs if the required vehicle becomes `DISABLED`.
