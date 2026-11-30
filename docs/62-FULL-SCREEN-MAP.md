# 62 — Full-Screen Map and Navigation Priority (V0.12)

## Full-Screen Map (`src/ui/WorldMapPanel.js`)
Opened and closed with `[M]` (or via `PauseMenu` -> `Map (M)`), rendering local map boundaries, parks, water bodies, roads, buildings, route lines, player position, and filterable markers (`Missions`, `Jobs`, `Shops`, `Clinic & Repair`, `Police Post`).
- Supports drag-to-pan, scroll/button zoom (`+`/`-`), **Center Player**, **Clear Waypoint**, and click-to-place custom waypoints.

## Navigation Priority (`src/navigation/WaypointManager.js`)
Explicit navigation priority order:
1. Mandatory active **Mission** objective
2. Active **Job** objective
3. Player-placed **Custom Waypoint**

Setting a custom waypoint while a Mission or Job objective is active stores `customWaypoint` without silently overwriting the active objective, and automatically activates once the higher-priority objective completes or clears. Unreachable custom coordinates snap to the nearest `RoadGraph`/`PedestrianGraph` node.
