# Project Padma — Development Progress

## Current Status
- **Active Version:** V1.0.0-alpha — Alpha Release and Final Stabilization
- **Current Stage:** Completed codebase audit, WebGL compatibility guard, emergency fuel recovery at `৳0`, shop hours UI, production debug gating, `110/110` passing tests, `vite preview` production verification, and V1.0 Alpha release documentation (`docs/87`–`92`, `CHANGELOG.md`).

---

## Milestone Log

### Milestone 0–6 — V0.1 Foundation & Gameplay QA Audit
- **Date:** 2026-11-29 | **Status:** Completed (`17/17` tests)

### V0.2 — Animated Human Character Integration
- **Date:** 2026-11-29 | **Status:** Completed (`24/24` tests, CC0 Quaternius rigged GLB + 6-state `AnimationMixer`)

### V0.3 — Real-World Geographic Map Integration (Shaheb Bazar, Rajshahi)
- **Date:** 2026-11-29 | **Status:** Completed (`31/31` tests, 836 buildings, 50 roads, 55 intersections)

---

### V0.4 — Rajshahi Environment and Visual Realism
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **L1/L2/L3 Architecture & Height Smoothing:** Created `BuildingHeightEstimator.js` (road-proximity/area/type deterministic heights with `28 m` neighborhood smoothing and `heightMeasured: false` labeling) and upgraded `GeoBuildingGenerator.js` with L2 rooftop parapets, instanced water tanks, *chilekotha* stair headhouses, edge-aligned balconies, AC condenser units, rolling metal shutters, awnings, and L3 landmark override support (`LandmarkLoader.js` + `visual-overrides.json`).
  - **Bengali Shopfront Atlas:** Built `ShopfrontAtlas.js` (`1024 × 512` 4×4 canvas atlas with 16 fictional Bangladeshi shops using `Noto Sans Bengali` Unicode + English subtext) rendered in 1 merged draw call.
  - **Roads, Street Props, Park & Sonadighi:** Fixed parallel road centerline dashes and sky dome clipping; added zebra crosswalks and curbs (`GeoRoadGenerator.js`); added utility poles, overhead wires, roadside tea stalls, trash bins, planters, road signs, *Bhubonmohon Park* walkways/benches/monument, and *Sonadighi* stone embankment & rippled water (`GeoEnvironmentGenerator.js`).
  - **Offline Minimap:** Built `Minimap.js` (offscreen-cached static roads/parks/water/buildings, player position & directional heading, North indicator, zoom `+`/`-`).
  - **Documentation:** Created `docs/13` through `docs/16` and updated `README.md`.
- **Verification:**
  - `npm test`: `37/37` tests passing (including `tests/visual_v04.test.js`).
  - `npm run map:validate` & `npm run build`: Passed cleanly.
  - Headless Chrome before/after verification across all 6 locations (`0` console/runtime errors; `48–57` draw calls, `89.9k–104.3k` triangles, `320 ms` map build).
  - **Recommendation for V0.5:** Introduce drivable local vehicles (auto-rickshaws/CNGs, motorcycles, sedans) with Rapier.js vehicle physics and ambient pedestrian NPCs along Shaheb Bazar's footpaths.

---

### V0.5 — Vehicle Driving System
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Three Vehicle Categories & Procedural Visuals:** Implemented `AutoRickshaw.js` (`35 km/h`), `Sedan.js` (`100 km/h`), and `Motorcycle.js` (`80 km/h`) with `VehicleRegistry.js`, `VehicleAssetLoader.js` (JSON validation + optional GLB fallback), spinning wheels, front wheel/fork steering, motorcycle lean, and brake/reverse tail lights.
  - **Kinematics & Oriented Collision:** Implemented substepped bicycle-model `VehiclePhysics.js`, oriented multi-circle spine vs static boxes/OSM building polygons/other vehicles/world bounds, `CollisionSystem.resolveHorizontalCircleVsOBB` + `pointInOBB`, and parked-vehicle OBB collision for the walking player.
  - **Player State Machine & Driving Animation:** Added `PlayerStateManager.js` (`ON_FOOT`, `ENTERING_VEHICLE`, `DRIVING`, `EXITING_VEHICLE`), `VehicleInteraction.js` (proximity detection, `<= 12 km/h` exit gating, collision-safe exit search), and wired `Driving_Loop` (`DRIVING` state + procedural seated fallback) into `CharacterLoader.js` & `PlayerAnimation.js`.
  - **Camera, HUD, Audio & Road Spawning:** Built `VehicleCamera.js` (`Chase`/`Near`/`Driver`), `VehicleHUD.js` (prompt + km/h speedometer + gear badge), `Minimap.js` active vehicle tracking + parked vehicle markers, `VehicleAudio.js` (procedural motor + horn synthesizer), and `VehicleManager.js` (`7` vehicles spawned across both `shaheb-bazar` and `padma-para`, plus `R` road recovery).
  - **Documentation:** Created `docs/17-VEHICLE-ARCHITECTURE.md`, `docs/18-VEHICLE-PHYSICS.md`, `docs/19-VEHICLE-ASSET-PIPELINE.md`, and `docs/20-VEHICLE-GAMEPLAY.md`, and updated `README.md`.
