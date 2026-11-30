# 63 — Session and Persistence Testing (V0.12)

## Automated Tests (`tests/persistence_v012.test.js`)
Run with `npm test` (`95/95` passing):
- Application lifecycle state transitions & visibility callbacks.
- Save schema, v0->v1 migration, validation, unknown item/mission filtering, and unsupported version rejection.
- Save slots, overwrite, delete, export/import JSON, concurrent save guard, autosave-backup recovery, wanted state preservation, and duplicate reward prevention.
- Invalid position recovery (out-of-bounds and water-body snapping).
- Settings persistence, graphics preset application, audio volume/mute, input rebinding & conflict detection, waypoint priority, tutorial hints, and autosave scheduling.

## Live Browser Verification (`verify_v012_live.py`)
Verified in headless Chrome (`SwiftShader` WebGL) against `npm run dev`:
- **Scenario A:** Main Menu launch (`Continue` disabled with empty storage), New Game load (`2189 ms`), initial `PLAYING` state (`৳500`, `100 HP`, `100 ST`, `285` draw calls, `72,372` triangles).
- **Scenario E:** Full-screen map `[M]`, custom waypoint placement, route generation, and clear.
- **Scenario B/C/D:** Earned `৳350` + added `water` x2 + `M01` completion (via `__gameDebug`/state helpers), saved to `slot-1` (`4212` bytes exported), applied `low` graphics preset, `0.45` master volume, rebound `jump` to `KeyV`, reloaded browser (`Page.reload()`), clicked `Continue`, and verified restored `৳850`, `water: 2`, `["M01"]`, `(14, -10)`, `gfxPreset: "low"`, `trafficDensity: "low"`, `masterVol: 0.45`, and `jumpBind: "KeyV"`.
- **Scenario F:** Returned to Main Menu, confirmed New Game restart (`৳500`, `[]` completed missions, `33 MB` JS heap, `0` console/page errors).
