# 36 — Player Progression

## Architecture (`src/gameplay/ProgressionManager.js`)

- Tracks `experience`, `level`, `completedJobIds`, and gameplay statistics (`jobsCompleted`, `jobsCancelled`, `jobsFailed`, `totalEarnings`, `totalSpent`, `distanceTravelled`, `passengerTripsCompleted`, `deliveriesCompleted`, `courierCompleted`) in `GameState`.
- Subscribes to `JOB_COMPLETED`, `JOB_CANCELLED`, and `JOB_FAILED` via `GameplayEvents`.
- Level formula: `level = min(50, 1 + floor(experience / 100))`, emitting `PLAYER_LEVEL_CHANGED` on level up and displaying a toast via `NotificationManager`.
- Job definitions support `minLevel` gating in `GAMEPLAY_CONFIG.jobs.types` and `JobPanel`.
- Economy, inventory, XP, and level are preserved across map switches (`Shaheb Bazar` ↔ `Padma Para`).
