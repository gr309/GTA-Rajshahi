# 56 — Application Lifecycle and Session Management (V0.12)

## Overview
V0.12 separates top-level application lifecycle from the 3D world simulation using `src/app/ApplicationState.js`, `src/app/Application.js`, and `src/app/SessionManager.js`.

## Application States (`APP_STATES`)
- `BOOTING`: Initial asset/config/registry loading before Main Menu.
- `MAIN_MENU`: Lightweight menu backdrop (`world` is not ticking simulation updates).
- `LOADING`: Staged world, navigation, population, or save restoration (`LoadingScreen`).
- `PLAYING`: Active gameplay simulation, HUD, audio, and autosave timer.
- `PAUSED`: Simulation, timers, stamina, wanted cooldown, and audio paused; UI modals remain interactive.
- `DEFEATED`: Incapacitated state awaiting clinic respawn (`DefeatPanel`).
- `RETURNING_TO_MENU`: Disposing world geometry, NPCs, vehicles, police units, audio, and event subscriptions.
- `ERROR`: Recoverable error display in `LoadingScreen`.

Valid transitions are enforced by `canTransitionAppState(from, to)` in `src/app/ApplicationState.js`.

## Browser Visibility & Focus
`Application.bindBrowserEvents()` listens to `visibilitychange`, `blur`, and `focus`:
- On tab hide/blur: clears held keyboard/mouse inputs (`InputManager.clear()`), mutes audio when `muteOnInactive` is enabled, and pauses active gameplay (`Game.pauseGame()`).
- On tab focus/restore: clears inactive mute and preserves `PAUSED` state until the user clicks Resume.

## Session Disposal (`SessionManager.returnToMainMenu()`)
Returning to the Main Menu triggers an optional autosave (if healthy & enabled) and disposes `World`, `PopulationManager`, `VehicleManager`, `PoliceManager`, `HostileNPCController`, `StoryCharacterManager`, `InteractionManager`, `AmbientAudio`, and `VehicleAudio`, preventing duplicate game loops or continuous memory growth across multiple sessions.
