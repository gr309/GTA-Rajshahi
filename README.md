# Project Padma (V1.0.0-alpha)

A browser-based 3D open-world game prototype inspired by **Rajshahi, Bangladesh** (working title: **Project Padma**).

Built with **Vite**, **JavaScript (ES Modules)**, **Three.js**, and **WebGL**.

## V0.14 Features — Final Gameplay Integration & Alpha Preparation
- **World Clock, Day-Night Cycle & Dynamic Weather (`TimeOfDayManager.js`, `WeatherManager.js`):** Pause-aware 24-hour clock (`08:30 AM` start) modulating sky/fog/sun lighting and daily traffic/pedestrian schedules, plus dynamic weather (`CLEAR`, `OVERCAST`, `LIGHT_RAIN`, `MONSOON_RAIN`, `FOG`) with rain particles and wet-road traction scaling.
- **Vehicle Ownership, Garages & Fuel/Battery (`GarageManager.js`, `GaragePanel.js`, `FuelManager.js`):** Fictional Rajshahi Garages for buying, storing, summoning, and refueling/recharging (`৳60`) vehicles, with per-vehicle Fuel/Battery (`B:`/`F:` in `VehicleHUD`) that drains while driving and disables throttle at `0%`.
- **Shop Operating Hours, Landmark Discovery & Achievements (`ShopRegistry.js`, `LandmarkDiscoveryManager.js`, `AchievementManager.js`, `ProgressPanel.js` `[P]`):** Time-of-day shop hours (with 24h Pharmacy & Vehicle Service), proximity discovery of verified OSM landmarks (`+৳50`, `+30 XP`), 8 achievements, and full V0.14 Save/Load persistence.

## V0.13 Features — Rajshahi World Expansion & Dynamic Streaming
- **2×2 km (`4 km²`) Chunked Rajshahi World (`public/worlds/rajshahi/`):** Expanded beyond Shaheb Bazar into a `64`-chunk (`250 × 250 m` each) OpenStreetMap world containing **`8,360` buildings**, **`397` roads**, **`551` intersections**, and **`55` verified OSM landmarks** (`npm run world:fetch`, `world:chunks`, `world:validate`).
- **Dynamic World Streaming (`src/world/WorldStreamingManager.js`, `ChunkLoader.js`, `ChunkBuilder.js`, `ChunkResourceManager.js`):** Asynchronous `fetch` + `AbortController` chunk loading, forward velocity prefetching, hysteresis unloading, per-frame build budgets, selective `PhysicsWorld.removeCollidersByOwner()`, ref-counted shared materials, and `SimulationLODManager`.
- **Cross-Chunk Navigation & POIs (`HierarchicalPathfinder.js`, `PointOfInterestRegistry.js`):** Global `road-index.json` enables cross-chunk A* routing, `[M]` full-screen map navigation, traffic/NPCs/police/jobs/save-load across chunks, and chunk-boundary debug visualization in Dev HUD.

## V0.12 Features — Persistence, Main Menu, Settings & Audio
- **Application Lifecycle & Main Menu (`src/app/`, `src/ui/MainMenu.js`, `src/ui/LoadingScreen.js`):** Centralized `APP_STATES` (`BOOTING`, `MAIN_MENU`, `LOADING`, `PLAYING`, `PAUSED`, `DEFEATED`, `RETURNING_TO_MENU`, `ERROR`), staged loading screen, browser visibility/focus pause handling, and clean return-to-menu session disposal.
- **Save/Load System (`src/persistence/`):** IndexedDB save storage (`1` autosave + `5` manual slots + `autosave-backup` recovery), versioned schema (`v1`), validation/migration, safe position recovery, JSON export/import, and debounced `AutosaveManager`.
- **Settings, Input Customization & Audio (`src/settings/`, `src/input/InputBindings.js`, `src/audio/`):** Persistent `SettingsManager` (`localStorage`), live Graphics presets (`low`/`medium`/`high`/`custom`), 6-bus procedural Web Audio (`AudioManager`, `AmbientAudio`, `VehicleAudio`, `MusicController`), and interactive key rebinding (`ControlsPanel`) with conflict detection.
- **Full-Screen Map & Tutorial (`src/ui/WorldMapPanel.js`, `src/tutorial/TutorialManager.js`):** `[M]` interactive map with pan/zoom, category filters, custom waypoints (`MISSION > JOB > CUSTOM` priority), and toggleable contextual tutorial hints.

