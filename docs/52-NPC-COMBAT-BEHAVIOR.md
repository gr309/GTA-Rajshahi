# 52 — Hostile NPCs, Training Targets & Combat Missions (V0.11)

## HostileNPCController (`src/npc/HostileNPCController.js`)
Manages both stationary **Training Targets** (`TRAINING_TARGET`, e.g., Shaheb Bazar courtyard target) and active **Hostile Encounters** (`HOSTILE`) without altering ambient peaceful `PedestrianManager` NPCs.

- **Cap & Cleanup:** Enforces a maximum of `5` active combat actors (`COMBAT_CONFIG.hostiles.maxActive`) and clears all actors cleanly on map switch (`clear()`).
- **State Machine:**
  - `IDLE` — stationary or patrol stance until provoked or within `detectionRadius` (`14 m`).
  - `ALERT` / `PURSUING` — closes distance toward player using obstacle-aware steering up to `attackRange` (`2.1 m`), or returns to `IDLE` beyond `leashRadius` (`32 m`).
  - `ATTACKING` — applies non-lethal `HOSTILE_NPC` damage (`10`) through `DamageManager` on a `1.4 s` cooldown.
  - `DEFEATED` — emits `GameplayEvents.NPC_DEFEATED` (`xpReward = 25`), notifies `ObjectiveManager`, and schedules removal.

## Optional Combat Side Missions (`public/gameplay/missions/combat-side-missions.json`)
- **`C01` — Courtyard Target Practice:** Equip training gear and defeat a stationary training target (`DEFEAT_HOSTILE_NPC`).
- **`C02` — Alleyway Confrontation:** Defeat two hostile street troublemakers (`DEFEAT_HOSTILE_NPC`).
- **`C03` — Clinic & Garage Readiness:** Use a medical item (`USE_MEDICAL_ITEM`) and service/repair a vehicle (`REPAIR_VEHICLE`).
