# 25 — Visual Acceptance Criteria & Honest Status Matrix

Passing unit tests (`49/49`) and production Vite builds does **not** constitute visual completion of Rajshahi. Every major subsystem is tracked honestly below using the five visual acceptance statuses defined by the project roadmap.

## 1. Visual Acceptance Status Matrix (As of Current Build)

| Component | Audit Status | Honest Assessment & Basis |
|---|---|---|
| Origin, BBox & Tangent Projection | **Verified** | Exact `24.365344° N, 88.599947° E` match; `< 0.001 m` error against raw OSM nodes in `phase1_overlay_diff.png` |
| Road Network Topology & Divided Trunk Alignment | **Verified** | Dual one-way `Natore Road` carriageways separated (`7.2 m` width), bounds-clipped, center dashes restricted to two-way roads, Zero Point footpath overlap eliminated |
| Building Footprints (`836` polygons) | **Verified** | Direct polygon extrusion matches raw OSM cyan outlines across all `500 × 500 m` |
| Park (`Bhubonmohon`) & Pond (`Sonadighi`) Shapes | **Verified** | Exact OSM polygons rendered; green park grass preserved inside paved urban bazaar terrain |
| Road Asphalt, Footpath Pavers & Sky IBL Lighting | **Approximate** | Procedural aggregate, roughness/bump variation, and equirectangular sky IBL (`100` draw calls, `71,025` tris); realistic base feel but not photo-scanned |
| Building Heights (`836` buildings) & Facades | **Approximate** | Deterministic estimates (`0` OSM height/levels tags); L2 commercial details now orient correctly toward roads without diagonal lattice seams |
| Street Props (Trees, Poles, Tea Stalls, Crosswalks) | **Approximate / Placeholder** | Helpful urban clutter along avenues; low-poly sphere trees and generic stalls require Rajshahi photo verification |
| **Shaheb Bazar Boro Jame Mosque (`way-440309809`)** | **Reconstructed (V0.6 Photo-Referenced)** | Custom `boro-masjid.glb` (`1043 KB`, `3,634` verts, `6` embedded PNG albedo+normal PBR maps) built from 6 Wikimedia Commons CC BY-SA 4.0 photos matching terracotta brickwork, arched blue glass curtain walls, dark bronze louvers, central semi-cylinder with slit windows, 4 rooftop domes, and open cage minaret |
| **39 Core Zero Point Buildings** | **Missing reference** | Accurate ground footprints only; require owner field photos to verify colors, signage, balconies & upper tiers |
| **Playable Human Character (`character.glb`)** | **Verified (Stylized Human GLB)** | Polyfork *Suburban Resident* (`CC BY 4.0`, casual blue shirt, trousers, shoes, facial features) with `Idle`, `Walk`, `Run`, `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Driving_Loop` clips |
| **Urban Sedan (`sedan.glb`) & Motorcycle (`motorcycle.glb`)** | **Verified (Stylized GLBs)** | Polyfork *Boxy Sedan 70s* (`4` spinning wheels, `2` front steering pivots) and *Touring Motorcycle* (`2` spinning wheels, `1` steering fork + lean), both `CC BY 4.0` with zero fallback |
| **Electric Auto-Rickshaw (`auto-rickshaw`)** | **Missing external asset (Procedural Fallback)** | No authentic CC0/CC-BY Bangladeshi EasyBike/Borak GLB found; procedural `AutoRickshaw.js` retained alongside Blender starter `auto_rickshaw_starter.blend` |

## 2. Measured Visual Viewpoints & Performance

- **Automated Verification (`npm test` / `asset:validate` / `map:validate` / `build`):** `49/49` tests pass; `4` GLB assets validated (`npm run asset:validate`); `836` buildings & `50` roads validated; production Vite bundle clean.
- **Headless Chrome WebGL Measurements (CPU SwiftShader `1280×720`):**
  - **Draw Calls / Triangles:** `88` draw calls / `65,152` triangles at spawn (`104` draw calls / `68,700–68,900` triangles while driving `Urban Sedan` / `Commuter Motorcycle`).
  - **Software Frame Rate Note:** CPU SwiftShader runs at `~2–4 FPS` (`~260–550 ms/frame`); desktop hardware GPU WebGL should be used for sustained `60+ FPS` profiling.

## 3. Acceptance Gate to Graduate Remaining Components to "Verified"
1. Supply or model `public/assets/vehicles/auto-rickshaw/auto-rickshaw.glb` from `auto_rickshaw_starter.blend` verified against authentic Rajshahi EasyBike photos.
2. Supply street-level reference photos under `docs/references/` for Zero Point corner buildings, Natore Rd shops, and Govt. Promothnath Girls' High School (`way-1058430446`).
3. Replace remaining procedural `L1`/`L2` buildings in the `100 × 100 m` Zero Point core with photo-verified shop signage and corner landmark GLBs.
