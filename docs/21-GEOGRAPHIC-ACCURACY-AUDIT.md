# 21 — Geographic Accuracy Audit (Shaheb Bazar, Rajshahi)

## 1. Origin, Bounding Box & Coordinate Projection

| Parameter | Audited Value | Verification |
|---|---|---|
| Target Landmark | Shaheb Bazar Zero Point (`node/773392322`) | **Verified** |
| Geographic Origin | `24.365344° N, 88.599947° E` | **Verified** against OSM node & published gazetteer (`24°21′55″N, 88°36′00″E`) |
| World Dimensions | `500 × 500 m` (`x, z ∈ [-250, +250]`) | **Verified** |
| Bounding Box (WGS84) | South `24.363087°`, West `88.597482°`, North `24.367601°`, East `88.602412°` | **Verified** (`GeoCoordinates.computeBoundingBox`) |
| Axes & Orientation | `+X = East`, `-Z = North`, `+Y = Up` (CCW outer rings in XZ) | **Verified** |
| Max Vertex Delta (`raw-osm.json` vs `world.json`) | Building centroids `0.000501 m`; Road vertices `0.000678 m`; `0` missing ways | **Verified** |
| Player Spawn | `{ x: 0, y: 0.04, z: 0, yaw: π }` (Zero Point junction) | **Verified** |

## 2. Top-Down Orthographic & Visual Audit Findings

Rendering a live WebGL `OrthographicCamera` top-down pass (`-250..+250 m` and `-60..+60 m`, North `-Z` up, East `+X` right) overlaid directly with raw Overpass WGS84 coordinates revealed **zero projection, mirroring, or scale error** in building footprints and road centerlines, while exposing **five specific geometric and environmental discrepancies** that degraded visual authenticity:

### Discrepancies Discovered
1. **Overlapping Dual-Carriageway `trunk` Roads (`Natore Road` `way/676732491` & `way/676732489`):**
   - Both one-way carriageways are separated by only `8.6 m` center-to-center (`(0, 0)` vs `(0.7, -8.6)`), yet both were assigned full two-way `12.5 m` width (`±6.25 m`), overlapping into a smeared `21 m` slab with misleading two-way dashes down each lane and no center divider.
2. **Unclipped Multi-Kilometer Road Polylines:**
   - `way/676732489` extended out to `+2651 m` East in world coordinates past the `500 × 500 m` playable terrain edge.
3. **Disconnected Concrete Footpath Planks Crossing Zero Point:**
   - `GeoRoadGenerator._collectRoadsideFootpaths()` checked only segment midpoints against adjacent roads and intersections, projecting disconnected concrete strips directly into the Zero Point junction and neighboring carriageways.
4. **Inward-Facing Shopfronts (`GeoBuildingGenerator.findPrimaryFacadeEdge`):**
   - Selecting the geometrically longest polygon edge placed commercial shutters, awnings, balconies, and Bengali signboards inside dark narrow 1–2 m back alleys rather than onto the street fronts.
5. **Uniform Green Lawn Terrain Across Urban Market Blocks:**
   - `Terrain.js` painted the entire `500 × 500 m` Shaheb Bazar ground plane in green grass (`#5c7a49`), making the historic commercial core resemble a suburban park rather than a paved urban market (only Bhubonmohon Park and residential courtyards should be grassy).

## 3. Corrections Applied
- **`scripts/maps/process-osm.mjs`:**
  - Normalized unmeasured `oneway=yes` carriageway widths (`trunk`: `7.2 m`, `primary`: `6.6 m`, `secondary`: `6.0 m`, `tertiary`: `5.4 m`) so divided carriageways display realistic median separation instead of overlapping.
  - Added Liang-Barsky bounds clipping (`halfW + 18 m`) so road ribbons terminate cleanly at the map apron.
- **`src/world/geo/GeoRoadGenerator.js`:**
  - Suppressed two-way centerline dashes on `oneway` streets and crosswalks inside parallel overlapping carriageways.
  - Added multi-point (`t = 0.15, 0.5, 0.85`) road/intersection collision checks to eliminate floating footpath planks at Zero Point.
- **`src/world/geo/GeoBuildingGenerator.js`:**
  - Updated `findPrimaryFacadeEdge(outer, roads)` to score road proximity and street-facing outward normals so commercial facades face streets.
  - Replaced linear coordinate plaster noise (`(i * 71) % 256`) with a non-periodic 2D hash PRNG to eliminate diagonal lattice artifacts across oblique walls, and projected facade UVs along each wall's horizontal tangent `(tx, tz)`.
- **`src/world/Terrain.js`:**
  - Added `urbanMode: true` for geographic maps using a weathered concrete/earth/brick-paver base while preserving green lawns specifically inside *Bhubonmohon Park*.

## 4. Remaining Geographic Uncertainties (OSM Data Limitations)
- `buildingsWithMeasuredHeight`: **`0 / 836`** (`height` and `building:levels` tags absent in OSM).
- `roadsWithMeasuredWidth`: **`0 / 50`** (`width` tags absent; `6` roads carry `lanes` tags).
- `osmTrees`: **`0`** inside OSM for this extract (roadside trees remain procedural).
