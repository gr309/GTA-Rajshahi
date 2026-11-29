# 24 — Required 3D Assets, Specifications & Acquisition Workflow

This document specifies every asset still classified as **Placeholder** or **Requires manual reconstruction**, tracked centrally in `public/assets/ASSET_MANIFEST.json`. **No placeholder model is represented as a finished visual asset.**

## 1. Playable Human Character (Phase 4 / V0.6)

- **Current Status:** `Verified (Stylized Casual Human GLB)` — `public/assets/characters/default/character.glb` (Polyfork *Suburban Resident*, `CC BY 4.0`, `694 KB`, `9,141` vertices, `7` clips).
- **Details & Pipeline:**
  - Casual blue shirt, undershirt sleeves, dark trousers, tan shoes, hair, and facial features; scaled automatically to `1.80 m` (`+Z` forward, feet at `y = 0`).
  - Skeletal animations: original `Idle`, `Walk`, `Run`, plus appended keyframed `Jump_Start`, `Jump_Loop`, `Jump_Land`, and `Driving_Loop` via `scripts/assets/prepare_character_glb.py`.
  - Future upgrade option (V0.7+): swap to a photorealistic South Asian character wearing a local panjabi/t-shirt with higher-resolution baked PBR skin/fabric maps using the same `character.config.json` schema (`npm run asset:validate`).

## 2. Drivable Vehicle GLB Specifications (Phase 5 / V0.6)

Drop-in `.glb` replacements are configured via `modelUrl` in `public/assets/vehicles/<id>/vehicle.config.json`:

1. **Priority 1 — Rajshahi Electric Auto-Rickshaw ("EasyBike / Borak"):**
   - **Current Status:** `Missing external asset` — retains procedural Three.js fallback (`src/vehicles/types/AutoRickshaw.js`) plus dimensioned Blender starter file `public/assets/vehicles/auto-rickshaw/auto_rickshaw_starter.blend` (`scripts/assets/blender_templates/auto_rickshaw_starter.py`).
   - **Real-World Spec Targets:** Length `2.75 m`, Width `1.38 m`, Height `1.78 m`, `wheelRadius ~0.24 m`, `wheelbase ~1.90 m`.
   - **Required Blender Components:** Curved fiberglass/sheet-metal nose fairing, tubular windshield frame + glass, supported overhead canopy roof with side rain curtains/bars, 3-wheel configuration (`steer-f` -> `wheel-f`, `wheel-rl`, `wheel-rr`), bench seating, headlight, side indicators, and brake/reverse tail lights.
   - **Orientation:** `+Z` forward, wheels resting on `Y = 0`, export to `public/assets/vehicles/auto-rickshaw/auto-rickshaw.glb`, validate with `npm run asset:validate`, then set `modelUrl`.
2. **Priority 2 — Commuter Motorcycle (`100cc–125cc` / Touring):**
   - **Current Status:** `Verified (Stylized GLB)` — `public/assets/vehicles/motorcycle/motorcycle.glb` (Polyfork *Touring Motorcycle*, `CC BY 4.0`, `396 KB`, `19,740` vertices, normalized to `2.10 m` with `steer-f`, `wheel-f`, `wheel-r`). Future pass may swap to a lighter 100cc commuter silhouette if desired.
3. **Priority 3 — Urban Sedan:**
   - **Current Status:** `Verified (Stylized GLB)` — `public/assets/vehicles/sedan/sedan.glb` (Polyfork *Boxy Sedan 70s*, `CC BY 4.0`, `386 KB`, `10,521` vertices, normalized to `4.35 m` with `steer-fl`, `steer-fr`, `wheel-fl`, `wheel-fr`, `wheel-rl`, `wheel-rr`).

## 3. Priority Hero Landmarks (Phase 6 & V0.6)

| Target Asset Path | Target OSM ID | Status | Notes |
|---|---|---|---|
| `/assets/landmarks/boro-masjid.glb` | `way-440309809` | **Reconstructed (`V0.6`)** | **Shaheb Bazar Boro Jame Mosque** (`16.04, 55.06`): `1043 KB`, `3,634` verts, `5` PBR materials, `6` embedded PNG albedo+normal textures built from 6 Wikimedia CC BY-SA 4.0 photos (`scripts/assets/build_boro_masjid_glb.py`). |
| `/assets/landmarks/promothnath-school.glb` | `way-1058430446` | **Requires manual reconstruction** | **Govt. Promothnath Girls' High School** (`218.59, -11.72`): awaiting field photography & custom Blender GLB. |
| `/assets/landmarks/zero-point-island.glb` | `node/773392322` | **Missing reference** | Zero Point corner traffic island / civic monument if verified in owner reference photography. |

## 4. External Asset Provenance Rule
Every external or custom file added under `public/assets/` must register its **Source**, **Author**, **License**, **Modifications**, **Scale**, **Orientation**, and **Restrictions** in `public/assets/ASSET_MANIFEST.json` and a companion `LICENSE.md`.
