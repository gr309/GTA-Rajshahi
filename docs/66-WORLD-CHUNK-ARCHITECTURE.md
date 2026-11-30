# 66 — World Chunk Architecture (V0.13)

## Coordinate System & Chunk Grid (`src/world/WorldCoordinateSystem.js`)
- Preserves Project Padma's local tangent-plane projection (`GeoCoordinates`): `+X = East`, `-Z = North`, `1 unit = 1 meter`.
- **Chunk Size:** `250 × 250 m` (`DEFAULT_CHUNK_SIZE = 250`).
- **Chunk IDs:** `chunk_${cx}_${cz}` where `cx = Math.floor(x / 250)` and `cz = Math.floor(z / 250)` (e.g., `chunk_-4_-4` .. `chunk_3_3` for `2000 × 2000 m`).

## Cross-Boundary Feature Rules
- **Buildings:** Owned deterministically by centroid chunk so each building renders and registers colliders exactly once.
- **Roads:** Clipped to each chunk's `[minX, maxX] × [minZ, maxZ]` bounds via Liang-Barsky segment clipping, preventing overlapping road meshes and gaps.
- **Parks & Water:** Assigned to intersecting chunks; ground tiles cover `[minX..maxX] × [minZ..maxZ]` seamlessly at `y = -0.02`.
