# 17 — Vehicle Architecture (V0.5)

## Overview
Project Padma V0.5 adds a modular, config-driven vehicle driving system built cleanly on top of the V0.4 geographical open world without modifying core terrain, building, or character pipelines.

## Module Structure

| Module | Responsibility |
|---|---|
| `src/vehicles/VehicleRegistry.js` | Central registry of vehicle type definitions (`auto-rickshaw`, `sedan`, `motorcycle`), default parameters, config URLs, and category enumeration. |
| `src/vehicles/VehicleAssetLoader.js` | Schema validator for `vehicle.config.json`, config loader with registry fallback, and optional GLB loader returning `{ root, isFallback }`. |
| `src/vehicles/Vehicle.js` | Base entity holding runtime kinematics (`position`, `velocity`, `yaw`, `forwardSpeed`, `lateralSpeed`, `steerAngle`, `leanAngle`, `pitchAngle`), visual hooks (`wheelMeshes`, `frontSteerPivots`, `steeringControl`, `brakeLightMat`, `reverseLightMat`), `seatAnchor`, exit candidates, and `dispose()`. |
| `src/vehicles/types/AutoRickshaw.js` | Stylized 3-wheel Bangladeshi electric auto-rickshaw visual builder (`width 1.38 m`, `length 2.75 m`). |
| `src/vehicles/types/Sedan.js` | Stylized 4-wheel urban sedan visual builder (`width 1.84 m`, `length 4.35 m`). |
| `src/vehicles/types/Motorcycle.js` | Stylized 2-wheel commuter motorcycle visual builder (`width 0.82 m`, `length 2.05 m`) with steerable front fork and lean support. |
| `src/vehicles/VehiclePhysics.js` | Substepped bicycle-model vehicle physics and multi-circle oriented collision resolution against buildings, props, world bounds, and other vehicles. |
| `src/vehicles/VehicleController.js` | Maps driving inputs (`W/S/A/D`, `Arrow` keys, `Space` handbrake, `H` horn, `C` camera cycle, `R` recovery) strictly while in `DRIVING` mode. |
| `src/vehicles/VehicleInteraction.js` | Proximity search (`<= 3.4 m`), speed-threshold exit gating (`<= 12 km/h`), and multi-candidate collision-checked safe exit selection. |
| `src/vehicles/VehicleManager.js` | Deterministic road-aligned spawning (`7` vehicles across both maps), per-frame simulation stepping, parked vehicle collision against on-foot player, and road recovery (`R`). |
| `src/vehicles/VehicleAudio.js` | Optional procedural Web Audio electric/combustion engine modulation and dual-tone horn synthesizer (guarded safely for headless environments and paused states). |
| `src/player/PlayerStateManager.js` | Explicit finite-state machine governing `ON_FOOT`, `ENTERING_VEHICLE`, `DRIVING`, and `EXITING_VEHICLE`. |
| `src/camera/VehicleCamera.js` | Three-mode vehicle camera (`Chase`, `Near`, `Driver`) with mouse orbit, auto-follow yaw recovery, and multi-ray building collision pull-in. |
| `src/ui/VehicleHUD.js` | Non-blocking proximity prompt, digital speedometer (`km/h`), vehicle name, gear badge (`FWD`/`NEU`/`REV`/`HOLD`), and camera mode badge. |

## State Ownership & Mutual Exclusion
`PlayerStateManager` guarantees mutually exclusive control ownership in `src/core/Game.js`:
- While `ON_FOOT`: `PlayerController` drives character movement/jumping, `VehicleManager.resolvePlayerCollisions()` resolves on-foot OBB collisions against parked vehicles, and `ThirdPersonCamera` controls the view.
- While `ENTERING_VEHICLE` / `DRIVING` / `EXITING_VEHICLE`: `PlayerController` and on-foot `PhysicsWorld.stepCharacter()` gravity/push-out are bypassed. `VehicleController` samples driving controls, `VehiclePhysics` steps vehicle motion, `PlayerStateManager.update()` binds the driver to `vehicle.getWorldSeatPosition()`, `PlayerAnimation` plays `Driving_Loop` (`DRIVING` state), and `VehicleCamera` owns the viewport.
- Across enter/exit transitions, `InputManager.clearPendingPresses()` clears stale buffered presses (such as `Space` handbrake taps) so exiting a vehicle never triggers an unintended jump.
