# Project Padma — Development Progress

## Current Status
- **Active Version:** V0.6 — Real Asset Integration
- **Current Stage:** Replaced yellow mannequin, procedural Sedan, procedural Motorcycle, and generic Shaheb Bazar Boro Jame Mosque block with licensed CC BY 4.0 GLBs + photo-referenced PBR mosque GLB; established Blender-to-Three.js asset pipeline & GLB validator (`npm run asset:validate`). Electric Auto-Rickshaw GLB and remaining corner buildings are honestly tracked as missing external assets with starter `.blend` scaffolding.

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
