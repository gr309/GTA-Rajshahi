# Project Padma — Testing Strategy

## 1. Objectives
Verify correctness, stability, responsiveness, and browser performance across every V0.1 milestone without mocking away real gameplay behavior.

## 2. Test Layers

### 2.1 Unit Tests (`tests/`)
Executed using Node.js built-in test runner (`npm test` -> `node --test tests/*.test.js`):
- **CollisionSystem:**
  - Circle/capsule vs. AABB push-out accuracy (axis separation, corner sliding, zero penetration).
  - Slab ray-AABB intersection distance & miss cases (for third-person camera anti-clipping).
  - World boundary clamping (`±98.5 m`).
- **PhysicsWorld:**
  - Gravity integration, terminal velocity, grounded state detection, jump impulse, rooftop/footpath step-up support.
- **MapLoader / Schema Validation:**
  - Validates `public/maps/neighborhood-v1.json` structure: world bounds, road segments, building count (10–15), zero building-on-road overlaps.

### 2.2 Integration & Live Browser Verification
Executed against the running Vite dev/preview server in headless/interactive Chromium:
- **Zero Console Errors:** Assert zero uncaught `pageerror` or `console.error` messages during startup, gameplay, pause, and resize.
- **Start & Pause Flow:** Start screen displays -> clicking Play enters gameplay -> Escape/pause opens Pause Menu -> Resume returns to gameplay -> Reset restores spawn coordinates.
- **Movement & Controls:** Simulated `W/A/S/D`, `Shift`, `Space`, and `R` produce expected coordinate changes and grounded/airborne transitions.
- **Collisions & Boundaries:** Moving directly into a building stops penetration; moving to `±100 m` clamps player cleanly inside playable bounds.
- **Responsive Viewport:** Resizing browser viewport updates canvas dimensions and camera aspect ratio without distortion.
- **Performance Measurement:** Measure actual FPS, average frame time (ms), draw calls, and triangles across Quality presets (`Low`, `Medium`, `High`).

### 2.3 Build Verification
- `npm run build` completes cleanly with zero errors and emits `dist/`.
- `npm run preview` serves the production bundle cleanly.
