# 23 — Real-World Visual Reconstruction & Rendering Architecture

## 1. Hybrid Reconstruction Pipeline (Phase 6)

Project Padma uses a 3-tier hybrid building architecture (`src/world/geo/BuildingHeightEstimator.js`, `src/world/geo/GeoBuildingGenerator.js`, `src/world/geo/LandmarkLoader.js`):

1. **L1 Background Structures (Optimized Batched Geometry):**
   - Extruded exact OSM footprints merged into palette buckets (`wallBuckets` + unified rooftop mesh) to keep draw calls low across all `836` footprints.
2. **L2 Roadside Commercial Buildings (`centerDist < 120 m` or major road fronts):**
   - Street-facing facade selection via `GeoBuildingGenerator.findPrimaryFacadeEdge(outer, roads)` aligning ground-floor shutters, awnings, upper balconies, AC condensers, and Bengali shop signboards toward roadways.
   - Rooftop parapets, concrete stands, overhead water tanks, and staircase *chilekotha* rooms.
3. **L3 Custom GLB Landmarks (`visual-overrides.json`):**
   - Any building ID in `public/maps/rajshahi/shaheb-bazar/visual-overrides.json` (e.g. `way-440309809` Shaheb Bazar Boro Masjid, `way-1058430446` Govt. Promothnath Girls' High School) automatically swaps its procedural mesh with a custom `.glb` asset when `modelUrl` is provided, while preserving polygon collision geometry in `PhysicsWorld`.

## 2. Rendering, Materials & Lighting Upgrades (Phase 7 & 8)

Implemented in `World.js`, `Terrain.js`, `GeoRoadGenerator.js`, `GeoBuildingGenerator.js`, and `game.config.js`:

- **Urban Ground Transition (`Terrain.js`):** Geographic urban maps (`urbanMode: true`) use a weathered dusty concrete/brick-aggregate ground base instead of green lawn grass, keeping green foliage restricted to *Bhubonmohon Park* and grassy areas.
- **Procedural Sky IBL (`World._setupSkyAndFog`):** Generates a lightweight equirectangular sky-and-ground reflection map (`scene.environment`, `environmentIntensity = 0.45`) without external HDRI network dependencies, enabling realistic sky highlights on vehicle paint, recessed window glass, and water surfaces.
- **PBR Texture Maps:**
  - **Facades:** Non-periodic 2D hash plaster weathering + paired `roughnessMap` separating matte masonry/brick walls (`0.88–0.94`) from glossy sky-reflective window glass (`0.22`), with tangent-projected UVs (`tx, tz`) eliminating diagonal seams across angled buildings.
  - **Roads:** Bitumen wear bands, aggregate speckle, paired `roughnessMap` and `bumpMap` (`bumpScale = 0.02`), clean divided one-way carriageways, and intersection-cleared footpaths.
- **Daylight & Shadow Balance:** Raised hemisphere ambient bounce (`hemiIntensity: 1.15`, warm ground bounce `0x8b7e6b`) and tuned PCFSoftShadowMap bias (`-0.0008`, `normalBias: 0.04`) with ACES Filmic tone mapping (`exposure: 1.05`).

## 3. Workflow to Replace Approximate Blocks with Photo-Verified Reconstruction
1. Add street reference photos into `docs/references/` and verify actual floor counts (`building:levels` / meters) in `visual-overrides.json` (`heightOverrides`).
2. Model hero buildings (`Shaheb Bazar Boro Masjid`, corner commercial complexes) in Blender strictly aligned to the exported footprint bounds in `world.json`.
3. Export optimized GLB meshes into `public/assets/landmarks/` and set `"modelUrl": "/assets/landmarks/<name>.glb"` in `visual-overrides.json`.
4. Update signage texture plates inside `ShopfrontAtlas.js` (or UV-mapped building GLBs) using observed local storefront lettering.
