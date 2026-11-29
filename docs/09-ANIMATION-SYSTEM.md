# Project Padma — Animation System (V0.2)

## 1. Architecture
`PlayerAnimation` ([src/player/PlayerAnimation.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/player/PlayerAnimation.js)) drives skeletal playback via `THREE.AnimationMixer` when rigged GLB clips are present, and transparently drives the same 6-state machine on the procedural fallback rig when no GLB is loaded.

## 2. Animation States

| State | Trigger Condition | Default Clip (`character.glb`) | Loop Mode |
|---|---|---|---|
| `IDLE` | Grounded and `horizontalSpeed <= 0.18 m/s` | `Idle_Loop` | `LoopRepeat` |
| `WALK` | Grounded and `0.18 < horizontalSpeed <= 3.2 m/s` | `Walk_Loop` | `LoopRepeat` |
| `RUN` | Grounded and (`horizontalSpeed > 3.2` or `isRunning && > 2.6`) | `Sprint_Loop` | `LoopRepeat` |
| `JUMP` | Airborne with upward velocity (`velocity.y > 0.6 m/s`) | `Jump_Start` | `LoopOnce` |
| `FALL` | Airborne beyond `0.14 s` grace or descending (`velocity.y < -0.6`) | `Jump_Loop` | `LoopRepeat` |
| `LAND` | Touchdown after `>= 0.22 s` airtime (early-exits on move input) | `Jump_Land` | `LoopOnce` |

## 3. Blending & Foot-Slide Prevention
- **Crossfading:** State transitions call `prevAction.crossFadeTo(nextAction, fadeDuration, false)` (`0.16 s` standard, `0.10 s` into `LAND`). Active steady-state clips are never restarted unnecessarily.
- **Velocity-Scaled Stride (`_syncLocomotionPlaybackSpeed`):** For `WALK` and `RUN`, `action.timeScale` scales dynamically by `baseSpeed * clamp(horizontalSpeed / referenceSpeed, 0.65, 1.35)` so limb stride cadence matches actual ground velocity during acceleration and deceleration.
- **Curb Step-Down Grace:** Stepping off a `0.14 m` concrete footpath takes ~`0.11 s`; the `0.14 s` airborne grace prevents flickering into `FALL`/`LAND` on sidewalk curbs.

## 4. Camera Independence
`ThirdPersonCamera` tracks `Player.position` (the physics capsule center) plus a fixed `targetHeight` (`1.42 m`) rather than any animated skeleton bone, ensuring zero camera jitter during sprinting, jumping, or landing.

## 5. Dev HUD Telemetry
When Dev HUD is enabled (`import.meta.env.DEV` or toggled in the Pause Menu), `HUD` displays:
- `Model` (`GLB Loaded` / `fallback`) and `Fallback` (`No` / `Yes (Procedural)`)
- `Anim` state (`IDLE`, `WALK`, `RUN`, `JUMP`, `FALL`, `LAND`)
- `Clip` name (`Idle_Loop`, `Walk_Loop`, etc.)
- `Blend` status (`Crossfading` / `Steady`)
- `Speed` (`m/s`) and ground contact (`Grounded` / `Airborne`)
