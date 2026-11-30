# 47 — Arrest and Consequences

## Arrest Lifecycle (`src/police/ArrestManager.js`, `src/ui/ArrestPanel.js`)

- **Warning & Surrender:** At Level 1 within `3.4 m`, police issue a `PLAYER_WARNED` grace window (`6 s`) allowing the player to press **`E`** to surrender.
- **Fine & Release:** `executeArrest()` guards against duplicate execution, deducts `min(balance, configuredFine)` via `EconomyManager.spendMoney()` (preventing negative balances or debt), logs `arrestHistory`, clears wanted status, and releases the player at the map's fictional civic post (`Shaheb Bazar Fictional Civic Post` / `Padma Para Fictional Outpost`).
- **Job & Mission Integration:** `JobManager` fails active jobs on `PLAYER_ARRESTED` (cleaning passengers/items); `MissionManager` supports `failOnArrest` and `maxWantedLevel` (used by optional side mission `P02 — Under Pressure`).
