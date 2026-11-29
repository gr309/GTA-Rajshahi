# Project Padma

A browser-based 3D open-world game prototype inspired by **Rajshahi, Bangladesh** (working title: **Project Padma**).

Built with **Vite**, **JavaScript (ES Modules)**, **Three.js**, and **WebGL**.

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

See [docs/10-GEOGRAPHIC-DATA-PIPELINE.md](docs/10-GEOGRAPHIC-DATA-PIPELINE.md), [docs/13-PROCEDURAL-ARCHITECTURE.md](docs/13-PROCEDURAL-ARCHITECTURE.md), [docs/14-ENVIRONMENT-ASSET-SYSTEM.md](docs/14-ENVIRONMENT-ASSET-SYSTEM.md), [docs/15-LANDMARK-OVERRIDES.md](docs/15-LANDMARK-OVERRIDES.md), and [docs/16-VISUAL-PERFORMANCE.md](docs/16-VISUAL-PERFORMANCE.md).

## Controls

| Key / Input | Action |
|---|---|
| `W` `A` `S` `D` | Move relative to camera |
| `Shift` | Run / Sprint |
| `Space` | Jump |
| `Mouse` | Rotate camera (click viewport for Pointer Lock) |
| `Scroll Wheel` | Adjust camera follow distance |
| `R` | Reset character and camera to active map spawn |
| `Escape` | Release mouse & Pause / Resume |

## Known Limitations
- OpenStreetMap data for Shaheb Bazar lacks `height`/`building:levels` tags on all 836 buildings and `width` tags on roads; heights and unmeasured road widths use deterministic estimates documented in `metadata.json` and [docs/12-RAJSHAHI-MAP-COVERAGE.md](docs/12-RAJSHAHI-MAP-COVERAGE.md).
- Custom L3 landmarks use `visual-overrides.json` with procedural civic fallbacks until custom `.glb` landmark models are authored.
- Headless browser verification runs on CPU SwiftShader (`2–4 FPS`); interactive pointer lock and hardware GPU frame rates should be verified manually in a desktop browser via `npm run dev`.

## License & Attribution
- Map data in `public/maps/rajshahi/shaheb-bazar/` is derived from **OpenStreetMap** under the **Open Database License (ODbL 1.0)** — `© OpenStreetMap contributors`.
- Default rigged humanoid (`public/assets/characters/default/character.glb`) is from Quaternius's *Universal Animation Library* under **CC0 1.0 Universal** (see [public/assets/characters/default/LICENSE.md](public/assets/characters/default/LICENSE.md)).
- Engine, procedural geometry, and textures are original to Project Padma.
