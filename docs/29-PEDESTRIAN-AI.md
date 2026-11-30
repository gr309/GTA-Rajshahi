# 29 — Pedestrian AI

## Overview

V0.7 adds pedestrian NPCs that navigate simulated sidewalk networks, react to vehicles, and perform basic road crossing.

## Architecture

```
src/npc/
├── NPC.js              — pedestrian entity: position, state, low-poly procedural mesh
├── PedestrianAI.js     — behaviour state machine per NPC
└── NPCManager.js       — spawn/update/despawn pool + NPC-NPC separation
```

## NPC Entity

Each pedestrian is a lightweight procedural mesh (cylinder body + sphere head, 2 geometries) using a unique shirt color from a palette of 10 colors. No external GLB is loaded per NPC — all share geometry/material patterns to minimize draw calls.

Walking speed: `0.9–1.6 m/s` (randomized per NPC).

## PedestrianAI States

| State | Description |
|---|---|
| `IDLE` | Waits 1.5–4.5 s, then picks new destination |
| `WALKING` | Follows pedestrian graph waypoints toward destination |
| `WAITING` | Near traffic — waits until vehicle gap or timeout |
| `CROSSING_ROAD` | Active crossing phase (1–2 s) |
| `REACTING` | Startled by very close vehicle; steps sideways and pauses |
| `AVOIDING` | Short avoidance manoeuvre (transitions back to WALKING) |
| `STUCK` | No movement for > 4 s; replans route |
| `DESPAWNING` | Marked for removal |

## Road Crossing

Pedestrians react to vehicles within **5 m** (moving, `forwardSpeed > 0.5 m/s`):
- **5–8 m**: Enter `WAITING` state; resume `WALKING` when clear or after timeout.
- **< 5 m**: Enter `REACTING`, step sideways, pause 1.5–2.5 s.

## NPCManager

- Spawns up to `maxNPCs` (default 25) pedestrians on PedestrianGraph nodes
- **NPC-NPC separation**: O(n²) pairwise check runs at 20 Hz; lightweight for ≤ 40 NPCs
- Population management at **~1 Hz**; spawn ring 15–60 m from focus entity; despawn > 85 m

> [!NOTE] NPC geometry is shared across instances using per-NPC color materials. For large pedestrian counts (> 40), consider instanced mesh batching.