## V0.11 Features — Combat, Health, Damage & Respawn
- **Health, Stamina & Centralized Damage (`src/health/`):** `HealthComponent` (`100 HP`), `StaminaManager` (`100 ST` sprint/jump/melee drain + delayed regen), and `DamageManager` (fall impact, vehicle collision, melee/ranged, and hostile NPC damage with cooldown deduplication).
- **Fictional Combat, Equipment & Hostiles (`src/combat/`, `src/npc/HostileNPCController.js`):** Non-graphic `unarmed` (`1`), `bamboo_staff` (`2`), and `paint_blaster` (`3`, `12/24` ammo + `R` reload), building-occluded `HitDetection`, stationary `TRAINING_TARGET` actors, capped `HOSTILE` encounters, and optional combat side missions (`C01`–`C03`).
- **Vehicle Condition, Medical Services & Respawn (`src/vehicles/VehicleCondition.js`, `src/services/MedicalServiceManager.js`, `src/gameplay/RespawnManager.js`):** Vehicle degradation (`HEALTHY`/`DAMAGED`/`CRITICAL`/`DISABLED`) with `৳150` shop repair, edible/medical inventory healing, fictional clinics, `DefeatPanel`, and affordable clinic respawn (`৳100` cap, `3.0 s` invulnerability).

## V0.10 Features — Police, Wanted Levels & Law Enforcement
- **Offence & Witness Detection (`src/law/`):** `CrimeManager`, `OffenceRegistry`, and `WitnessManager` detect fictional offences (unauthorized vehicle use, reckless driving, significant collisions) with cooldown deduplication and building-occluded witness line-of-sight reporting.
- **0–5 Star Wanted & Search System (`WantedManager` & `WantedHUD`):** Dynamic wanted star UI, `PURSUIT` vs `SEARCHING` states, and pause-aware cooldown decay.
- **Police Patrols, Dispatch, Roadblocks & Arrest (`src/police/`):** Ambient `PATROL_CAR` and `FOOT_OFFICER` patrols, `PoliceDispatchManager` response caps, `RoadblockManager` temporary barriers (`>= 3` stars), `ArrestManager` (`E` surrender, affordable `৳` fines, fictional civic post release), and `JobManager`/`MissionManager` (`P01`, `P02`) integration.

## V0.9 Features — Story Missions & Chapter 1 Campaign
- **Data-Driven Mission Engine (`src/missions/` & `public/gameplay/`):** JSON-configured `MissionRegistry`, `MissionManager`, `ObjectiveManager` (sequential + `PARALLEL` objective groups), `MissionCheckpoint`, and `CampaignManager` supporting `LOCKED` → `AVAILABLE` → `IN_PROGRESS` → `COMPLETED`/`FAILED` lifecycles with idempotent rewards.
- **Chapter 1 — A New Beginning (`M01`–`M10`):** 10 playable story missions featuring 5 persistent story characters (**Rafiq**, **Karim**, **Nila**, **Hasan**, **Imran**) and branching `DialoguePanel` conversations.
- **Mission Journal (`[K]`) & Story HUD:** Track available, active, failed (retryable), and completed missions, set minimap waypoints to mission contacts, and view active story objectives and timers in the HUD.

