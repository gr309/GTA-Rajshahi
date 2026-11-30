# 61 — Input and Key Bindings (V0.12)

## Action-Based Input (`src/input/InputBindings.js`, `src/input/InputManager.js`)
Named actions (`moveForward`, `moveBackward`, `moveLeft`, `moveRight`, `sprint`, `jump`, `interact`, `vehicleToggle`, `accelerate`, `brake`, `steerLeft`, `steerRight`, `handbrake`, `cameraCycle`, `attack`, `aim`, `reload`, `equip1`–`3`, `equipCycle`, `inventory`, `jobs`, `journal`, `map`, `pause`, `horn`) preserve all existing default controls while allowing live rebinding.

- **Conflict Detection:** `InputBindings.findConflict(action, code)` prevents binding incompatible actions to the same key while permitting mutually exclusive on-foot/driving pairs (e.g., `W` for `moveForward` and `accelerate`).
- **Camera Sensitivity & Invert Y:** Applied in `InputManager.consumeMouseDelta()` from `SettingsManager`.
- **UI (`src/ui/ControlsPanel.js`):** Interactive click-to-rebind list with conflict feedback and Reset to Defaults.
