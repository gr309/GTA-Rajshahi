# 30 — Population Management

## Overview

`PopulationManager` (`src/simulation/PopulationManager.js`) is the single coordinator that owns and updates all living-city simulation subsystems.

## Subsystem Ownership

```
PopulationManager
├── RoadGraph         — vehicle navigation nodes/edges (built once per map)
├── PedestrianGraph   — pedestrian sidewalk network (built once per map)
├── Pathfinder (×2)   — A* for vehicles; A* for pedestrians
├── RoutePlanner      — unified route planning API
├── TrafficManager    — autonomous vehicle pool + VehiclePhysics + IntersectionManager
└── NPCManager        — pedestrian NPC pool + PedestrianAI
```

## Update Frequencies

| Subsystem | Frequency | Rationale |
|---|---|---|
| Rendering | Display refresh (rAF) | Three.js default |
| Vehicle physics | Full frame dt (every frame) | Accuracy; substepped internally |
| Traffic AI | 25 Hz fixed accumulator | Reduces CPU; imperceptible at game distances |
| Pedestrian AI | 20 Hz fixed accumulator | Acceptable for walking NPCs |
| Population management | ~1 Hz | Spawn/despawn checks; no urgency |
| Route planning | Event-driven | Only when NPC needs new destination |

## Density Presets

```js
populationManager.setDensity('low');    // 6 vehicles, 12 pedestrians
populationManager.setDensity('medium'); // 12 vehicles, 25 pedestrians (default)
populationManager.setDensity('high');   // 20 vehicles, 40 pedestrians
```

## Map Switching

`PopulationManager.build(mapData)` disposes the previous simulation (`dispose()`) before building new graphs. This ensures zero NPC/vehicle leaks across map switches.

## Dev HUD Stats (Dev Mode)

| Label | Description |
|---|---|
| Traffic | Active autonomous vehicles |
| Pedestrians | Active pedestrian NPCs |
| NavNodes | Road graph nodes / edges |
| Blocked | Traffic vehicles in BLOCKED or BRAKING state |

## Known Limitations

- **Pedestrian graph**: Simulated sidewalk approximation, not verified OSM footpath data.
- **Intersection management**: Simple token queue; complex multi-road junctions may still deadlock briefly (resolved by 6 s auto-release timeout).
- **NPC animation**: Pedestrians use static procedural meshes (no skeletal animation) to minimize draw calls and CPU. Walking is implied by movement, not bone animation.
- **Performance**: CPU SwiftShader headless: `~2–4 FPS`. Desktop hardware WebGL with 12 traffic + 25 NPCs typically adds `< 5 ms/frame` per observed run.
- **Pathfinding graph connectivity**: Nodes within 10 cm merge at junctions; very short `< 1.5 m` road segments are skipped. Some side alleys may be unreachable from the main graph.
