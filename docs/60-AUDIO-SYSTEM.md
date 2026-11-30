# 60 — Audio System (V0.12)

## Architecture (`src/audio/`)
All audio uses procedural Web Audio synthesis (`AudioRegistry.js`, original to Project Padma — no external copyrighted assets).
- **`AudioManager.js`:** Single `AudioContext` unlocked on first user interaction, routed through 6 gain buses (`master`, `music`, `sfx`, `ambient`, `vehicle`, `ui`), with `muteAll`, `muteOnInactive`, pause/resume, concurrent source cap (`12`), and per-event cooldown rate-limiting.
- **`AmbientAudio.js`:** Filtered procedural city/wind/traffic ambience routed through `ambient` bus.
- **`VehicleAudio.js`:** Integrated with `AudioManager`'s `vehicle` bus (distinct `auto-rickshaw`, `sedan`, `motorcycle` engine profiles + horn).
- **`MusicController.js`:** Lightweight procedural background controller (`menu`, `exploration`, `mission`, `pursuit`) routed through `music` bus.
- **Gameplay SFX:** Subscribed to `GameplayEvents` (jobs, missions, money, shops, inventory, health/healing, combat, wanted/arrest, defeat/respawn, vehicle enter/exit/damage/repair) and unsubscribed on `dispose()`.
