# Project Padma — Geographic Data Pipeline (V0.3)

## 1. Pipeline Architecture
```text
OpenStreetMap (Overpass API)
    ↓  [scripts/maps/download-osm.mjs]
Raw OSM JSON (public/maps/rajshahi/<area>/raw-osm.json)
    ↓  [scripts/maps/process-osm.mjs]
Feature Extraction (ways, multipolygons, nodes)
    ↓
RFC 7946 GeoJSON (features.geojson) + Coordinate Conversion (GeoCoordinates)
    ↓
Optimized Game Map JSON (world.json) + Provenance Metadata (metadata.json)
    ↓  [scripts/maps/validate-map.mjs]
Runtime Three.js World Generation (src/world/geo/*)
```

Runtime gameplay loads **only** local `world.json` files from `public/maps/` and **never** contacts external Overpass/OSM servers during gameplay.

## 2. Coordinate Conversion (`GeoCoordinates`)
Implemented in [src/world/geo/GeoCoordinates.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/world/geo/GeoCoordinates.js) and shared with [scripts/maps/coordinates.mjs](file:///home/gr/Project/Game/GTA%20Rajshahi/scripts/maps/coordinates.mjs):
- **Origin:** Shaheb Bazar Zero Point (`node/773392322`) at **`24.3653440° N, 88.5999470° E`**.
- **Axes (1 unit = 1 meter, Y-up right-handed):**
  - `+X`: East (`(lon - originLon) * metersPerDegLon`)
  - `-Z`: North / `+Z`: South (`-(lat - originLat) * metersPerDegLat`)
  - `+Y`: Up (elevation)
- **WGS84 Local Tangent-Plane Factors at `24.365344° N`:**
  - `metersPerDegLat`: `~110,762.8 m/deg` (WGS84 meridional formula)
  - `metersPerDegLon`: `~101,404.6 m/deg` (`(π/180) * 6378137 * cos(lat)`)
- **Reverse Conversion:** `gameToGeo(x, z)` maps `(x, z)` meters back to `(lat, lon)` with sub-millimeter roundtrip precision over `500 × 500 m`.

## 3. Offline CLI Commands
```bash
# Download raw OSM data (cached by default; pass --force to refresh)
npm run map:download -- --lat 24.365344 --lon 88.599947 --width 500 --depth 500 --out public/maps/rajshahi/shaheb-bazar/raw-osm.json

# Extract features, convert coordinates, and emit world.json + features.geojson + metadata.json
npm run map:process -- --in public/maps/rajshahi/shaheb-bazar/raw-osm.json --out-dir public/maps/rajshahi/shaheb-bazar --id shaheb-bazar --name "Shaheb Bazar (Zero Point)"

# Validate world.json, spawn clearance, and metadata stats
npm run map:validate -- public/maps/rajshahi/shaheb-bazar
```

## 4. Generating Additional Rajshahi Neighborhoods
1. Pick a target coordinate (e.g., Rajshahi University Gate, Padma Garden, Railway Station) and choose dimensions (`500 × 500 m`).
2. Run `map:download` -> `map:process` -> `map:validate` pointing to `public/maps/rajshahi/<slug>/`.
3. Register the new map entry under `GAME_CONFIG.maps` in [src/config/game.config.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/config/game.config.js).
4. It immediately becomes selectable in the Start Screen and Pause Menu map selector.

## 5. Licensing & Attribution (ODbL 1.0)
- **Source:** OpenStreetMap via Overpass API (`https://overpass-api.de/api/interpreter`).
- **License:** **Open Database License (ODbL 1.0)** — `© OpenStreetMap contributors`.
- **Obligations:**
  - Visible attribution (`© OpenStreetMap contributors (ODbL)`) is rendered in-game on the HUD and Start/Pause menu whenever a geographic map is active.
  - Because `world.json` and `features.geojson` are distributed as part of the game's static map data under `public/maps/rajshahi/`, they represent a derived database under ODbL; source OSM identifiers (`osmId`), tags, download timestamps, and ODbL notices are preserved in `raw-osm.json`, `features.geojson`, and `metadata.json`.
