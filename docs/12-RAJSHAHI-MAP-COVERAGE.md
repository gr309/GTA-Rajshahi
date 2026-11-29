# Project Padma — Rajshahi Map Coverage & Benchmarks (`shaheb-bazar`)

## 1. Geographical Scope
- **Target Landmark:** Shaheb Bazar Zero Point, Rajshahi, Bangladesh (OSM `node/773392322`)
- **Verified Origin:** `24.3653440° N, 88.5999470° E`
- **Playable Extent:** `500 m × 500 m` (`X ∈ [-250, +250]`, `Z ∈ [-250, +250]`, clamped at `±248.5 m`)
- **Bounding Box (WGS84):**
  - South: `24.363087° N` | North: `24.367601° N`
  - West: `88.597482° E` | East: `88.602412° E`

## 2. Extracted OSM Coverage (`raw-osm.json` -> `world.json`)
- **Raw OSM Elements:** `4,822` (`3,933` nodes, `889` ways, `0` relations)
- **Processed Roads:** `50` ways (`trunk` = Natore Road, `secondary` = New Market Rd / Ganok Para Road / RDA market road, `tertiary`, `residential`, `living_street`, `unclassified`, `service`)
- **Detected Intersections:** `55`
- **Processed Buildings:** `836` real footprints (including `Shaheb Bazar Boro Masjid` and `Govt. Promothnath Girls' High School, Rajshahi`)
- **Parks:** `1` (*Bhubonmohon Park*)
- **Water Bodies:** `2` (*Sonadighi / সোনাদিঘী* pond and adjacent pond)
- **Landmarks:** `26` public amenity/historic nodes (`Zero Point`, etc.)
- **File Sizes:** `raw-osm.json` (`633 KB`), `features.geojson` (`285 KB`), `world.json` (`369 KB`), `metadata.json` (`928 B`)

## 3. Known Data Gaps & Estimates
OpenStreetMap coverage in Shaheb Bazar has dense road and building footprints, but lacks vertical and micro-scale street tags:
- **Building Heights:** `0 / 836` buildings have OSM `height` or `building:levels` tags. All `836` heights are deterministic estimates (`heightMeasured: false, heightSource: 'estimated'`) and should **not** be treated as surveyed architectural heights.
- **Road Widths:** `0 / 50` roads carry an explicit OSM `width` tag; `6 / 50` carry `lanes`. Remaining widths use road-classification defaults (`widthMeasured: false`).
- **Footways & Trees:** `0 / 50` highways are tagged `footway`, and `0` trees exist inside the clipped inner `500 m` bounds (`1` near boundary). Sidewalk strips along major avenues, roadside trees, and streetlights are procedurally generated where clear of buildings and roads.

## 4. Measured Runtime Performance
- **Shaheb Bazar (`836` buildings, `50` roads, rigged GLB character):**
  - Map load + Three.js build time: **`168–199 ms`**
  - Draw calls: **`33` draw calls** total (`51.7k` triangles) thanks to geometry merging & instancing
  - Headless Chrome SwiftShader (CPU software rasterizer): `1–4 FPS` (`~283–400 ms/frame`), `0` console/runtime errors
- **Padma Para Dev Map (`14` buildings, `4` roads, rigged GLB character):**
  - Map load + build time: **`86 ms`**
  - Draw calls: **`189` draw calls** (`35.5k` triangles)
- Hardware-accelerated GPU FPS must be verified in a desktop browser (`npm run dev`).