- **Verification:**
  - `npm test`: `49/49` tests passing (`37` existing + `12` new V0.5 vehicle tests in `tests/vehicles.test.js`).
  - `npm run map:validate` & `npm run build`: Passed cleanly.
  - Headless Chrome E2E verification on `shaheb-bazar`: Verified `7` spawned vehicles, `F` boarding into Electric Auto-Rickshaw, `Driving_Loop` seated animation, speedometer/HUD/minimap tracking, `Chase`/`Near`/`Driver` camera cycling, grounded `F` exit without spurious jump, and Urban Sedan / Commuter Motorcycle driving with `0` console/runtime errors (`3–4 FPS` CPU SwiftShader; `113–150` draw calls, `105.8k–108.4k` triangles).
  - **Recommendation for V0.6:** Introduce ambient pedestrian & vehicle traffic along Shaheb Bazar's roads and footpaths using lightweight pooled agents.

---

### Real-World Accuracy & Visual Reconstruction Audit (Phases 1–12)
- **Date:** 2026-11-29
- **Status:** Geographical/Rendering Foundations Completed; External Reference Photos & Hero GLBs Pending Owner Supply
- **Summary:**
  - **Phase 1 Geographical Audit:** Rendered live top-down orthographic comparison (`500×500m` & `120×120m`) overlaid with raw OpenStreetMap WGS84 geometry. Verified origin (`24.365344, 88.599947`), axes (`+X East, -Z North`), and `< 0.001 m` vertex parity while uncovering overlapping one-way `trunk` widths (`12.5m` on carriageways `8.6m` apart), `2.65km` unclipped road extensions, cross-junction footpath intrusions, and inward-facing alley shopfronts.
  - **Geographical & Environment Corrections:** Fixed one-way carriageway widths & bounds clipping in `process-osm.mjs`; reprocessed `shaheb-bazar/world.json`; fixed oneway dashes, crosswalk overlaps, and multi-point footpath clipping in `GeoRoadGenerator.js`; oriented commercial shopfronts toward streets (`findPrimaryFacadeEdge(outer, roads)`), added tangent-projected facade UVs & removed periodic hash stripe artifacts in `GeoBuildingGenerator.js`; replaced Shaheb Bazar uniform grass plane with weathered paved urban ground in `Terrain.js` (`urbanMode`) while keeping *Bhubonmohon Park* green; added procedural sky IBL reflections and warm ambient bounce in `World.js`.
  - **Asset & Reference Governance:** Created `public/assets/ASSET_MANIFEST.json`, `docs/21-GEOGRAPHIC-ACCURACY-AUDIT.md`, `docs/22-VISUAL-REFERENCE-INVENTORY.md`, `docs/23-REAL-WORLD-RECONSTRUCTION.md`, `docs/24-REQUIRED-3D-ASSETS.md`, and `docs/25-VISUAL-ACCEPTANCE-CRITERIA.md`, transparently marking `character.glb`, procedural vehicles, unverified building heights, and `Boro Masjid` as `Placeholder` / `Approximate` / `Requires manual reconstruction`.
- **Verification:**
  - `npm test`: `49/49` passing; `npm run map:validate`: valid (`836` buildings, `50` roads); `npm run build`: clean.
  - Visual comparison captures verified `0` runtime errors, `100` draw calls, `71,025` triangles, clean dual-carriageway `Natore Road`, eliminated Zero Point footpath overlap, and clean street-facing facades.

