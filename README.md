# Project Padma

A browser-based 3D open-world game prototype inspired by **Rajshahi, Bangladesh** (working title: **Project Padma**).

Built with **Vite**, **JavaScript (ES Modules)**, **Three.js**, and **WebGL**.

## V0.6 Features — Real Asset Integration & Landmark Reconstruction
- **Casual Rigged Human Character (`character.glb`):** Integrated Polyfork *Suburban Resident* (`CC BY 4.0`, blue casual shirt, trousers, shoes, facial features & hair) scaled to `1.80 m` with full 7-state skeletal animation (`Idle`, `Walk`, `Run`, `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Driving_Loop`).
- **Textured / Modeled GLB Vehicles (`sedan.glb`, `motorcycle.glb`):** Upgraded **Urban Sedan** (*Boxy Sedan 70s*, `CC BY 4.0`) and **Commuter Motorcycle** (*Touring Motorcycle*, `CC BY 4.0`) with runtime wheel spin (`wheel-*`) and front steering (`steer-*`) pivots in `VehicleAssetLoader`. Bangladeshi **Electric Auto-Rickshaw** retains procedural geometry honestly alongside `auto_rickshaw_starter.blend` pending an authentic EasyBike/Borak GLB model.
- **Blender-to-Three.js Asset Pipeline:** Added `scripts/assets/blender_prepare.py`, `scripts/assets/validate-glb.mjs` (`npm run asset:validate`), and Blender starter template generation.
- **Photo-Referenced Landmark Reconstruction (`Shaheb Bazar Boro Jame Mosque`):** Replaced the generic mosque box at `way-440309809` with `public/assets/landmarks/boro-masjid.glb` (`5` PBR materials, `6` embedded PNG albedo+normal maps) reconstructed from Wikimedia Commons CC BY-SA 4.0 photographs (`docs/references/shaheb-bazar-boro-masjid/`).

## V0.5 Features
- **Drivable Vehicle System (Shaheb Bazar & Padma Para):**
  - **Three Vehicle Categories:** Iconic Rajshahi **Electric Auto-Rickshaw** (`35 km/h`, 3 wheels, canopy roof), **Urban Sedan** (`100 km/h`, 4 wheels, modeled GLB), and **Commuter Motorcycle** (`80 km/h`, 2 wheels, modeled GLB with cornering lean), driven by `vehicle.config.json` and `VehicleAssetLoader`.
  - **Arcade Physics & Oriented Collision:** Adaptive substepped bicycle-model physics (`VehiclePhysics`), multi-circle spine collisions against OSM buildings/props/vehicles/bounds, and parked-vehicle OBB collision for the on-foot player.
  - **Seamless Boarding, Camera & HUD:** Explicit `PlayerStateManager` (`ON_FOOT`, `ENTERING_VEHICLE`, `DRIVING`, `EXITING_VEHICLE`), embedded `Driving_Loop` seated humanoid animation, speed-gated safe exit validation (`<= 12 km/h`), 3-mode `VehicleCamera` (`Chase`, `Near`, `Driver`), speedometer/gear HUD, minimap vehicle tracking, road recovery (`R`), and procedural Web Audio motor & horn synthesis.

## V0.4 Features
- **Rajshahi Architectural & Streetscape Realism (Shaheb Bazar `500 × 500 m`):**
  - **L1 / L2 / L3 Building Tiers:** Lightweight merged L1 background buildings, detailed L2 roadside buildings (rooftop parapets, water tanks, *chilekotha* stair rooms, edge-aligned balconies, AC units, rolling shutters, awnings, and Bengali Unicode shop signboards via a shared 4×4 `ShopfrontAtlas`), and config-driven L3 GLB landmark overrides (`visual-overrides.json` with procedural fallback).
  - **Smoothed Height Estimation:** `BuildingHeightEstimator` combines road proximity, footprint area, type context, and `28 m` neighborhood smoothing (explicitly flagged `heightMeasured: false` where OSM lacks height/levels).
  - **Enhanced Streets, Bhubonmohon Park & Sonadighi:** Parallel dashed lane markings, intersection zebra crosswalks, curbs, utility poles with overhead wires, streetlights, roadside tea stalls, trash bins, road signs, park walkways/benches/planters, and stone embankments around *Sonadighi* pond.
- **Offline Geographic Minimap:** Real-time top-right radar rendered from local map JSON showing roads, building footprints, parks, water, player position/heading, North indicator, and `+`/`-` zoom controls.
- **Multi-Map Support:** Switch between **Shaheb Bazar (Real OSM • 500×500 m)** and **Padma Para (Fictional Dev Map • 200×200 m)** via the Start Screen / Pause Menu or `?map=padma-para`.
- **Rigged & Animated Human Character (V0.2):** CC0 1.0 rigged humanoid (`character.glb`) with a 6-state `THREE.AnimationMixer` controller (`IDLE`, `WALK`, `RUN`, `JUMP`, `FALL`, `LAND`) and procedural fallback.

