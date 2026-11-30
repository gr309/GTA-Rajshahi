# 64 — Rajshahi World Expansion (V0.13)

## Overview
V0.13 expands Project Padma from a single static `500 × 500 m` Shaheb Bazar map (`0.25 km²`) to a dynamically streamed **`2000 × 2000 m` (`4.00 km²`)** Rajshahi city world (`rajshahi-expanded`), while preserving `shaheb-bazar` and `padma-para` for legacy compatibility.

## Verified Geographical Coverage
- **Origin:** Shaheb Bazar Zero Point (`24.365344, 88.599947`, OSM `node 773392322`).
- **Playable Bounds:** `[-1000, +1000]` m East–West, `[-1000, +1000]` m North–South (`4.00 km²`).
- **Dataset Counts (`npm run world:validate`):**
  - `64` chunks (`250 × 250 m` each, 8×8 grid)
  - `8,360` unique buildings (`0` duplicates, `0` invalid geometries)
  - `397` roads, `551` intersections, `2,262` vehicle nav nodes / `4,627` edges (`0` disconnected components)
  - `55` verified OSM landmarks (including Zero Point, Alupotti More, Padma Garden, Bhubonmohon Park, Sonadighi, Shaheb Bazar Central Mosque, Rajshahi College Campus/Field, New Market Rd).
- **3×3 km Target Limitation:** A single Overpass query for `3000 × 3000 m` returned `HTTP 504 Gateway Timeout` due to dense urban feature count. `2000 × 2000 m` (`4.00 km²`) is the verified playable area.
