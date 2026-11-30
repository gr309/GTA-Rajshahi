# 44 — Wanted Level System

## Architecture (`src/law/WantedManager.js`)

Supports `0–5` wanted stars (`wantedThresholds: [0, 10, 30, 60, 100, 150]`, capped at `200` points, never negative) stored in `GameState.law`.

| Level | Points | Fine | Max Response Units |
|---|---:|---:|---:|
| 1 | 10 | `৳50` | 1 |
| 2 | 30 | `৳150` | 2 |
| 3 | 60 | `৳300` | 3 |
| 4 | 100 | `৳500` | 4 |
| 5 | 150 | `৳800` | 6 |

Emits `WANTED_LEVEL_CHANGED`, `POLICE_PURSUIT_STARTED`, `POLICE_CONTACT_LOST`, `POLICE_SEARCH_STARTED`, `POLICE_SEARCH_ENDED`, and `WANTED_CLEARED`.
