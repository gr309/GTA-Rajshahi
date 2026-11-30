# 43 — Offence and Witness System

## Overview

V0.10 introduces a fictional law-enforcement simulation (`src/law/`, `src/police/`, `src/config/police.config.js`) separate from real-world police procedures.

## Offences (`src/law/OffenceRegistry.js` & `src/law/CrimeManager.js`)

Supported fictional offence IDs: `UNAUTHORIZED_VEHICLE` (`NPC_OWNED`/`POLICE_OWNED` vehicles), `RECKLESS_DRIVING`, `VEHICLE_COLLISION` (`>= 4.5 m/s` filter), `PEDESTRIAN_COLLISION` (`>= 2.2 m/s` filter), `PROPERTY_DAMAGE`, `IGNORE_WARNING`, `RESISTING_ARREST`, and `RESTRICTED_ZONE`.
Each offence enforces a per-offence/per-target cooldown so continuous collision frames never duplicate wanted points.

## Witness System (`src/law/WitnessManager.js`)

Existing `NPCManager` pedestrians within `24 m` check line of sight via `PhysicsWorld.raycastStatic` (buildings occlude visibility). One witness transitions `NORMAL -> ALERTED -> REPORTING -> RECOVERING` and reports the incident after `1.5 s`. Nearby police units report offences immediately.
