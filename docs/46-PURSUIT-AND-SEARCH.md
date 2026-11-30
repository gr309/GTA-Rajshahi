# 46 — Pursuit, Search and Roadblocks

## Detection & Search (`src/police/PoliceManager.js`, `src/law/WantedManager.js`)

- Line of sight is evaluated via `PhysicsWorld.raycastStatic` up to `38 m`.
- When all units lose line of sight, `WantedManager` enters `SEARCHING` (`18 s` timer) and units patrol around `lastKnownPos`.
- If unspotted, `cooldownTimer` (`16 s` per level) decays stars cleanly; timers pause when the game is paused.

## Temporary Roadblocks (`src/police/RoadblockManager.js`)

At wanted level `>= 3`, up to `2` procedural barrier roadblocks spawn on road segments ahead, register static colliders + minimap squares (`#f97316`), and clean up automatically when wanted clears or maps switch.
