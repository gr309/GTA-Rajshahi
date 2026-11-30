# 67 — Dynamic World Streaming (V0.13)

## WorldStreamingManager (`src/world/WorldStreamingManager.js`)
- **Lifecycle (`CHUNK_STATES`):** `UNLOADED`, `QUEUED`, `FETCHING`, `PROCESSING`, `READY`, `ACTIVE`, `UNLOADING`, `ERROR`.
- **Async Fetching (`ChunkLoader.js`):** Uses `fetch` + `AbortController` with request deduplication and bounded concurrency (`maxConcurrent = 3`).
- **Prioritization & Hysteresis:** Prioritizes current chunk + chunks ahead of vehicle velocity; unloads chunks beyond `(unloadRadius + 0.5) * 250 + 22 m` hysteresis (never unloading the player's current chunk).
- **Main-Thread Budget:** Builds at most `maxBuildsPerFrame` (`1` on Low/Medium, `2` on High) chunks per frame via `ChunkBuilder.js`.
- **Safety & Recovery:** `isPositionChunkReady(x, z)` clamps player/vehicle velocity if the current chunk is not yet `ACTIVE`; `retryChunk(id)` recovers from `ERROR` states.
- **Settings Integration (`src/config/streaming.config.js`):** Low (`activeRadius: 1`), Medium (`activeRadius: 1, prefetch: 2`), High (`activeRadius: 2`).