## Prerequisites
- **Node.js** v18+ (tested on Node v20.20.2)
- **npm** v9+
- A modern desktop browser with WebGL support (Chrome, Edge, Firefox, Safari)

## Setup & Running Locally

```bash
# Install dependencies
npm install

# Start development server (with Dev HUD enabled by default)
npm run dev

# Run all unit & regression tests
npm test

# Build for production
npm run build

# Validate GLB assets (size, vertices, textures, animation clips)
npm run asset:validate

# Preview production build
npm run preview
```

## Offline Geographic Map Pipeline Commands
No live Overpass requests are made during gameplay:

```bash
npm run map:download -- --lat 24.365344 --lon 88.599947 --width 500 --depth 500 --out public/maps/rajshahi/shaheb-bazar/raw-osm.json
npm run map:process -- --in public/maps/rajshahi/shaheb-bazar/raw-osm.json --out-dir public/maps/rajshahi/shaheb-bazar --id shaheb-bazar --name "Shaheb Bazar (Zero Point)"
npm run map:validate -- public/maps/rajshahi/shaheb-bazar
```

See [docs/10-GEOGRAPHIC-DATA-PIPELINE.md](docs/10-GEOGRAPHIC-DATA-PIPELINE.md), [docs/13-PROCEDURAL-ARCHITECTURE.md](docs/13-PROCEDURAL-ARCHITECTURE.md), [docs/14-ENVIRONMENT-ASSET-SYSTEM.md](docs/14-ENVIRONMENT-ASSET-SYSTEM.md), [docs/15-LANDMARK-OVERRIDES.md](docs/15-LANDMARK-OVERRIDES.md), [docs/16-VISUAL-PERFORMANCE.md](docs/16-VISUAL-PERFORMANCE.md), and [docs/17-VEHICLE-ARCHITECTURE.md](docs/17-VEHICLE-ARCHITECTURE.md) through [docs/20-VEHICLE-GAMEPLAY.md](docs/20-VEHICLE-GAMEPLAY.md).

## Controls

| Key / Input | Action |
|---|---|
| `W` `A` `S` `D` | Move on foot / Drive & Steer vehicle |
| `Shift` | Run / Sprint on foot |
| `Space` | Jump on foot / Handbrake in vehicle |
| `F` | Enter nearby vehicle / Exit vehicle (`<= 12 km/h`) |
| `C` | Cycle vehicle camera (`Chase` / `Near` / `Driver`) |
| `H` | Sound vehicle horn |
| `Mouse` | Rotate camera (click viewport for Pointer Lock) |
| `Scroll Wheel` | Adjust on-foot camera follow distance |
| `R` | Reset position (on foot) / Recover vehicle to nearest road (driving) |
| `Escape` | Release mouse & Pause / Resume |

## Known Limitations
- OpenStreetMap data for Shaheb Bazar lacks `height`/`building:levels` tags on all 836 buildings and `width` tags on roads; heights and unmeasured road widths use deterministic estimates documented in `metadata.json` and [docs/12-RAJSHAHI-MAP-COVERAGE.md](docs/12-RAJSHAHI-MAP-COVERAGE.md).
- Custom L3 landmarks currently cover **Shaheb Bazar Boro Jame Mosque** (`way-440309809`, `/assets/landmarks/boro-masjid.glb`); other landmarks and Zero Point corner blocks retain procedural facades until reference photography is captured (`docs/24-REQUIRED-3D-ASSETS.md`).
- The **Electric Auto-Rickshaw** retains its procedural model pending an authentic Bangladeshi EasyBike/Borak GLB modeled from `public/assets/vehicles/auto-rickshaw/auto_rickshaw_starter.blend`.
- Headless browser verification runs on CPU SwiftShader (`2–4 FPS`); interactive pointer lock and hardware GPU frame rates should be verified manually in a desktop browser via `npm run dev`.

## License & Attribution
- Map data in `public/maps/rajshahi/shaheb-bazar/` is derived from **OpenStreetMap** under the **Open Database License (ODbL 1.0)** — `© OpenStreetMap contributors`.
- Human character (`character.glb`: *Suburban Resident*), Sedan (`sedan.glb`: *Boxy Sedan 70s*), and Motorcycle (`motorcycle.glb`: *Touring Motorcycle*) are by **Polyfork** under **CC BY 4.0** (see per-asset `LICENSE.md` files and [public/assets/ASSET_MANIFEST.json](public/assets/ASSET_MANIFEST.json)).
- Reference photography for Shaheb Bazar Boro Jame Mosque (`docs/references/shaheb-bazar-boro-masjid/`) is licensed under **CC BY-SA 4.0** / **CC BY 4.0** via Wikimedia Commons (see [ATTRIBUTION.md](docs/references/shaheb-bazar-boro-masjid/ATTRIBUTION.md)).
- Engine, procedural geometry, textures, and custom `boro-masjid.glb` reconstruction are original to Project Padma.
