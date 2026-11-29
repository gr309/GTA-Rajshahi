# Project Padma — Procedural Architecture (V0.4)

## 1. Visual Design Principles
V0.4 transforms Shaheb Bazar's raw extruded OpenStreetMap footprints into a stylized, recognizable Rajshahi urban streetscape while preserving real geographic coordinates, road centerlines, and polygon boundaries:
- **Flat-Roof Bangladeshi Urban Typology:** Painted plaster and exposed terracotta brick facades, concrete window sills and *chajja* sunshades, rooftop parapet walls, blue/black rooftop water tanks on stands, *chilekotha* staircase headhouses, balconies, and AC condenser units.
- **Commercial Ground Floors:** Corrugated rolling steel shutters, colorful sloped awnings, and crisp Bengali Unicode + English signboards on roadside commercial buildings.
- **Strict Geometry Alignment:** All facade details align dynamically to each irregular polygon's longest straight outward-facing edge (`GeoBuildingGenerator.findPrimaryFacadeEdge`), preventing rectangular overhangs across skewed corners.

## 2. Building Detail Classification (`L1` / `L2` / `L3`)

| Tier | Scope | Applied Features | Source |
|---|---|---|---|
| **L1 (Background)** | Distant or inner-block buildings | Merged wall extrusion, tiled plaster/brick + window texture, flat roof cap | Procedural |
| **L2 (Detailed Roadside)** | Buildings within `22 m` of major roads or `120 m` of Zero Point (`~250+` buildings) | L1 + rooftop parapet rim, water tanks, *chilekotha*, edge-aligned balconies, AC units, commercial shutters, awnings, Bengali signboards | Procedural (seeded by `osmId`) |
| **L3 (Landmark Override)** | Designated civic buildings (`visual-overrides.json`) | Custom `.glb` model if configured & present; otherwise enhanced L2 civic fallback | `visual-overrides.json` / Procedural fallback |

## 3. Height Estimation (`BuildingHeightEstimator`)
Because `0 / 836` Shaheb Bazar buildings in OpenStreetMap include `height` or `building:levels`, [BuildingHeightEstimator.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/world/geo/BuildingHeightEstimator.js) computes deterministic estimates (`heightMeasured: false, heightSource: 'estimated'`):
1. Manual verified overrides in `visual-overrides.json` (`heightOverrides`) take priority if specified.
2. Otherwise estimates base floors from footprint area, building/amenity tag, and proximity to major roads (`trunk`/`secondary`/`tertiary`).
3. Applies a `28 m` spatial neighborhood smoothing pass so adjacent buildings avoid unrealistic height jumps.
4. All estimated heights remain explicitly labeled as non-surveyed estimates (`heightMeasured: false`).

## 4. Bengali Signboard & Texture Atlas (`ShopfrontAtlas`)
[ShopfrontAtlas.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/world/geo/ShopfrontAtlas.js) renders a shared `1024 × 512` 4×4 texture atlas containing 16 fictional Rajshahi shops (grocery, pharmacy, restaurant, tea stall, clothing, electronics, bakery, stationery) using `Noto Sans Bengali` Unicode text and English subtext. Merged signboard quads map directly into atlas UV sub-rects for **1 draw call across all shops**.
