# 33 — Job System

## Architecture (`src/jobs/`)

- `Job.js`: Contract model and states (`AVAILABLE`, `ACCEPTED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`).
- `JobRegistry.js`: Configurable job definitions (`GAMEPLAY_CONFIG.jobs.types`).
- `JobGenerator.js`: Uses `RoadGraph`, `PedestrianGraph`, and `RoutePlanner` to generate verified reachable `(pickup, destination)` pairs inside map bounds and outside buildings, computing distance-scaled rewards.
- `JobManager.js`: Enforces one active job at a time, places `JOB_PROVIDER` kiosks on valid pedestrian nodes, pays rewards once via `EconomyManager.rewardJob()`, and cancels active jobs cleanly on map switch.

## Supported Job Types

1. **Auto-Rickshaw & Taxi Transportation (`src/jobs/types/TransportJob.js`):**
   - Shared passenger transport controller parameterized by `requiredVehicleType` (`auto-rickshaw` or `sedan`).
   - Spawns a dedicated passenger `NPC` outside `NPCManager`'s despawn pool, waits for the eligible vehicle to stop (`<= 1.6 m/s`) within `6.5 m`, boards the passenger, switches waypoint to destination, drops off within `5.5 m`, pays fare, and disposes the NPC.
2. **Food & Parcel Delivery (`src/jobs/types/DeliveryJob.js`):**
   - Shared 2-stage collection/handover controller using `InventoryManager` (`delivery_package`), duplicate-collection prevention, optional countdown timer (`timeLimitSec`), and recipient `E` interaction.
3. **On-Foot Courier (`src/jobs/types/CourierJob.js`):**
   - Reuses `DeliveryJobController` with `PedestrianGraph` routing and `document_envelope` so players can earn money without a vehicle.
