# 41 — Campaign Chapter 1: A New Beginning

Config: `public/gameplay/campaign/chapter-01.json` & `public/gameplay/missions/chapter-01-missions.json` (`src/campaign/CampaignManager.js`).

| Mission | Title | Giver | Key Mechanics | Reward |
|---|---|---|---|---|
| `M01` | Welcome to Rajshahi | Rafiq | Waypoint + branching dialogue | `+20 XP` |
| `M02` | First Ride | Rafiq | Enter Auto-Rickshaw + 2 road checkpoints + return | `৳50`, `+30 XP` |
| `M03` | First Income | Rafiq | Complete EasyBike job (`JobManager`) + report | `৳75`, `+40 XP` |
| `M04` | Lunch Break | Karim | Shop visit + dialogue + purchase food item | `+20 XP` |
| `M05` | Special Delivery | Karim | Timed (`120 s`) package collect & delivery | `৳150`, `+50 XP` |
| `M06` | A New Contact | Karim | Contact handoff to Nila + dialogue | `+30 XP` |
| `M07` | Against the Clock | Hasan | Timed (`180 s`) parallel 3-collect + 3-delivery | `৳300`, `+80 XP` |
| `M08` | The Missing Package | Imran | Parallel 3 clue investigations + recover crate + return | `৳250`, `+80 XP` |
| `M09` | Business Opportunity | Nila | Parallel 3 jobs + `৳1,500` mission earnings + Level 3 | `৳400`, `+100 XP` |
| `M10` | A New Beginning | Nila | Parallel contacts + final job + Nila finale dialogue | `৳500`, `+150 XP` |

Completing `M10` emits `CHAPTER_COMPLETED` (`+50 XP` chapter bonus) and leaves the city open for free-roam gameplay.