---

### V0.6 — Real Asset Integration
- **Date:** 2026-11-29
- **Status:** Completed (Core Character, Sedan, Motorcycle, Asset Pipeline & Boro Jame Mosque Reconstructed; Electric Auto-Rickshaw Pending Custom Model)
- **Summary:**
  - **Casual Human Character Replacement (`character.glb`):** Integrated Polyfork *Suburban Resident* (`CC BY 4.0`, `694 KB`, `9,141` verts) replacing the yellow mannequin while keeping `1.80 m` normalization, capsule collisions, and full 7-clip animation state machine (`Idle`, `Walk`, `Run`, plus appended `Jump_Start`, `Jump_Loop`, `Jump_Land`, and `Driving_Loop` clips generated via `scripts/assets/prepare_character_glb.py`).
  - **Drivable GLB Vehicles (`sedan.glb`, `motorcycle.glb`):** Integrated Polyfork *Boxy Sedan 70s* (`386 KB`) and *Touring Motorcycle* (`396 KB`), both `CC BY 4.0`, with runtime `fetch`/`parseAsync` loading, dimension normalization, `minY=0` grounding, wheel spin (`wheel-fl`/`fr`/`rl`/`rr`/`f`/`r`), and front steering (`steer-fl`/`fr`/`f`) in `VehicleAssetLoader.js` and `VehicleManager.js`. Rejected unrelated cargo trucks for the Electric Auto-Rickshaw, retaining procedural fallback honestly and adding `auto_rickshaw_starter.blend`.
  - **Blender-to-Three.js Pipeline & Validator:** Added `scripts/assets/blender_prepare.py`, `scripts/assets/blender_templates/auto_rickshaw_starter.py`, and `scripts/assets/validate-glb.mjs` (`npm run asset:validate`).
  - **Photo-Referenced Landmark (`Shaheb Bazar Boro Jame Mosque`):** Downloaded 6 Wikimedia Commons photographs (`CC BY-SA 4.0` / `CC BY 4.0`) under `docs/references/shaheb-bazar-boro-masjid/` and built `public/assets/landmarks/boro-masjid.glb` (`1043 KB`, `3,634` verts, `5` PBR materials, `6` embedded PNG albedo+normal maps) wired to `way-440309809` in `visual-overrides.json`.
  - **Documentation:** Updated `ASSET_MANIFEST.json`, `docs/24`, `docs/25`, `README.md`, per-asset `LICENSE.md` files, and added `docs/26-V06-REAL-ASSET-INTEGRATION.md`.
- **Verification:**
  - `npm test`, `npm run asset:validate`, `npm run map:validate`, `npm run build`, and live headless Chrome Before/After inspection (`0` console/page errors, `88–104` draw calls, `65.2k–68.9k` tris).
### V0.7 — Autonomous Traffic and Pedestrian Simulation
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Navigation Graph:** `RoadGraph` builds directed vehicle lanes with Bangladesh left-hand offsets and speed limits; `PedestrianGraph` generates simulated sidewalk network; both built once from `world.json` by `PopulationManager`.
  - **A\* Pathfinding:** `Pathfinder` with binary min-heap, travel-time cost, `maxNodes` guard against disconnected graphs, and `RoutePlanner` unified API.
  - **Traffic Simulation:** `TrafficManager` spawns 6–20 autonomous vehicles per density preset; `TrafficVehicleAI` 9-state machine with lookahead steering, forward cone obstacle detection, stuck recovery; `IntersectionManager` token-based occupancy with auto-release anti-deadlock.
  - **Pedestrian NPCs:** `NPCManager` spawns 12–40 pedestrians; `PedestrianAI` 8-state machine; NPC-NPC separation at 20 Hz; vehicle reaction within 5 m.
  - **Population Management:** `PopulationManager` coordinates all subsystems; distance-based spawn/despawn; density presets `low`/`medium`/`high`; full disposal on map switch.
  - **HUD:** Added Traffic / Pedestrians / NavNodes / Blocked telemetry rows.
  - **Documentation:** Created `docs/27` through `docs/30`.
- **Verification:**
  - `npm test`: **69/69 passing** (49 existing + 20 new V0.7 tests).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser verification: autonomous vehicles spawn and navigate roads, pedestrians walk sidewalks, player can drive among traffic with existing `F`/camera controls intact.


