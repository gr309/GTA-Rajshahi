# 27 — Navigation System

## Overview

V0.7 introduces a reusable road and pedestrian navigation system built directly from the existing processed OpenStreetMap data (`world.json`). The system is used by all autonomous traffic vehicles and pedestrian NPCs.

## Architecture

```
src/navigation/
├── RoadGraph.js        — directed graph with lane offsets for vehicle routing
├── PedestrianGraph.js  — bidirectional sidewalk graph for pedestrians
├── Pathfinder.js       — A* path planner operating on either graph
└── RoutePlanner.js     — unified API for vehicles and pedestrians; random destination selection
```

## RoadGraph

Built once during `PopulationManager.build(mapData)` from the `roads` array in `world.json`.

**Left-hand traffic convention (Bangladesh):**
- For a road travelling in direction `(dx, dz)`, the left lane occupies `(-dz, dx) × laneOffset` from road centre.
- One-way roads (`oneway: true`) generate forward edges only. Two-way roads generate both forward and reverse lane edges.
- `laneOffset = min(width × 0.22, 1.5)` metres from road centre.

**Speed limits by highway type (m/s):**

| highway | km/h | m/s |
|---|---|---|
| trunk | 50 | 13.9 |
| secondary | 40 | 11.1 |
| tertiary | 30 | 8.3 |
| residential | 25 | 6.9 |
| living_street | 15 | 4.2 |
| service | 15 | 4.2 |

**Node deduplication:** Nodes within 10 cm (0.1 m grid) are merged to connect adjacent segments at junctions.

## PedestrianGraph

Simulated sidewalk network generated alongside roads.

> [!NOTE] Shaheb Bazar OSM data contains **no dedicated footway/footpath roads**. The pedestrian graph is a **simulated approximation** placing sidewalk nodes at `(road_half_width + 1.5 m)` on both sides of each drivable road. This is documented explicitly as not verified footpath data.

Both sides of each road segment are connected as bidirectional pedestrian edges. Park polygon vertices are added as walkable destinations. Crossing nodes are placed at `isCrossing: true` intersections.

## Pathfinder (A*)

Standard A* with Euclidean heuristic `h(n) = distance(n, goal)`.

- Edge cost = `segment_length / edge_speedMs` (travel time)
- `maxNodes` limit (default 800) prevents pathfinding hangs on disconnected graphs
- Returns `null` for unreachable destinations; callers fall back to IDLE state

## RoutePlanner

Thin wrapper exposing:
- `planVehicleRoute(sx, sz, gx, gz)` → `waypoints[]` or `null`
- `planPedRoute(sx, sz, gx, gz)` → `waypoints[]` or `null`
- `randomVehicleDestination(roadGraph, seed)` → `{x, z}`
- `randomPedDestination(pedGraph, seed)` → `{x, z}`

Route planning is **event-driven** (called only on destination assignment, not every frame).
