# 19 — Vehicle Asset & Spawning Pipeline (V0.5)

## Directory Layout
Vehicle metadata and attribution licenses live under `public/assets/vehicles/`:
- `public/assets/vehicles/auto-rickshaw/vehicle.config.json` & `LICENSE.md`
- `public/assets/vehicles/sedan/vehicle.config.json` & `LICENSE.md`
- `public/assets/vehicles/motorcycle/vehicle.config.json` & `LICENSE.md`

## Declarative Configuration Schema
Each `vehicle.config.json` specifies:
- Identity (`id`, `name`, `category`, optional `modelUrl` for GLB drop-in)
- Geometry & rig metrics (`dimensions`, `wheelRadius`, `wheelbase`)
- Handling & performance (`maxSpeedKmh`, `reverseMaxKmh`, `acceleration`, `brakeDecel`, `handbrakeDecel`, `rollingDrag`, `maxSteerAngle`, `steerSpeed`, `highSpeedSteerFactor`, `lateralGrip`)
- Driver ergonomics (`driverSeat` local offset `{ x, y, z }`, ordered `exitOffsets`)
- Camera framing (`chaseDistance`, `chaseHeight`, `nearDistance`, `nearHeight`, `driverOffset`)
- Procedural audio profile (`type`, `baseFreq`, `maxFreq`, `hornFreq`)

`VehicleAssetLoader.validateConfig()` validates required fields and numeric invariants. When `modelUrl` is `null` or points to an unreachable/invalid `.glb`, `VehicleAssetLoader.loadGLBModel()` gracefully falls back to the corresponding procedural Three.js builder without throwing.

## Procedural Builders & Seated Character Ergonomics
- **Auto-Rickshaw (`AutoRickshaw.js`):** Green lower chassis with yellow canopy roof, windshield frame, side bench, 1 steerable front wheel, 2 rear wheels, handlebar assembly, headlight, and brake/reverse lights.
- **Urban Sedan (`Sedan.js`):** Sculpted lower body and bumper, translucent tinted windshield/rear glass, 4 wheels with front steering knuckles, steering wheel, headlights, and reactive brake/reverse tail lights.
- **Commuter Motorcycle (`Motorcycle.js`):** Steel frame & engine block, exhaust pipe, sculpted fuel tank, saddle seat, steerable front fork/handlebars, 2 torus wheels, and rear tail light.
- **Seated Humanoid Integration:** `public/assets/characters/default/character.config.json` maps the embedded `Driving_Loop` animation clip in `character.glb` to `PlayerAnimation` state `'DRIVING'` (with procedural hip/knee/shoulder pose fallback when GLB assets are absent). Seat offsets in each vehicle config keep driver headroom cleanly clear of canopy/cabin roofs.

## Deterministic Map Spawning
`VehicleManager.spawnForMap(mapData, playerSpawn)` extracts road segments from both Shaheb Bazar OSM polylines and Padma Para axis-aligned roads, spawning `7` vehicles deterministically (`3` Auto-Rickshaws, `2` Urban Sedans, `2` Commuter Motorcycles) on wider streets (`width >= 6.0 m`) with roadside lateral offsets, `>= 5.2 m` inter-vehicle spacing, and full spine collision validation against nearby buildings and props.
