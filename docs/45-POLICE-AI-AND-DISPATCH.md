# 45 — Police AI and Dispatch

## Units & AI (`src/police/PoliceUnit.js`, `PoliceVehicleAI.js`, `PolicePedestrianAI.js`, `PoliceDispatchManager.js`)

- **Ambient Patrols:** `1` `PATROL_CAR` (Sedan + red/blue roof light bar) and `2` `FOOT_OFFICER` NPCs (blue uniform) spawn per map and patrol `RoadGraph`/`PedestrianGraph`.
- **Dispatch:** `PoliceDispatchManager` allocates/spawns `PURSUIT_CAR` units on clear road segments (`28–160 m` from player) up to the wanted-level cap.
- **20 Hz AI Update:** Units transition cleanly across `PATROLLING`, `DISPATCHED`, `PURSUING`, `SEARCHING`, `APPROACHING_PLAYER`, `WARNING`, and `ARRESTING`.