## V0.8 Features — World Interactions, Jobs & Economy
- **Bangladeshi Taka (`৳`) Economy & Progression:** Centralized `GameState`, `EconomyManager` (starting balance `৳500`, integer transactions, duplicate-reward prevention, negative-balance protection), `GameplayEvents`, and `ProgressionManager` (XP, levels, and travel/job statistics preserved across map switches).
- **Playable Jobs (`JobManager` & `JobPanel` `[J]`):** Reachable jobs generated from `RoadGraph`/`PedestrianGraph`: **EasyBike Passenger Trip** (auto-rickshaw), **Sedan Taxi Fare** (sedan), **Hot Meal Delivery** & **Bazar Parcel Dispatch** (inventory-tracked with optional countdowns), and **On-Foot Document Courier**.
- **World Interactions, Shops & Service Points (`[E]`):** Contextual `InteractionManager` for job providers, pickup/delivery points, **5 fictional Rajshahi shops & vehicle service points** (`ShopPanel`), and stackable **Inventory (`[I]`)** (`water`, `tea`, `bread`, `rice_meal`, `first_aid_kit`, `delivery_package`, `document_envelope`).
- **A\* Waypoint Navigation:** `WaypointManager` renders a 3D destination beacon and live A\* route guidance on the minimap with automatic deviation recalculation.

## V0.7 Features — Autonomous Traffic and Pedestrian Simulation
- **Road Navigation Graph:** Directed graph built offline from OSM `world.json` with Bangladesh left-hand lane offsets, speed limits by highway type, and oneway support — no live API calls.
- **A\* Route Planning:** `Pathfinder` plans vehicle and pedestrian routes; `RoutePlanner` exposes a unified API for random destinations, event-driven replanning, and unreachable-destination fallback.
- **Autonomous Traffic Vehicles:** Up to 20 electric auto-rickshaws, sedans, and motorcycles navigate the real Shaheb Bazar road network using existing `VehiclePhysics` bicycle model, 9-state AI (`DRIVING` → `BRAKING` → `RECOVERING`), and lookahead steering.
- **Pedestrian NPCs:** Up to 40 procedural pedestrians (colour-varied low-poly meshes) walk simulated sidewalk networks, react to vehicles within 5 m, and perform basic road crossing.
- **Population Management:** Distance-based spawn/despawn rings (vehicles: 30–220 m; peds: 15–85 m), configurable density presets (Low/Medium/High), AI at 20–25 Hz, population checks at 1 Hz, and full cleanup on map switching.
- **Dev HUD:** Traffic vehicle count, pedestrian count, road graph node/edge count, and blocked vehicle count added to the developer telemetry panel.

## V0.6 Features — Real Asset Integration & Landmark Reconstruction
- **Casual Rigged Human Character (`character.glb`):** Integrated Polyfork *Suburban Resident* (`CC BY 4.0`, blue casual shirt, trousers, shoes, facial features & hair) scaled to `1.80 m` with full 7-state skeletal animation (`Idle`, `Walk`, `Run`, `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Driving_Loop`).
- **Textured / Modeled GLB Vehicles (`sedan.glb`, `motorcycle.glb`):** Upgraded **Urban Sedan** (*Boxy Sedan 70s*, `CC BY 4.0`) and **Commuter Motorcycle** (*Touring Motorcycle*, `CC BY 4.0`) with runtime wheel spin (`wheel-*`) and front steering (`steer-*`) pivots in `VehicleAssetLoader`. Bangladeshi **Electric Auto-Rickshaw** retains procedural geometry honestly alongside `auto_rickshaw_starter.blend` pending an authentic EasyBike/Borak GLB model.
- **Blender-to-Three.js Asset Pipeline:** Added `scripts/assets/blender_prepare.py`, `scripts/assets/validate-glb.mjs` (`npm run asset:validate`), and Blender starter template generation.
- **Photo-Referenced Landmark Reconstruction (`Shaheb Bazar Boro Jame Mosque`):** Replaced the generic mosque box at `way-440309809` with `public/assets/landmarks/boro-masjid.glb` (`5` PBR materials, `6` embedded PNG albedo+normal maps) reconstructed from Wikimedia Commons CC BY-SA 4.0 photographs (`docs/references/shaheb-bazar-boro-masjid/`).

