# 87 — Project Padma V1.0.0-alpha Release Notes

## Release Classification
- **Version:** `1.0.0-alpha.0` (`V1.0.0-alpha`)
- **Readiness:** **ALPHA CANDIDATE — MANUAL VERIFICATION REQUIRED** (automated tests, production preview, and headless SwiftShader E2E pass cleanly; hardware GPU 30/60 FPS benchmarks, real speaker audio playback, and full 15–60 min continuous human playthroughs require local desktop verification per `docs/90-MANUAL-GAMEPLAY-TEST-PLAN.md`).

## Playable Scope
- **World:** `2000 × 2000 m` (`4.00 km²`) chunked Rajshahi city (`64` chunks, `8,360` buildings, `397` roads, `551` intersections, `55` verified OSM landmarks), plus legacy `shaheb-bazar` (`500 × 500 m`) and `padma-para` (`200 × 200 m`).
- **Core Gameplay:** On-foot exploration, 3 drivable vehicles (`auto-rickshaw`, `sedan`, `motorcycle`), autonomous traffic & pedestrians, economy (`৳`), shops with operating hours, inventory, jobs, Chapter 1 story campaign (`M01`–`M10`), police & 5-star wanted system, health/stamina/combat/respawn, vehicle garages & fuel/battery, day-night cycle, dynamic weather, landmark discovery, achievements, IndexedDB save/load, customizable controls, settings, and Web Audio.
- **Deployment:** Pure static frontend (`npm run build` -> `dist/`), zero backend required.
