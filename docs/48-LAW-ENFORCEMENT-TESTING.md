# 48 — Law Enforcement Testing

## Automated Tests (`tests/law.test.js`)

All 85 automated tests (`npm test`) pass, including 5 new V0.10 suites covering:
- Low-speed contact filtering & offence cooldown deduplication.
- `WitnessManager` building raycast occlusion & delayed reporting.
- `WantedManager` 0–5 star thresholds, `SEARCHING` transition, and cooldown decay.
- `PoliceManager` patrols, dispatch caps, roadblock creation & collider cleanup.
- `ArrestManager` warning, surrender, affordable fine capping (`0` floor), duplicate arrest guard, job/mission failure on arrest, and map-switch cleanup.

## Live Browser Verification (`verify_v010_live.py`)

Verified in headless Chromium WebGL (`0` console/page errors):
- Ambient patrols (`3` units at `0` stars), 3-star wanted HUD (`★★★☆☆`), `1–2` roadblocks, `SEARCHING` transition, `E` surrender -> `ArrestPanel` (`-৳50` -> `৳450`), release at `(-30.2, -19.6)`, and `padma-para` map switch (`0.2–2.3 ms` Police AI, `301` draw calls, `34,442` tris, `1–3 FPS` CPU SwiftShader).
