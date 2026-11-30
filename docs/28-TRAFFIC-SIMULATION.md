# 28 — Traffic Simulation

## Overview

V0.7 adds autonomous traffic vehicles that navigate the real Shaheb Bazar road network using the navigation graph, bicycle-model physics, and a lightweight AI state machine.

## Architecture

```
src/traffic/
├── TrafficVehicleAI.js     — AI state machine + lookahead steering per vehicle
├── TrafficManager.js       — spawn/update/despawn pool + VehiclePhysics integration
└── IntersectionManager.js  — single-occupancy intersection reservations
```

## TrafficVehicleAI States

| State | Description |
|---|---|
| `SPAWNING` | Assigns initial random destination via RoutePlanner |
| `IDLE` | Waits 1–3 s then picks a new destination |
| `DRIVING` | Follows waypoints with lookahead steering |
| `BRAKING` | Obstacle ahead: brakes, waits up to 4 s before BLOCKED |
| `WAITING` | Intersection wait; times out to RECOVERING after 6 s |
| `BLOCKED` | Completely blocked; triggers RECOVERING after 3 s |
| `RECOVERING` | Picks a new random destination to escape deadlock |
| `DESPAWNING` | Coasting to stop before removal |

## Lookahead Steering

Vehicles steer toward a target point `6 m` ahead along the remaining waypoint path (not directly toward the next waypoint). This prevents oscillation on curved segments.

Speed is reduced proportionally for sharp turns (`abs(yawDiff) > 0.4 rad`).

## Obstacle Detection

Forward cone test: obstacle must be within `detectionRange = 18 m` ahead and within `vehicle.width × 1.4` lateral clearance. Detects other traffic vehicles and the player (walking or driving).

## TrafficManager

- Spawns up to `maxVehicles` (default 12) traffic vehicles using the existing `VehiclePhysics` and procedural visual builders
- Population management runs at **~1 Hz** (despawn distant > 220 m, spawn needed in 30–180 m ring)
- AI update runs at **25 Hz** accumulator (`1/25 s` fixed step)
- Vehicle type pool: `['auto-rickshaw', 'auto-rickshaw', 'auto-rickshaw', 'sedan', 'motorcycle', 'motorcycle']` (mimics Rajshahi street composition)
- Uses **deterministic golden-ratio seed scrambling** to vary destination selection without randomness each frame

## IntersectionManager

Simple token-based occupancy: each intersection ID maps to at most one vehicle at a time. Waiting vehicles queue; stale locks auto-release after `6 s` to prevent permanent deadlocks.

## Configuration

Configured via `PopulationManager.setDensity()`:

| Density | Traffic Vehicles | Spawn Radius | Despawn Radius |
|---|---|---|---|
| low | 6 | 180 m | 220 m |
| medium | 12 | 180 m | 220 m |
| high | 20 | 180 m | 220 m |
