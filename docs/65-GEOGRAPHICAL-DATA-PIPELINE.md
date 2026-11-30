# 65 — Geographical Data Pipeline (V0.13)

## Offline Scripts (`scripts/world/`, `package.json`)
- `npm run world:fetch` (`scripts/world/fetch-osm-data.mjs`): Queries Overpass API for highways, buildings, parks, water bodies/riverbanks, landuse, railways, trees, amenities, and named places, recording `padmaMeta` (source, endpoint, license, acquisition timestamp, origin, dimensions, bbox).
- `npm run world:chunks` (`scripts/world/generate-world-chunks.mjs`): Deterministic offline generator invoking `processOsmData()`, assigning buildings by centroid, clipping roads via Liang-Barsky (`clipPolylineToRect`), and emitting:
  - `public/worlds/rajshahi/manifest.json`
  - `public/worlds/rajshahi/landmarks.json`
  - `public/worlds/rajshahi/navigation/road-index.json`
  - `public/worlds/rajshahi/chunks/chunk_<cx>_<cz>.json`
- `npm run world:validate` (`scripts/world/validate-world-chunks.mjs`): Validates chunk existence, duplicate buildings, invalid geometries, connected navigation components, and dataset sizes (`4,771 KB` total, `70 KB` avg chunk, `149 KB` max chunk).