---

### V0.8 — World Interactions, Jobs and Economy
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Gameplay State, Events & Progression:** Implemented `GameState.js`, `GameplayEvents.js`, and `ProgressionManager.js` (XP, levels, distance travelled, job stats).
  - **Economy & Inventory:** Implemented `EconomyManager.js` (`৳500` starting balance, integer BDT ledger, negative-balance and duplicate-reward protection) and `InventoryManager.js` (`ItemRegistry` with `water`, `tea`, `bread`, `rice_meal`, `first_aid_kit`, `delivery_package`, `document_envelope`).
  - **World Interactions, Shops & Service Points:** Implemented `InteractionManager.js` (`E` key, priority selection, 3D markers) and `ShopManager.js` (5 fictional Rajshahi shops + vehicle recovery service point).
  - **Waypoint Navigation & Job System:** Implemented `WaypointManager.js` (3D beacon + A* route rendering on `Minimap.js`) and `JobManager.js` (`JobGenerator`, shared `TransportJobController` for Auto-Rickshaw & Sedan Taxi, shared `DeliveryJobController` for Food & Parcel Delivery, and on-foot `CourierJobController`).
  - **UI & Input Gating:** Added `JobPanel` (`J`), `ShopPanel` (`E`), `InventoryPanel` (`I`), `NotificationManager`, and top HUD gameplay bar (`৳`, level, active job/objective, `[E]` prompt).
  - **Documentation:** Created `docs/31` through `docs/36` and updated `README.md`.
- **Verification:**
  - `npm test`: **76/76 passing** (`69` existing + `7` comprehensive V0.8 gameplay lifecycle tests in `tests/gameplay.test.js`).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E verification (`verify_v08_live.py`): Verified initial `৳500`, Job Board acceptance, Auto-Rickshaw passenger pickup & drop-off (`+৳57` single payout), shop purchase (`-৳35` for Water + Cha), Inventory items, Food Delivery completion (`+৳96`), job cancellation, `padma-para` map switch preserving economy & inventory while clearing active jobs, and `0` runtime errors.

---

### V0.9 — Story Missions and Campaign System
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Data-Driven Campaign & Mission Engine:** Externalized `chapter-01.json`, `characters.json`, `chapter-01-dialogues.json`, and `chapter-01-missions.json` under `public/gameplay/`; implemented `MissionRegistry`, `MissionManager`, `ObjectiveManager` (sequential & `PARALLEL` groups, `EARN_MONEY` delta tracking, pause-aware timers), `MissionCheckpoint`, and `CampaignManager`.
  - **Story Characters & Dialogue:** Implemented `StoryCharacterManager` (**Rafiq**, **Karim**, **Nila**, **Hasan**, **Imran**) and `DialogueManager` + `DialoguePanel` with branching choices and input gating.
  - **Chapter 1 (`M01`–`M10`):** Implemented all 10 missions (*Welcome to Rajshahi*, *First Ride*, *First Income*, *Lunch Break*, *Special Delivery*, *A New Contact*, *Against the Clock*, *The Missing Package*, *Business Opportunity*, *A New Beginning*) with `MissionJournal` (`K`) and HUD integration.
  - **Documentation:** Created `docs/37` through `docs/42` and updated `README.md`.
- **Verification:**
  - `npm test`: **80/80 passing** (`76` existing + `4` Chapter 1 integration tests in `tests/missions.test.js`).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v09_live.py`): Verified `MissionJournal` (`K`), `M01` start & `DialoguePanel` choice progression via `E`/clicks, `M05` timeout failure + retry, `M09` earnings delta, `10/10 (100%)` Chapter 1 completion, and `0` runtime errors.

---

### V0.10 — Police, Wanted Levels and Law Enforcement
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Law, Offences & Witnesses:** Implemented `police.config.js`, `OffenceRegistry.js`, `CrimeManager.js`, `WantedManager.js` (0–5 stars, `SEARCHING`, cooldown decay), and `WitnessManager.js` (line-of-sight building occlusion + delayed reporting).
  - **Police AI, Dispatch, Roadblocks & Arrest:** Implemented `PoliceUnit.js`, `PoliceVehicleAI.js`, `PolicePedestrianAI.js`, `PoliceDispatchManager.js`, `RoadblockManager.js`, `ArrestManager.js`, and `PoliceManager.js` with `Vehicle.ownership` metadata and clean map-switch disposal.
  - **UI, Jobs & Missions:** Added `WantedHUD.js`, `ArrestPanel.js`, minimap police/roadblock markers, Dev HUD law telemetry, `JobManager` arrest cancellation, and optional side missions `P01`/`P02`.
  - **Documentation:** Created `docs/43` through `docs/48` and updated `README.md`.
- **Verification:**
  - `npm test`: **85/85 passing** (`80` existing + `5` V0.10 law enforcement suites in `tests/law.test.js`).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v010_live.py`): Verified `0`-star patrols, 3-star dispatch & roadblocks, `SEARCHING` state, `E` surrender -> `ArrestPanel` (`-৳50`), civic post release, `padma-para` cleanup, and `0` runtime errors.

