# 20 — Vehicle Gameplay Controls, Camera, HUD & Minimap (V0.5)

## Controls Summary

| Context | Key | Action |
|---|---|---|
| On Foot (within `3.4 m`) | `F` | Enter nearest unoccupied vehicle |
| Driving | `W` / `↑` | Accelerate (or brake if reversing) |
| Driving | `S` / `↓` | Brake to stop, then Reverse |
| Driving | `A` / `D` (`←` / `→`) | Steer Left / Right |
| Driving | `Space` | Handbrake & tight turn |
| Driving | `C` | Cycle camera (`Chase` → `Near` → `Driver`) |
| Driving | `H` | Sound vehicle horn |
| Driving (`<= 12 km/h`) | `F` | Safe exit to clear sidewalk/roadside |
| Driving | `R` | Recover stuck vehicle onto nearest clear road |
| Any | `Esc` | Release pointer lock & Pause Menu |

## Vehicle Camera (`VehicleCamera.js`)
- **Chase Mode:** Wide speed-sensitive third-person chase view with gentle yaw auto-follow recovery when moving and manual mouse orbit override at any time.
- **Near Mode:** Tighter urban framing suited to narrow Shaheb Bazar lanes.
- **Driver Mode:** Elevated first-person cabin/cockpit viewpoint; automatically hides the local player mesh in first-person to eliminate interior camera clipping and restores visibility immediately on switching views or exiting.
- Multi-ray center and lateral whisker checks (`physics.raycastStatic`) pull the camera smoothly forward near buildings while keeping camera elevation above ground.

## HUD, Speedometer & Minimap Integration
- **Proximity Prompt (`#vehicle-prompt`):** Appears bottom-center when walking within `3.4 m` of an available vehicle (`Press F to enter Electric Auto-Rickshaw`), and displays temporary status feedback if exit is attempted above `12 km/h` or when completely boxed in.
- **Vehicle Telemetry Panel (`#vehicle-panel`):** Anchored cleanly at bottom-right above the OSM attribution pill; shows active vehicle name, camera mode badge, real-time `km/h` digital readout, gear status (`FWD`, `NEU`, `REV`, `HOLD`), and quick control hints.
- **Minimap Tracking (`Minimap.js`):** While driving, the top-right radar tracks the active vehicle position/heading with a blue directional chevron and renders nearby parked vehicles as color-coded dots (amber: Auto-Rickshaw, blue: Sedan, red: Motorcycle).
- **Audio Feedback (`VehicleAudio.js`):** Procedural electric motor hum (auto-rickshaw), combustion engine pitch (sedan/motorcycle), and dual-tone horn sound; automatically silences on pause, exit, or map switch.
