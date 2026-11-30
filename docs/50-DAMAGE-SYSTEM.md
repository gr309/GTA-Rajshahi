# 50 — Centralized Damage System (V0.11)

## Overview
All gameplay damage flows through `src/health/DamageManager.js` rather than mutating health directly, ensuring consistent cooldown deduplication, invulnerability checks, event emission, and cause tracking.

## Damage Sources (`DAMAGE_SOURCES`)
- `FALL` — triggered by `PlayerController` landing impact when downward speed exceeds `COMBAT_CONFIG.fallDamage.minImpactSpeedMps` (`11.5 m/s`), scaled by `damagePerMps` (`8.5`) and capped at `maxDamage` (`85`).
- `VEHICLE_COLLISION` — triggered by `VehiclePhysics.onCollisionImpact` when impact speed exceeds `7.5 m/s` (`damagePerMps = 4.5`, `maxDamage = 45`), damaging both the active vehicle's `VehicleCondition` and (at `0.35` occupant factor) the seated player.
- `MELEE` — unarmed strike or `bamboo_staff` hit resolved by `CombatManager`.
- `RANGED` — fictional `paint_blaster` hit resolved by `CombatManager`.
- `HOSTILE_NPC` — non-lethal fictional confrontation damage from `HostileNPCController` (with `0.85 s` hit cooldown).
- `SCRIPTED` — deterministic test/mission damage route.

## Deduplication & Events
- `DamageManager.applyDamage(target, amount, source, metadata)` rejects non-positive amounts, dead targets, invulnerable targets, and repeated hits within the source cooldown window (`cooldownSeconds`).
- Emits `GameplayEvents.PLAYER_DAMAGED`, `GameplayEvents.HEALTH_CHANGED`, `GameplayEvents.NPC_DAMAGED`, and `GameplayEvents.VEHICLE_DAMAGED` as appropriate.
