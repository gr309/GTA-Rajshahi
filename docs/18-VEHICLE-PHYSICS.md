# 18 — Vehicle Physics & Collision Design (V0.5)

## Arcade Bicycle Kinematics (`VehiclePhysics.js`)
Each vehicle uses an arcade single-track bicycle model chosen for deterministic handling and crisp street cornering around Rajshahi intersections:

1. **Adaptive Substepping:** Frames are split into `1..6` substeps (`maxStepDist = 0.25 m`, `maxSubDt = 0.02 s`) to ensure consistent acceleration, turning radii, and collision stopping distances across frame rates (`30 FPS` through `120+ FPS`).
2. **Longitudinal Dynamics:**
   - **Throttle (`W` / `↑`):** Accelerates forward up to `maxSpeedKmh / 3.6`, or brakes first if reversing.
   - **Brake / Reverse (`S` / `↓`):** Decelerates at `brakeDecel` down to stop, then reverses up to `reverseMaxKmh / 3.6`.
   - **Handbrake (`Space`):** Decelerates strongly at `handbrakeDecel` while reducing lateral tire grip to `35%` for tight turns.
   - **Rolling Drag:** Coasts smoothly at `rollingDrag` when no pedal input is pressed.
3. **Speed-Sensitive Steering & Yaw Integration:**
   - Maximum steer angle scales down smoothly from `1.0` at low speed to `highSpeedSteerFactor` near top speed.
   - Angular rate uses bicycle geometry: `omega = (v / wheelbase) * tan(steerAngle)`.
   - In Three.js (`+Y` up, `+Z` forward at `yaw = 0`), left turn (`A`) produces `+steerAngle` and increases `yaw` counter-clockwise.
   - Motorcycles compute proportional dynamic lean (`leanAngle`) while cornering; all vehicles modulate subtle acceleration squat and braking pitch (`pitchAngle`).

## Vehicle Profiles

| Vehicle | ID | Wheels | Dimensions (W × H × L) | Max Speed | Reverse Max | Wheelbase |
|---|---|---|---|---|---|---|
| Electric Auto-Rickshaw | `auto-rickshaw` | 3 | `1.38 × 1.78 × 2.75 m` | `35 km/h` | `12 km/h` | `1.90 m` |
| Urban Sedan | `sedan` | 4 | `1.84 × 1.50 × 4.35 m` | `100 km/h` | `24 km/h` | `2.65 m` |
| Commuter Motorcycle | `motorcycle` | 2 | `0.82 × 1.15 × 2.05 m` | `80 km/h` | `8 km/h` | `1.38 m` |

## Oriented Collision & Exit Safety
- **Vehicle vs Environment (`VehiclePhysics._resolveCollisions`):** Evaluates a 2- or 3-circle oriented spine aligned along the vehicle's `yaw` axis against:
  - Spatial-hashed OSM building polygons (`CollisionSystem.resolveHorizontalCircleVsPolygons`)
  - Static AABBs (`CollisionSystem.resolveHorizontalCircleVsBoxes`)
  - Playable world bounds
  - Other vehicles (`CollisionSystem.resolveHorizontalCircleVsOBB` + pairwise impulse damping)
  - On frontal/oblique impacts, velocity components along collision push-out normals are canceled to avoid sticking or infinite wall jitter.
- **On-Foot Player vs Vehicles (`VehicleManager.resolvePlayerCollisions`):** Uses `CollisionSystem.resolveHorizontalCircleVsOBB` so the walking player collides cleanly with parked vehicles from any orientation.
- **Safe Exit Verification (`VehicleInteraction.findSafeExitPose`):** Requires `|speedKmh| <= 12.0 km/h`, tests `vehicle.getWorldExitCandidates()` (left, right, rear) followed by a radial 8-direction fallback ring (`1.8 m`, `2.5 m`, `3.2 m`), checking bounds, static boxes, spatial building polygons, midpoint wall clearance, and all vehicle OBBs before permitting exit.
