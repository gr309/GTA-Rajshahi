# 35 — Waypoint Navigation

## Architecture (`src/navigation/WaypointManager.js` & `src/ui/Minimap.js`)

- **`WaypointManager.js`:**
  - Sets active `(x, z)` destinations (`pickup` or `destination`), displays a lightweight 3D world-space beacon ring/beam, and computes A* routes using `RoutePlanner`.
  - Automatically selects `RoadGraph` routes when driving and `PedestrianGraph` routes when on foot.
  - Recalculates routes only on mode change or player deviation `> 20 m` (throttled `>= 2.0 s`), never every frame.
  - Emits `WAYPOINT_CHANGED` and tracks live remaining distance for the HUD and `JobPanel`.
- **`Minimap.js`:**
  - Draws the active A* route polyline (`#fbbf24`), clamped destination pin (`#38bdf8` pickup / `#facc15` drop-off), and subtle markers for shops, service points, and job providers.
