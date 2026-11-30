# 49 — Health and Stamina System (V0.11)

## Overview
V0.11 introduces unified health and stamina management for the player and combat-enabled NPCs via `src/health/HealthComponent.js` and `src/health/StaminaManager.js`, configured from `src/config/combat.config.js`.

## HealthComponent (`src/health/HealthComponent.js`)
Each actor with health (the player, hostile NPCs, and training targets) wraps a `HealthComponent` instance:
- **Defaults (`COMBAT_CONFIG.player`):** `maxHealth = 100`, `health = 100`, `invulnerableRemaining = 0`.
- **Operations:**
  - `applyDamage(amount, sourceMeta)` — respects `isAlive`, `invulnerableRemaining`, and clamps to `[0, maxHealth]`. Fires `onDamaged` and `onDefeated` callbacks when transitioning to `0`.
  - `heal(amount)` — restores health up to `maxHealth` and invokes `onHealed`.
  - `reset()` — restores full health (`maxHealth`), clears `invulnerableRemaining`, and marks `isAlive = true`.
  - `update(dt)` — ticks down post-respawn invulnerability (`respawn.invulnerabilitySeconds = 3.0`).
  - `getState()` / `restoreState()` — serializes health state into `GameState.combat` so player HP persists across map switches.

## StaminaManager (`src/health/StaminaManager.js`)
- **Capacity:** `100` (`COMBAT_CONFIG.stamina.maxStamina`).
- **Drain & Costs:**
  - **Sprinting (`Shift`):** drains `16 / sec` while moving on foot (`PlayerController`).
  - **Jumping (`Space`):** consumes `12` stamina when available.
  - **Melee / Staff Action:** consumes `10` stamina (`EquipmentRegistry` `staminaCost`).
- **Exhaustion & Recovery:**
  - Reaching `0` sets `exhausted = true` and blocks sprinting until stamina recovers above `exhaustedRecoveryThreshold = 20`.
  - After `regenDelaySeconds = 1.0` without stamina consumption, stamina regenerates at `22 / sec` (pause-aware via `Game` update loop).

## HUD (`src/ui/HealthHUD.js`)
Displays bottom-left `HP` and `ST` progress bars (positioned above `.hud-location-badge`), active equipment slot/name, ammo counter (`clip / reserve`), and `[Q]` cycle / `[R]` reload hints.