## V0.5 Features
- **Drivable Vehicle System (Shaheb Bazar & Padma Para):**
  - **Three Vehicle Categories:** Iconic Rajshahi **Electric Auto-Rickshaw** (`35 km/h`, 3 wheels, canopy roof), **Urban Sedan** (`100 km/h`, 4 wheels, modeled GLB), and **Commuter Motorcycle** (`80 km/h`, 2 wheels, modeled GLB with cornering lean), driven by `vehicle.config.json` and `VehicleAssetLoader`.
  - **Arcade Physics & Oriented Collision:** Adaptive substepped bicycle-model physics (`VehiclePhysics`), multi-circle spine collisions against OSM buildings/props/vehicles/bounds, and parked-vehicle OBB collision for the on-foot player.
  - **Seamless Boarding, Camera & HUD:** Explicit `PlayerStateManager` (`ON_FOOT`, `ENTERING_VEHICLE`, `DRIVING`, `EXITING_VEHICLE`), embedded `Driving_Loop` seated humanoid animation, speed-gated safe exit validation (`<= 12 km/h`), 3-mode `VehicleCamera` (`Chase`, `Near`, `Driver`), speedometer/gear HUD, minimap vehicle tracking, road recovery (`R`), and procedural Web Audio motor & horn synthesis.

## V0.4 Features
- **Rajshahi Architectural & Streetscape Realism (Shaheb Bazar `500 × 500 m`):**
  - **L1 / L2 / L3 Building Tiers:** Lightweight merged L1 background buildings, detailed L2 roadside buildings (rooftop parapets, water tanks, *chilekotha* stair rooms, edge-aligned balconies, AC units, rolling shutters, awnings, and Bengali Unicode shop signboards via a shared 4×4 `ShopfrontAtlas`), and config-driven L3 GLB landmark overrides (`visual-overrides.json` with procedural fallback).
  - **Smoothed Height Estimation:** `BuildingHeightEstimator` combines road proximity, footprint area, type context, and `28 m` neighborhood smoothing (explicitly flagged `heightMeasured: false` where OSM lacks height/levels).
  - **Enhanced Streets, Bhubonmohon Park & Sonadighi:** Parallel dashed lane markings, intersection zebra crosswalks, curbs, utility poles with overhead wires, streetlights, roadside tea stalls, trash bins, road signs, park walkways/benches/planters, and stone embankments around *Sonadighi* pond.
- **Offline Geographic Minimap:** Real-time top-right radar rendered from local map JSON showing roads, building footprints, parks, water, player position/heading, North indicator, and `+`/`-` zoom controls.
- **Multi-Map Support:** Switch between **Shaheb Bazar (Real OSM • 500×500 m)** and **Padma Para (Fictional Dev Map • 200×200 m)** via the Start Screen / Pause Menu or `?map=padma-para`.
- **Rigged & Animated Human Character (V0.2):** CC0 1.0 rigged humanoid (`character.glb`) with a 6-state `THREE.AnimationMixer` controller (`IDLE`, `WALK`, `RUN`, `JUMP`, `FALL`, `LAND`) and procedural fallback.

## Prerequisites
- **Node.js** v18+ (tested on Node v20.20.2)
- **npm** v9+
- A modern desktop browser with WebGL support (Chrome, Edge, Firefox, Safari)

## Setup & Running Locally

```bash
# Install dependencies
npm install

# Start development server (with Dev HUD enabled by default)
npm run dev

# Run all unit & regression tests
npm test

# Build for production
npm run build

# Validate GLB assets (size, vertices, textures, animation clips)
npm run asset:validate

# Preview production build
npm run preview
```

## Offline Geographic Map Pipeline Commands
No live Overpass requests are made during gameplay:

```bash
npm run map:download -- --lat 24.365344 --lon 88.599947 --width 500 --depth 500 --out public/maps/rajshahi/shaheb-bazar/raw-osm.json
npm run map:process -- --in public/maps/rajshahi/shaheb-bazar/raw-osm.json --out-dir public/maps/rajshahi/shaheb-bazar --id shaheb-bazar --name "Shaheb Bazar (Zero Point)"
npm run map:validate -- public/maps/rajshahi/shaheb-bazar
```

