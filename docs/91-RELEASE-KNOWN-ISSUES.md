# 91 — Release Known Issues & Limitations (V1.0.0-alpha)

1. **Headless GPU & Audio Verification:** Automated browser runs used CPU SwiftShader (`~1 FPS`); hardware GPU 30/60 FPS targets, real speaker Web Audio playback, and 15–60 min continuous human playthroughs remain to be verified manually on desktop hardware (`docs/90-MANUAL-GAMEPLAY-TEST-PLAN.md`).
2. **World Size (`2×2 km` vs `3×3 km`):** Overpass API timed out (`HTTP 504`) on a single `3×3 km` query; `2×2 km` (`4 km²`, `64` chunks) is the verified alpha world.
3. **Visual Placeholder Assets:** Procedural buildings and placeholder NPC/traffic capsules are retained for alpha; `auto-rickshaw` retains procedural geometry pending a dedicated GLB model.
4. **Anti-Aliasing Setting:** Changing `antialias` in Graphics Settings requires a page reload to recreate `WebGLRenderer`.
5. **Active Mission Checkpoints:** Loading a save created mid-mission restarts the active mission from its checkpoint while preserving completed mission history without duplicate rewards.
6. **Desktop Only:** Touch controls and mobile layouts are not implemented or tested.
