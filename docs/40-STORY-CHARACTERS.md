# 40 — Story Characters

## Registry (`public/gameplay/characters/characters.json` & `src/npc/StoryCharacterManager.js`)

Story characters spawn onto nearest valid `PedestrianGraph` nodes per map using persistent `NPC` meshes outside `NPCManager`'s despawn pool. InteractionManager gives `NPC` interactables higher priority (`50`) than background shop/job kiosks (`0`), and lower priority than active mission pickups/clues (`100`).

| ID | Name | Role | Associated Missions |
|---|---|---|---|
| `rafiq` | Rafiq | Transportation Operator | `M01`, `M02`, `M03` |
| `karim` | Karim | Shop Owner | `M04`, `M05`, `M06` |
| `nila` | Nila | Business Contact | `M06`, `M09`, `M10` |
| `hasan` | Hasan | Courier Coordinator | `M07` |
| `imran` | Imran | Local Contact | `M08` |
