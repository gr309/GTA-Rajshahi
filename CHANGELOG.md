# Changelog

## [1.0.0-alpha.0] — 2026-11-30
### Added & Stabilized (V0.12–V1.0 Alpha)
- **World & Streaming (V0.13):** `2000 × 2000 m` (`4 km²`, `64` chunks, `8,360` buildings, `397` roads, `55` verified OSM landmarks), `WorldStreamingManager`, `ChunkResourceManager`, `SimulationLODManager`, `HierarchicalPathfinder`.
- **Persistence, Menus & Audio (V0.12):** `Application`/`SessionManager` lifecycle, `MainMenu`, `LoadingScreen`, IndexedDB `SaveManager` (autosave + 5 manual slots + backup recovery + JSON export/import), `SettingsManager`, `ControlsPanel`, `WorldMapPanel` (`[M]`), procedural 6-bus Web Audio.
- **Final Gameplay Integration (V0.14):** `TimeOfDayManager` (24h day-night cycle), `WeatherManager` (`CLEAR`/`OVERCAST`/`LIGHT_RAIN`/`MONSOON_RAIN`/`FOG`), `GarageManager` & `GaragePanel`, `VehicleFuel` (fuel/battery + free emergency reserve at `৳0`), shop operating hours, `LandmarkDiscoveryManager`, `AchievementManager` & `ProgressPanel` (`[P]`).
- **Alpha Stabilization (V1.0):** `hasWebGL()` browser compatibility guard, production `window.__PADMA__` gating, V0.12/V0.13/V0.14 save migration tests (`110/110` passing), and `vite preview` production verification.
