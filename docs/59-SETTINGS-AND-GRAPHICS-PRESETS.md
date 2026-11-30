# 59 — Settings and Graphics Presets (V0.12)

## Settings Architecture (`src/settings/SettingsManager.js`)
Settings are persisted in `localStorage` (`padma.settings.v1`) independently from save slots, surviving New Game resets and save loads.

## Graphics Settings (`src/settings/GraphicsSettings.js`)
Presets (`low`, `medium`, `high`, `custom`) apply live to `Renderer`, `World`, `Camera`, `PopulationManager.setDensity()`, `GameLoop.setFpsLimit()`, and `HUD.setDevStatsVisible()`:
- **Live settings:** Resolution scale (`0.5–1.25`), max DPR (`0.5–2.0`), shadows enabled, shadow map resolution (`512`/`1024`/`2048`), view distance (`160–600 m`), traffic & pedestrian density (`low`/`medium`/`high`), FPS limit (`Unlimited`/`30`/`60`), Developer HUD visibility.
- **Requires reload:** `antialias` requires `WebGLRenderer` recreation (page reload) to take effect.

## Gameplay Settings
Configurable autosave enabled/interval, tutorial hints, interaction prompts, camera sensitivity, invert Y, HUD visibility, and minimap visibility (`src/ui/SettingsPanel.js`).
