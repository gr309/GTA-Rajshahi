# Project Padma — Technical Architecture

## 1. Technology Stack & Dependency Evaluation

| Layer | Choice | Rationale |
|---|---|---|
| Build Tool | Vite (`^6.x`) | Fast HMR, native ESM, clean static asset bundling |
| Language | JavaScript (ES Modules) | Zero compile overhead, direct browser alignment per spec |
| 3D Engine | Three.js (`^0.17x`) | Mature WebGL2 renderer, GLTF support, InstancedMesh, Math primitives |
| Physics / Collision | Custom AABB/Capsule + Raycast (`PhysicsWorld` / `CollisionSystem`) | Evaluated vs Rapier.js (see §2) |
| Testing | Node built-in test runner (`node --test`) + browser verification | Zero extra dependencies for pure logic/physics unit tests |

## 2. Physics Decision: Custom Lightweight Engine vs. Rapier.js
The stack specification permits Rapier.js *"if appropriate"*. For V0.1:
- **World geometry** consists of flat ground, raised rectangular footpaths, axis-aligned static building volumes, and world boundaries.
- **Dynamic entities** consist of a single kinematic/character capsule (`Player`) and a camera raycast.
- **Rapier.js** (`@dimforge/rapier3d-compat`) adds ~1.8 MB WASM payload, async initialization complexity, and Vite WASM bundling edge cases without providing value over analytic capsule-vs-AABB resolution in V0.1.
- **Decision:** Implement `PhysicsWorld.js` and `CollisionSystem.js` using exact analytic 3D AABB + horizontal circle/capsule sliding resolution, vertical ground/roof support detection, and slab-method ray-AABB intersection for camera anti-clipping.
- **Future Compatibility:** `PhysicsWorld` exposes a clean abstract collider API (`addStaticBox`, `moveCharacter`, `raycast`), enabling drop-in replacement or augmentation with Rapier.js when vehicles and dynamic rigid bodies are introduced in V0.2+.

## 3. Coordinate System
- **Right-handed Y-up** (Three.js standard):
  - `1 unit = 1 meter`
  - `+X`: East | `-X`: West
  - `+Y`: Up (`Y = 0` is ground/road base datum)
  - `+Z`: South | `-Z`: North
- **Playable Bounds:** `X ∈ [-100, 100]`, `Z ∈ [-100, 100]` (`200 m × 200 m`).
- **Future GIS/OSM Alignment:** Map coordinates in `neighborhood-v1.json` use local East-North-Up meters relative to origin `(0, 0, 0)`. A future `GeoProjection` utility (e.g., local tangent plane / equirectangular projection anchored at Rajshahi center `24.3745° N, 88.6042° E`) will convert `(lat, lon)` directly into `(X, -Z)` meters without modifying `World`, `Road`, or `Building`.

## 4. Module Architecture (`src/`)

```text
src/
├── main.js                  # Bootstraps Game and binds DOM lifecycle
├── style.css                # Full-viewport canvas + immersive overlay styles
├── config/
│   └── game.config.js       # World, player, camera, physics, and quality presets
├── core/
│   ├── Game.js              # High-level state machine (loading, menu, playing, paused)
│   ├── Renderer.js          # WebGLRenderer, shadow config, quality presets, resize
│   ├── GameLoop.js          # Fixed/clamped delta-time loop & FPS metrics
│   └── AssetManager.js      # Procedural texture cache, GLTF loader hook, disposal
├── input/
│   └── InputManager.js      # Keyboard state, mouse delta, pointer lock lifecycle
├── physics/
│   ├── PhysicsWorld.js      # Static collider registry, character movement, gravity
│   └── CollisionSystem.js   # Analytic AABB overlap, push-out, and raycast helpers
├── world/
│   ├── World.js             # Orchestrates environment, sky, lights, and map build
│   ├── MapLoader.js         # Fetches & validates JSON map data (future OSM adapter hook)
│   ├── Terrain.js           # Ground plane, grass/earth blocks, world boundary visuals
│   ├── Road.js              # Asphalt segments, intersections, markings, footpaths
│   ├── Building.js          # Procedural Rajshahi buildings, shopfronts, signs, colliders
│   ├── Vegetation.js        # Instanced trees and shrubs
│   └── Environment.js       # Streetlights, utility poles, benches, props, park items
├── player/
│   ├── Player.js            # Player entity (visual root, capsule dimensions, reset)
│   ├── PlayerController.js  # Camera-relative input, acceleration, rotation, jump
│   └── PlayerAnimation.js   # Procedural rig animator (GLB AnimationMixer ready)
├── camera/
│   └── ThirdPersonCamera.js # Orbit angles, damped follow, collision pull-in
└── ui/
    ├── HUD.js               # Reticle, location badge, dev FPS/coords overlay
    └── PauseMenu.js         # Start screen, loading state, pause modal, settings
```

## 5. Rendering & Performance Pipeline
- **Shared Assets:** Procedural CanvasTextures (asphalt, concrete, footpath tiles, brick, shopfronts, Bengali signs) are generated once and cached in `AssetManager`.
- **Instancing:** Repeated vegetation parts (tree trunks, canopies, bushes) and street furniture use `InstancedMesh` or shared `BufferGeometry` + `Material`.
- **Shadow Optimization:** Single shadow-casting `DirectionalLight` with a tight frustum (`±65 m` following player or centered on core blocks in V0.1) and configurable shadow map size (`512` Low / `1024` Medium / `2048` High).
- **Zero Hot-Loop Allocations:** Reusable `THREE.Vector3`, `THREE.Quaternion`, and `THREE.Box3` scratch objects are pre-allocated on controllers/systems.
- **Quality Presets:**
  - `low`: DPR cap `1.0`, shadows `512` (or basic), antialias off/low, optimized for 30+ FPS on low-end iGPUs.
  - `medium`: DPR cap `1.5`, PCFSoftShadowMap `1024`.
  - `high`: DPR cap `2.0`, PCFSoftShadowMap `2048`.

## 6. Resource Disposal & Lifecycle
Every world tear-down or reset disposes geometries, materials, and textures cleanly via `AssetManager` and scene traversal, preventing WebGL context leaks.