---

### V0.11 — Combat, Health, Damage and Respawn
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Health, Stamina & Damage:** Implemented `combat.config.js`, `HealthComponent.js`, `StaminaManager.js`, `DamageManager.js`, `PlayerController` sprint/jump stamina & fall landing impact, and `HealthHUD.js`.
  - **Combat, Equipment & Hostiles:** Implemented `EquipmentRegistry.js`, `EquipmentManager.js` (`Q`, `1–3`, `R`, mouse), `HitDetection.js` (building occlusion), `CombatManager.js`, `HostileNPCController.js` (`TRAINING_TARGET` & capped `HOSTILE`), and `combat-side-missions.json` (`C01`–`C03`).
  - **Vehicle Condition, Medical & Respawn:** Implemented `VehicleCondition.js`, `VehicleRepairManager.js`, `MedicalServiceManager.js`, `PlayerLifecycle.js`, `RespawnManager.js`, and `DefeatPanel.js` with `JobManager`/`MissionManager` defeat & disabled-vehicle failure integration.
  - **Documentation:** Created `docs/49` through `docs/55` and updated `README.md`.
- **Verification:**
  - `npm test`: **90/90 passing** (`85` existing + `5` V0.11 combat/health/respawn suites in `tests/combat.test.js`).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v011_live.py`): Verified `Shift+W` stamina drain & recovery, `Digit3`/`KeyR` blaster equip & reload, training target damage, `ShopPanel` `#btn-repair-vehicle` (`0% -> 100%`, `-৳150`), `DefeatPanel` -> clinic respawn (`100 HP`, `100 ST`, `-৳100`), `padma-para` state preservation, and `0` runtime errors.

---

### V0.12 — Persistence, Main Menu, Settings and Audio
- **Date:** 2026-11-29
- **Status:** Completed
- **Summary:**
  - **Application Lifecycle & Menus:** Implemented `ApplicationState.js`, `Application.js`, `SessionManager.js`, `MainMenu.js`, `LoadingScreen.js`, and extended `PauseMenu.js` with Save/Load/Map/Settings/Controls/Restart/Return-to-Menu.
  - **Persistence & Recovery:** Implemented `SaveSchema.js`, `SaveMigration.js`, `SaveValidator.js`, `IndexedDBStorage.js`, `SaveManager.js`, `AutosaveManager.js`, and `SaveLoadPanel.js` (1 autosave + 5 manual slots, backup recovery, safe position restoration, JSON export/import).
  - **Settings, Input & Audio:** Implemented `SettingsManager.js`, `GraphicsSettings.js`, `SettingsPanel.js`, `InputBindings.js`, `ControlsPanel.js`, `AudioRegistry.js`, `AudioManager.js`, `AmbientAudio.js`, `MusicController.js`, and `AudioManager`-integrated `VehicleAudio.js`.
  - **Map & Tutorial:** Implemented `[M]` `WorldMapPanel.js`, `WaypointManager.js` priority (`MISSION > JOB > CUSTOM`), and `TutorialManager.js`.
  - **Documentation:** Created `docs/56` through `docs/63` and updated `README.md`.
- **Verification:**
  - `npm test`: **95/95 passing** (`90` existing + `5` V0.12 persistence/settings/audio/lifecycle suites in `tests/persistence_v012.test.js`).
  - `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v012_live.py`): Verified Main Menu -> New Game (`2189 ms`), `[M]` Full-Screen Map waypoint, IndexedDB save -> browser reload -> `Continue` restoration (`৳850`, `water: 2`, `M01`), Settings & Controls persistence (`low` preset, `0.45` master volume, `KeyV` jump), Return-to-Menu clean restart (`33 MB` heap), and `0` runtime errors.

