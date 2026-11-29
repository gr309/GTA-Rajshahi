# Project Padma — Visual Performance & Benchmarks (V0.4)

## 1. Optimization Techniques
- **Geometry Merging:** All `836` building walls merge into `<= 10` material buckets (`GeoWalls_*`), roofs merge into `1` mesh, L2 rooftop parapets merge into `1` mesh, Bengali shop signboards merge into `1` UV-atlas mesh, roads/intersections/footpaths/curbs merge into `4` meshes, and overhead wires merge into `1` mesh.
- **Instancing (`InstancedMesh`):** Rooftop water tanks, tank stands, *chilekotha* stair rooms, balconies, AC units, rolling shutters, awnings, zebra crosswalks, road dashes, trees, streetlights, utility poles, benches, trash bins, planters, and tea stalls all render via instancing.
- **Texture Atlases:** All 16 fictional Bengali/English shop signboards share one `1024 × 512` `CanvasTexture` atlas (`ShopfrontAtlas`).
- **Offline Minimap (`Minimap`):** Static roads, parks, water bodies, and all 836 building footprints are rasterized **once** on map load to a `640 × 640` offscreen canvas; per-frame updates blit only the centered viewport slice.
- **SkyDome Tracking:** Centered on `camera.position` each frame (`radius = 520 m`, `camera.far = 920 m`), preventing far-plane sky clipping without increasing world geometry.

## 2. Before vs. After Measurements (Shaheb Bazar `500 × 500 m`)
Measured in headless Google Chrome (SwiftShader CPU software rasterizer, `1280×800`, Quality: `High`):

| Viewpoint | V0.3 Draw Calls | V0.3 Triangles | V0.4 Draw Calls | V0.4 Triangles |
|---|---:|---:|---:|---:|
| Zero Point `(0, 0)` | 33 | 51,725 | 52 | 104,239 |
| Commercial Road `(54, 10)` | 34 | 51,729 | 57 | 104,341 |
| Narrow Street `(-3.5, -48)` | 32 | 51,705 | 55 | 104,317 |
| Bhubonmohon Park `(-83.4, -92)` | 30 | 51,681 | 51 | 104,249 |
| Sonadighi Bank | 34 | 51,729 | 48 | 89,887 |
| Elevated Overview | 34 | 51,729 | 57 | 104,341 |

- **Map Load & Generation Time:** `134 ms` (V0.3) → `320 ms` (V0.4, including L2 details & height smoothing across 836 buildings).
- **Console / Runtime Errors:** `0` across all 6 locations.
- **Note on FPS:** Headless SwiftShader software rasterizer ran at `2–4 FPS` (`280–482 ms/frame`); hardware-accelerated desktop GPU FPS must be verified directly via `npm run dev`.

## 3. Known Visual Limitations
- L2 shopfronts, balconies, and AC units align to each building's longest outer polygon edge rather than analyzing every street-facing edge separately.
- Building heights (`0/836` measured in OSM) remain deterministic estimates until real survey/levels data or custom L3 `.glb` landmarks are supplied.
- Large irregular commercial markets (such as RDA Market) use flat L2 roof slabs with central tanks rather than custom multi-bay roof structures.
