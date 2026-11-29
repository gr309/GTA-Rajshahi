# Project Padma — Development Progress

## Current Status
- **Active Version:** V0.4 (Rajshahi Environment and Visual Realism)
- **Current Stage:** V0.4 completed and verified.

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
