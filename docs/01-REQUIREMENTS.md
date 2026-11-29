# Project Padma — V0.1 Requirements

## 1. Functional Requirements

### 1.1 Playable Environment
- **FR-01:** Playable world area of `200 m × 200 m` (`X ∈ [-100, 100]`, `Z ∈ [-100, 100]`).
- **FR-02:** Intersecting asphalt roads with lane markings, intersections, crosswalks, and raised footpaths.
- **FR-03:** 10–15 procedural buildings (target: 14) with varied dimensions, wall materials, doors, windows, flat roofs, and ground-floor shops.
- **FR-04:** Reusable vegetation (trees, shrubs) and street furniture (streetlights, utility poles, benches, shop signs, road signs).
- **FR-05:** Map data loaded externally from `public/maps/neighborhood-v1.json`.
- **FR-06:** Warm natural daylight, clean blue sky, atmospheric fog, and soft shadows.

### 1.2 Character Controller
- **FR-07:** Third-person character (`1.8 m` height) with procedural articulated placeholder rig replaceable by GLB models.
- **FR-08:** Keyboard movement (`W/A/S/D`) relative to camera yaw, with normalized diagonal velocity.
- **FR-09:** Walking (`2.5 m/s`) and running (`5.5 m/s` with `Shift`), plus jumping (`Space`) and gravity.
- **FR-10:** Smooth acceleration, deceleration, and character facing rotation.
- **FR-11:** Position reset via `R` key or Pause Menu button.

### 1.3 Camera & Physics
- **FR-12:** Smooth third-person camera following the character with mouse-controlled yaw and clamped pitch.
- **FR-13:** Pointer lock support on gameplay start/resume with graceful error and unlock handling.
- **FR-14:** Camera collision prevention against buildings and terrain.
- **FR-15:** Character collision against buildings and world boundaries (`±98.5 m` playable clamp).

### 1.4 Interface & Monitoring
- **FR-16:** Full-viewport WebGL canvas (`100vw × 100vh`) with responsive resize handling.
- **FR-17:** Start screen with title, loading state, controls guide, quality preset selector, and Play action.
- **FR-18:** Minimal HUD with subtle reticle, location/movement indicator, and development telemetry (FPS, frame time, player XYZ coordinates).
- **FR-19:** Pause menu (`Escape`) with Resume, Reset Player, Quality settings (`Low` / `Medium` / `High`), and Dev HUD toggle.

## 2. Non-Functional Requirements
- **NFR-01:** Built using Vite, JavaScript ES Modules (no TypeScript), Three.js, HTML5, CSS3.
- **NFR-02:** Frame-rate-independent delta-time simulation (`dt` clamped to prevent tunneling on tab switch).
- **NFR-03:** Shared geometries/materials, `InstancedMesh` where appropriate, bounded DPR, and zero per-frame garbage collection churn in hot loops.
- **NFR-04:** Clean modular architecture under `src/` with zero console errors during normal gameplay.
- **NFR-05:** Must build cleanly via `npm run build` and run via `npm run dev`.
