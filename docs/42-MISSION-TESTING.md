# 42 — Mission Testing & Verification

## Automated Tests (`tests/missions.test.js`)

All 80 automated tests (`npm test`) pass, including 4 new Chapter 1 integration tests covering:
- JSON definition counts (`10` missions, `5` characters, `6` dialogues).
- Prerequisite enforcement (`LOCKED` -> `AVAILABLE`), single-active-mission guard, dialogue branching, and duplicate completion block.
- Timed mission failure (`M05` timer expiration), `restartMission()` checkpoint cleanup (`delivery_package` removed, zero reward exploit), and map-switch history preservation.
- Full Chapter 1 playthrough (`M01`–`M10` end-to-end) verifying `CHAPTER_COMPLETED` and `100%` progress.

## Live Browser Verification (`verify_v09_live.py`)

Verified in headless Chromium WebGL (`0` console/page errors):
- Opened `MissionJournal` via `K`, started `M01` via `E` near Rafiq, completed `DialoguePanel` branching via button clicks (`+20 XP`, `M02` unlocked).
- Verified `M02`–`M10`, intentional `M05` timeout failure + retry, `M09` delta earnings, and `10/10 (100%)` Chapter 1 completion (`verify_v09_live.py` used direct position/event stepping after `M01` UI verification).
