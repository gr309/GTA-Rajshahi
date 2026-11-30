# 39 — Dialogue System

## Architecture

- `src/dialogue/DialogueRegistry.js`: Loads dialogue trees from `/gameplay/dialogues/chapter-01-dialogues.json`.
- `src/dialogue/DialogueManager.js`: Manages active dialogue tree, current node ID, choice selection (`selectChoice(idx)`), leaf continuation (`continue()`), and emits `DIALOGUE_STARTED` / `DIALOGUE_COMPLETED`.
- `src/ui/DialoguePanel.js`: Renders speaker name, text, numbered response buttons, Continue/Close controls, disables movement/driving inputs while open, and enforces a `120 ms` open cooldown to prevent held-key advancement.

## Adding a Dialogue Tree

Add an entry to `public/gameplay/dialogues/chapter-01-dialogues.json` with `id`, `speaker`, `startNode`, and `nodes` (`text`, `choices: [{ label, next }]`, and `"action": "COMPLETE_DIALOGUE"` on terminal completion nodes).
