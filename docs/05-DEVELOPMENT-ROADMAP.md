# Project Padma — Development Roadmap

## V0.1 Milestones (Current Scope)

### Milestone 1 — Project Foundation
- Workspace inspection & Git initialization.
- Vite + Three.js setup (ES Modules, no TypeScript).
- Modular `src/` folder structure and `game.config.js`.
- Core `Game`, `Renderer`, `GameLoop`, `AssetManager`, and basic sky/sun/ground scene.
- Verify `npm run dev` renders cleanly with zero console errors.

### Milestone 2 — Urban Environment ("Padma Para")
- Author `public/maps/neighborhood-v1.json`.
- Build `MapLoader`, `Terrain`, `Road` (asphalt, intersections, markings, footpaths), `Building` (procedural Rajshahi architecture, shopfronts, Bengali signs), `Vegetation` (instanced trees/bushes), and `Environment` (streetlights, poles, benches, signs, pocket park).
- Tune daylight, shadows, and fog.

### Milestone 3 — Character Controller
- Build `Player` (1.8 m articulated procedural human rig, GLB-ready structure).
- Build `InputManager` (WASD, Shift, Space, R, Escape, Mouse, Pointer Lock).
- Build `PlayerController` (camera-relative movement, smooth acceleration/rotation, walk 2.5 m/s, run 5.5 m/s, gravity, jump).
- Build `PlayerAnimation` (procedural idle, walk, run, jump).

### Milestone 4 — Camera & Physics
- Build `PhysicsWorld` and `CollisionSystem` (static AABBs for buildings & props, world bounds `±98.5 m`, ground/footpath elevation handling).
- Build `ThirdPersonCamera` (damped follow, mouse orbit, clamped pitch, raycast anti-clipping against buildings).
- Integrate player reset (`R`) and collision push-out.

### Milestone 5 — Game Interface
- Build `PauseMenu` (Start screen, loading indicator, pause modal, resume, reset, quality selector `Low/Medium/High`, controls guide).
- Build `HUD` (reticle, neighborhood badge, stance/speed indicator, toggleable dev telemetry: FPS, frame time, XYZ position).

### Milestone 6 — Testing, Optimization & Release Verification
- Unit tests (`tests/`) for `CollisionSystem`, `PhysicsWorld`, and `MapLoader` validation.
- Live browser E2E testing (movement, running, jumping, building collisions, camera rotation/collision, boundaries, resize, pause/resume, quality presets).
- Measure real FPS, frame times, and draw calls; optimize bottlenecks.
- Final `npm run build` verification and complete `README.md`.

---

## Future Versions (Post-V0.1 — Out of Current Scope)
- **V0.2:** Animated GLTF/GLB character replacement, ambient NPC pedestrians, interactive doors/exteriors.
- **V0.3:** OpenStreetMap importer for real Rajshahi sectors (Shaheb Bazar, Padma Garden, Rajshahi University Gate), map chunking & LODs.
- **V0.4:** Drivable local vehicles (auto-rickshaw/CNG, motorcycle, sedan) with Rapier.js vehicle physics.
- **V0.5:** Traffic system, day-night cycle, weather (monsoon rain), mission framework, audio engine.
