# 90 — Manual Gameplay Test Plan (V1.0.0-alpha)

Run `npm run build && npm run preview` in a hardware-accelerated desktop browser (Chrome, Edge, or Firefox) and verify:

1. **New Player Flow:** Main Menu (`Continue` disabled) -> `New Game` (`Rajshahi City (Streaming OSM)`) -> move (`WASD`), sprint (`Shift`), jump (`Space`), interact (`E`) with Rafiq (`M01`), enter vehicle (`F`), open `[M]` map, `[J]` jobs, `[I]` inventory, `[P]` progress.
2. **Continuous 5-Chunk Driving:** Drive along Shaheb Bazar -> Alupotti -> Greater Rd across 5+ `250 m` chunks; verify smooth streaming, zero road/building gaps, continuous collisions, and bounded chunk counts.
3. **Chapter 1 Campaign (`M01`–`M10`):** Complete all 10 missions sequentially using normal controls and verify `CHAPTER_COMPLETED` + post-campaign free-roam.
4. **Audio Playback:** Verify audible city ambience, engine/electric motor pitch modulation, horn (`H`), rain/weather ambience, and SFX across all 6 Settings -> Audio sliders and Mute toggles.
5. **15–30 Minute Stability Session:** Drive, complete jobs, trigger police pursuit, save/load, return to Main Menu, and start a second session; confirm stable memory and no duplicate listeners/loops.
