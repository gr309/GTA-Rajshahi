# 71 — Expanded World Testing (V0.13)

## Automated Tests (`tests/streaming_v013.test.js`)
Run with `npm test` (`102/102` passing):
- `GeoCoordinates` & `WorldCoordinateSystem` projection/inversion and chunk coordinates.
- `clipPolylineToRect` cross-boundary road clipping.
- Deterministic `generateWorldChunks` & zero duplicate building ownership.
- `PhysicsWorld.removeCollidersByOwner` selective chunk collider removal.
- `ChunkResourceManager` shared ref-counting & geometry disposal.
- `ChunkLoader` request deduplication & simulated failure recovery.
- `SimulationLODManager`, `PointOfInterestRegistry`, cross-chunk `HierarchicalPathfinder`, and `validateWorldDirectory`.

## Live Browser Verification (`verify_v013_live.py`)
Verified in headless Chrome (`SwiftShader` WebGL) on `rajshahi-expanded` (`2000 × 2000 m`, `64` chunks):
- **Scenario A:** Loaded `rajshahi-expanded` in `4,707 ms` (`17` active chunks, `55` verified landmarks, `544` draw calls, `204,126` triangles).
- **Scenario C:** Opened `[M]` World Map and computed a `66`-waypoint cross-chunk route to `(620, -420)`.
- **Scenario B/G:** Drove Auto-Rickshaw with `KeyW`, moved to outer chunk `chunk_2_-2`, verified bounded active chunks (`16`) and resource disposal (`334` geometries / `320` materials disposed).
- **Scenario F:** Saved at `chunk_2_-2`, reloaded browser (`Page.reload()`), clicked `Continue`, verified synchronous chunk restoration (`chunkReady: true`, `14` active chunks, `235 MB` heap).
- **Scenario H:** Simulated `chunk_-3_-3` fetch failure (`ERROR`) and verified `retryChunk()` recovery (`ACTIVE`), `0` console/page errors.