See [docs/10-GEOGRAPHIC-DATA-PIPELINE.md](docs/10-GEOGRAPHIC-DATA-PIPELINE.md), [docs/13-PROCEDURAL-ARCHITECTURE.md](docs/13-PROCEDURAL-ARCHITECTURE.md), [docs/14-ENVIRONMENT-ASSET-SYSTEM.md](docs/14-ENVIRONMENT-ASSET-SYSTEM.md), [docs/15-LANDMARK-OVERRIDES.md](docs/15-LANDMARK-OVERRIDES.md), [docs/16-VISUAL-PERFORMANCE.md](docs/16-VISUAL-PERFORMANCE.md), and [docs/17-VEHICLE-ARCHITECTURE.md](docs/17-VEHICLE-ARCHITECTURE.md) through [docs/20-VEHICLE-GAMEPLAY.md](docs/20-VEHICLE-GAMEPLAY.md).

## Controls

| Key / Input | Action |
|---|---|
| `W` `A` `S` `D` | Move on foot / Drive & Steer vehicle |
| `Shift` | Run / Sprint on foot |
| `Space` | Jump on foot / Handbrake in vehicle |
| `E` | Interact with nearby shop, job kiosk, pickup, or delivery recipient |
| `F` | Enter nearby vehicle / Exit vehicle (`<= 12 km/h`) |
| `I` | Toggle Inventory & Profile panel |
| `J` | Toggle Jobs & Contracts board |
| `K` | Toggle Campaign & Mission Journal |
| `P` | Toggle City Progress, Landmarks & Achievements |
| `M` | Toggle Full-Screen World Map |
| `C` | Cycle vehicle camera (`Chase` / `Near` / `Driver`) |
| `H` | Sound vehicle horn |
| `Mouse` | Rotate camera (click viewport for Pointer Lock) |
| `Scroll Wheel` | Adjust on-foot camera follow distance |
| `Q` / `1` `2` `3` | Cycle or select equipment (`Unarmed`, `Bamboo Staff`, `Marker Blaster`) |
| `Left Click` | Primary equipment action (when Pointer Lock active) |
| `Right Click` | Focus / aim stance |
| `R` | Reload ranged marker (on foot) / Reset position (on foot) / Recover vehicle (driving) |
| `Escape` | Release mouse & Pause / Resume |

## Known Limitations
- OpenStreetMap data for Shaheb Bazar lacks `height`/`building:levels` tags on all 836 buildings and `width` tags on roads; heights and unmeasured road widths use deterministic estimates documented in `metadata.json` and [docs/12-RAJSHAHI-MAP-COVERAGE.md](docs/12-RAJSHAHI-MAP-COVERAGE.md).
- Custom L3 landmarks currently cover **Shaheb Bazar Boro Jame Mosque** (`way-440309809`, `/assets/landmarks/boro-masjid.glb`); other landmarks and Zero Point corner blocks retain procedural facades until reference photography is captured (`docs/24-REQUIRED-3D-ASSETS.md`).
- The **Electric Auto-Rickshaw** retains its procedural model pending an authentic Bangladeshi EasyBike/Borak GLB modeled from `public/assets/vehicles/auto-rickshaw/auto_rickshaw_starter.blend`.
- Headless browser verification runs on CPU SwiftShader (`2–4 FPS`); interactive pointer lock and hardware GPU frame rates should be verified manually in a desktop browser via `npm run dev`.

## License & Attribution
- Map data in `public/maps/rajshahi/shaheb-bazar/` is derived from **OpenStreetMap** under the **Open Database License (ODbL 1.0)** — `© OpenStreetMap contributors`.
- Human character (`character.glb`: *Suburban Resident*), Sedan (`sedan.glb`: *Boxy Sedan 70s*), and Motorcycle (`motorcycle.glb`: *Touring Motorcycle*) are by **Polyfork** under **CC BY 4.0** (see per-asset `LICENSE.md` files and [public/assets/ASSET_MANIFEST.json](public/assets/ASSET_MANIFEST.json)).
- Reference photography for Shaheb Bazar Boro Jame Mosque (`docs/references/shaheb-bazar-boro-masjid/`) is licensed under **CC BY-SA 4.0** / **CC BY 4.0** via Wikimedia Commons (see [ATTRIBUTION.md](docs/references/shaheb-bazar-boro-masjid/ATTRIBUTION.md)).
- Engine, procedural geometry, textures, and custom `boro-masjid.glb` reconstruction are original to Project Padma.
# GTA-Rajshahi
