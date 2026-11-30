# 69 — Simulation Levels of Detail (V0.13)

## SimulationLODManager (`src/world/SimulationLODManager.js`)
Classifies simulation distance bands from focus position according to the active graphics preset (`STREAMING_CONFIG.presets`):
- **Low:** `near <= 65 m`, `intermediate <= 130 m`, `distant <= 210 m`
- **Medium:** `near <= 90 m`, `intermediate <= 175 m`, `distant <= 260 m`
- **High:** `near <= 115 m`, `intermediate <= 220 m`, `distant <= 340 m`

Population counts remain bounded globally by `PopulationManager` density presets (`low`/`medium`/`high`) rather than multiplying by the number of loaded chunks.
