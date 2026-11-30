# 70 — World Resource Management (V0.13)

## ChunkResourceManager (`src/world/ChunkResourceManager.js`)
- **Chunk-Owned Disposal:** When a chunk unloads, `disposeChunk()` disposes all chunk-owned `BufferGeometry` and non-shared `Material` instances and calls `PhysicsWorld.removeCollidersByOwner(chunk.id)` to remove only that chunk's static boxes, polygon colliders, and spatial grid entries.
- **Shared Asset Reference Counting:** Shared materials (`chunk-ground-mat`, marked `userData.sharedResource = true`) are ref-counted via `acquireShared` / `releaseShared` so unloading one chunk never corrupts assets used by active chunks.
- **Developer Telemetry (`HUD.js`):** Displays `Chunk` (`chunk_x_z`) and `Stream` (`active/prefetched (buildMs)`), alongside `WorldStreamingManager.setDebugBoundsVisible(true)` chunk boundary lines.
