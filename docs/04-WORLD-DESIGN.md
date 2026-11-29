# Project Padma — World Design ("Padma Para")

## 1. Dimensions & Spatial Layout
- **World Size:** `200 m × 200 m` (`X: -100..+100`, `Z: -100..+100`).
- **Playable Boundary:** Hard physics clamp at `±98.5 m`, framed visually by low perimeter boundary walls, roadside greenery, and corner bollards at `±100 m`.

## 2. Road & Footpath Hierarchy
Roads are defined declaratively in `public/maps/neighborhood-v1.json`:

1. **Padma Road (Main East-West Avenue):**
   - Centerline: `Z = 0`, span `X: -98..+98`
   - Roadway width: `10 m` (`Z: -5..+5`)
   - Footpaths: `2.5 m` wide on both sides (`Y = 0.14 m` raised concrete curb)
   - Markings: Dashed white centerline, edge lines, zebra crosswalks at intersections.
2. **Station Road (Main North-South Avenue):**
   - Centerline: `X = 0`, span `Z: -98..+98`
   - Roadway width: `10 m` (`X: -5..+5`)
   - Footpaths: `2.5 m` wide on both sides (`Y = 0.14 m`)
3. **Bazar Lane (West Secondary Street):**
   - Centerline: `X = -52`, span `Z: -92..+92`
   - Roadway width: `7 m` (`X: -55.5..-48.5`), `2 m` footpaths
4. **College Street (South Secondary Street):**
   - Centerline: `Z = 52`, span `X: -92..+92`
   - Roadway width: `7 m` (`Z: 48.5..55.5`), `2 m` footpaths

### Intersections
Four major junctions are generated cleanly where roads cross:
- `(0, 0)` — Padma Chowk (Central intersection)
- `(-52, 0)` — Bazar More
- `(0, 52)` — College More
- `(-52, 52)` — South-West Junction

## 3. Building Catalog (14 Buildings)
Buildings sit on city blocks behind footpath setbacks (`≥ 1.5 m` setback from footpath edge). Each building registers an exact AABB collider in `PhysicsWorld`.

| ID | Name / Theme | Quadrant | Floors | Ground Shop |
|---|---|---|---|---|
| B01 | Padma Tea Corner & Flats | NW (`-20, -20`) | 3 | "পদ্মা টি স্টল / Padma Tea" |
| B02 | Rajshahi Book House | NW (`-36, -21`) | 2 | "রাজশাহী বুক হাউস" |
| B03 | Barendra Pharmacy | NE (`20, -19`) | 3 | "বরেন্দ্র ফার্মেসি / Pharmacy" |
| B04 | Silk City Apartments | NE (`65, -24`) | 5 | Residential lobby |
| B05 | Mango Grove Superstore | SE (`21, 20`) | 2 | "আম বাগান স্টোর / Mango Store" |
| B06 | Padma Electronics | SE (`39, 21`) | 3 | "পদ্মা ইলেকট্রনিক্স" |
| B07 | Mohanagar Bakery | SW (`-21, 20`) | 2 | "মহানগর বেকারি / Bakery" |
| B08 | Varendra Tailors & Cloth | SW (`-36, 22`) | 3 | "বরেন্দ্র বস্ত্রালয় / Tailors" |
| B09 | Green View Residence | Far NW (`-74, -22`) | 4 | Residential |
| B10 | Bazar Hardware & Paint | Far NW (`-74, -56`) | 2 | "বাজার হার্ডওয়্যার" |
| B11 | Padma Coaching Center | Far NE (`68, -64`) | 4 | "পদ্মা একাডেমি / Academy" |
| B12 | College Gate Cafe | South (`22, 74`) | 2 | "কলেজ গেট ক্যাফে" |
| B13 | Brick Heritage House | SW-South (`-24, 74`) | 3 | Residential |
| B14 | Corner General Store | Far SW (`-74, 74`) | 2 | "জনতা স্টোর / General Store" |

## 4. Neighborhood Pocket Park & Environmental Objects
- **Padma Udyan (Pocket Park)** at `X ∈ [14, 46], Z ∈ [-54, -28]`: tiled concrete cross-paths, central planter monument, wooden/concrete benches, shade trees, and perimeter low hedges.
- **Streetlights & Utility Poles:** Spaced every ~24 m along Padma Road, Station Road, Bazar Lane, and College Street.
- **Road Signs & Props:** Directional neighborhood signs ("Padma Chowk", "Bazar Lane"), speed signs, roadside benches, tea-stall tables/stools, and bollard posts.

## 5. Future OpenStreetMap (OSM) Compatibility
The JSON schema in `public/maps/neighborhood-v1.json` separates `bounds`, `roads` (centerline polylines + width + sidewalkWidth), `buildings` (footprint position, width, depth, floors, style, shop metadata), `parks`, `vegetation`, and `props`. A future OSM Overpass importer only needs to emit this standardized intermediate schema.
