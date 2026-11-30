# 68 — Global Navigation and Cross-Chunk Routing (V0.13)

## Global Navigation Index
`World.js` loads the lightweight `navigation/road-index.json` (`397` roads, `551` intersections, `2,262` road graph nodes, `4,627` edges) at session start so `RoadGraph`, `PedestrianGraph`, `RoutePlanner`, `Minimap`, `WorldMapPanel`, `TrafficManager`, `NPCManager`, `PoliceManager`, and `JobManager` operate across the entire `2000 × 2000 m` city without loading all 64 3D chunk files.

## Cross-Chunk Pathfinding (`src/navigation/HierarchicalPathfinder.js`)
- `HierarchicalPathfinder` wraps `Pathfinder.findPath(sx, sz, gx, gz, 2500)` with execution timing (`lastPlanMs`) so long cross-city routes (`> 1 km`) resolve across unloaded chunks without breaking when distant geometry is not rendered.
- `WorldMapPanel` (`[M]`) renders the full `2000 × 2000 m` road network, `55` verified OSM landmarks, fictional services, and cross-chunk custom routes.
