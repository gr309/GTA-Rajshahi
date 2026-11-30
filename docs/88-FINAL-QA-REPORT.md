# 88 — Final QA Report (V1.0.0-alpha)

## Automated Verification
- `npm test`: **110/110 passing** (`0` failed, `0` skipped) across all unit & integration suites (`tests/*.test.js`).
- `npm run world:validate`: Passed (`2000×2000 m`, `64` chunks, `8,360` buildings, `397` roads, `55` landmarks, `0` duplicate buildings, `0` invalid geometries, `0` disconnected road components).
- `npm run asset:validate`: Passed (`character.glb`, `sedan.glb`, `motorcycle.glb`, `boro-masjid.glb`).
- `npm run map:validate`: Passed (`shaheb-bazar`: `836` buildings, `50` roads).
- `npm run build`: Passed (`vite build` in `1.75s`, `dist/` bundle generated cleanly).

## Production Preview Verification (`npm run preview`)
- Tested `dist/` on headless Chrome (`SwiftShader` WebGL) via `verify_v1_prod_preview.py`:
  - Confirmed `window.__PADMA__ === undefined` in production build.
  - Confirmed WebGL guard in `src/main.js` and `V1.0.0-alpha` Main Menu metadata.
  - Verified New Game (`rajshahi-expanded`), `[M]` Map, `[P]` Progress, `[Esc]` Pause, Slot 1 IndexedDB save, `Page.reload()`, and `Continue` restoration with `0` console/page errors.

## V1.0 Stabilization Defects Resolved
1. **Stale Version Metadata:** Updated `index.html`, `package.json`, `SaveSchema.js`, and `MainMenu` to `1.0.0-alpha`.
2. **WebGL Missing Guard:** Added `hasWebGL()` check in `src/main.js` displaying a clear user compatibility message instead of failing silently.
3. **Fuel/Battery Soft-Lock at `৳0`:** Added free `20%` emergency reserve in `GarageManager.refuelVehicle()` and integrated `#btn-refuel-vehicle` into `ShopPanel`.
4. **Shop Hours Visibility:** Added `openHour`/`closeHour` and `(CLOSED)` status indicator in `ShopPanel`.