---

### V0.13 — Rajshahi World Expansion and Dynamic World Streaming
- **Date:** 2026-11-30
- **Status:** Completed (`2000 × 2000 m` / `4 km²` verified; single Overpass `3×3 km` timed out with `HTTP 504`)
- **Summary:**
  - **Geographical Pipeline & Chunks:** Built `fetch-osm-data.mjs`, `generate-world-chunks.mjs`, `validate-world-chunks.mjs`, and `WorldCoordinateSystem.js`; generated `64` deterministic `250 × 250 m` chunks (`8,360` buildings, `397` roads, `551` intersections, `55` verified OSM landmarks, `0` duplicates, `0` disconnected road components).
  - **Dynamic Streaming & Resource Management:** Implemented `WorldStreamingManager.js`, `WorldChunk.js`, `ChunkLoader.js`, `ChunkBuilder.js`, `ChunkResourceManager.js`, `SimulationLODManager.js`, `PhysicsWorld.removeCollidersByOwner()`, and `World.js` streaming integration.
  - **Global Navigation, Save/Load & UI:** Implemented `HierarchicalPathfinder.js`, `PointOfInterestRegistry.js`, `SessionManager` `ensureStreamingAt()`, `WorldMapPanel` landmark rendering, and Dev HUD `Chunk`/`Stream` telemetry + chunk boundary debug visualization.
  - **Documentation:** Created `docs/64` through `docs/72` and updated `README.md`.
- **Verification:**
  - `npm test`: **102/102 passing** (`95` existing + `7` V0.13 streaming/projection/navigation suites in `tests/streaming_v013.test.js`).
  - `npm run world:validate`, `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v013_live.py`): Verified `rajshahi-expanded` load (`4,707 ms`, `17` active chunks), `66`-waypoint cross-chunk route on `[M]` map, `KeyW` driving + outer chunk `chunk_2_-2` streaming & disposal (`334` geometries / `320` materials disposed), save/reload/`Continue` restoration at `(620, -418)` (`chunkReady: true`, `235 MB` heap), simulated chunk failure + `retryChunk()` recovery, and `0` runtime errors.

---

### V0.14 — Final Gameplay Integration and Alpha Preparation
- **Date:** 2026-11-30
- **Status:** Completed (V1.0 Alpha Baseline)
- **Summary:**
  - **World Clock & Dynamic Weather:** Implemented `TimeOfDayManager.js` (24h clock, `DAWN`/`DAY`/`DUSK`/`NIGHT` lighting & population schedules) and `WeatherManager.js` (`CLEAR`, `OVERCAST`, `LIGHT_RAIN`, `MONSOON_RAIN`, `FOG` with rain particles and wet-road grip scaling).
  - **Garages, Ownership & Fuel/Battery:** Implemented `FuelManager.js` (`VehicleFuel`), `GarageManager.js`, and `GaragePanel.js` (`৳800`–`৳2,000` vehicle purchase, summoning, `৳60` refuel/recharge), wired into `VehiclePhysics.js` and `VehicleHUD.js`.
  - **Shop Hours, Landmark Discovery & Achievements:** Added `openHour`/`closeHour` to `ShopRegistry.js` & `ShopManager.js`; implemented `LandmarkDiscoveryManager.js`, `AchievementManager.js`, and `ProgressPanel.js` (`[P]`); integrated V0.14 SFX and `SaveManager` persistence.
- **Verification:**
  - `npm test`: **107/107 passing** (`102` existing + `5` V0.14 alpha suites in `tests/alpha_v014.test.js`).
  - `npm run world:validate`, `npm run asset:validate`, `npm run map:validate`, `npm run build`: all passed cleanly.
  - Browser E2E (`verify_v014_live.py`): Verified `ProgressPanel` (`KeyP`), Dusk + `LIGHT_RAIN` weather + `KeyW` Auto-Rickshaw driving with battery drain (`99.99%`), garage vehicle purchase & landmark discovery (`first_landmark`, `vehicle_owner`), Save/Reload/`Continue` persistence, and `0` runtime errors.
