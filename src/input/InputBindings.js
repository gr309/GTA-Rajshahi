/**
 * Action-based input bindings preserving all existing Project Padma default controls.
 * Mouse buttons are encoded as `Mouse0` (left), `Mouse1` (middle), `Mouse2` (right).
 */
export const DEFAULT_INPUT_BINDINGS = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  jump: 'Space',
  interact: 'KeyE',
  vehicleToggle: 'KeyF',
  accelerate: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  handbrake: 'Space',
  cameraCycle: 'KeyC',
  attack: 'Mouse0',
  aim: 'Mouse2',
  reload: 'KeyR',
  equip1: 'Digit1',
  equip2: 'Digit2',
  equip3: 'Digit3',
  equipCycle: 'KeyQ',
  inventory: 'KeyI',
  jobs: 'KeyJ',
  journal: 'KeyK',
  map: 'KeyM',
  progress: 'KeyP',
  pause: 'Escape',
  horn: 'KeyH',
};

export const INPUT_ACTION_LABELS = {
  moveForward: 'Move Forward',
  moveBackward: 'Move Backward',
  moveLeft: 'Move Left',
  moveRight: 'Move Right',
  sprint: 'Sprint',
  jump: 'Jump',
  interact: 'Interact / Surrender',
  vehicleToggle: 'Enter / Exit Vehicle',
  accelerate: 'Vehicle Accelerate',
  brake: 'Vehicle Brake / Reverse',
  steerLeft: 'Vehicle Steer Left',
  steerRight: 'Vehicle Steer Right',
  handbrake: 'Vehicle Handbrake',
  cameraCycle: 'Cycle Vehicle Camera',
  attack: 'Primary Action / Attack',
  aim: 'Aim / Block',
  reload: 'Reload / Reset / Recover',
  equip1: 'Equip Slot 1 (Unarmed)',
  equip2: 'Equip Slot 2 (Bamboo Staff)',
  equip3: 'Equip Slot 3 (Marker Blaster)',
  equipCycle: 'Cycle Equipment',
  inventory: 'Inventory Panel',
  jobs: 'Jobs Board',
  journal: 'Mission Journal',
  map: 'Full-Screen Map',
  progress: 'Progress & Achievements',
  pause: 'Pause / Back',
  horn: 'Vehicle Horn',
};

/**
 * Actions that are allowed to share a key because they belong to mutually exclusive contexts
 * (on-foot vs driving, or dual-purpose keys like reload/reset).
 */
const COMPATIBLE_GROUPS = [
  new Set(['moveForward', 'accelerate']),
  new Set(['moveBackward', 'brake']),
  new Set(['moveLeft', 'steerLeft']),
  new Set(['moveRight', 'steerRight']),
  new Set(['jump', 'handbrake']),
];

export class InputBindings {
  /** @param {Record<string, string>} [initial] */
  constructor(initial = {}) {
    /** @type {Record<string, string>} */
    this.bindings = { ...DEFAULT_INPUT_BINDINGS, ...initial };
  }

  /** @param {string} action */
  getCode(action) {
    return this.bindings[action] ?? DEFAULT_INPUT_BINDINGS[action] ?? null;
  }

  /**
   * Detect if `code` is already bound to an incompatible action.
   * @param {string} action
   * @param {string} code
   * @returns {string | null} conflicting action name or null
   */
  findConflict(action, code) {
    for (const [otherAction, otherCode] of Object.entries(this.bindings)) {
      if (otherAction === action || otherCode !== code) continue;
      const compatible = COMPATIBLE_GROUPS.some((g) => g.has(action) && g.has(otherAction));
      if (!compatible) return otherAction;
    }
    return null;
  }

  /**
   * Rebind `action` to `code`. Returns `{ ok, conflict }` without mutating if conflict exists
   * unless `allowSwap` is true.
   * @param {string} action
   * @param {string} code
   * @param {boolean} [allowSwap=false]
   */
  setBinding(action, code, allowSwap = false) {
    if (!(action in DEFAULT_INPUT_BINDINGS) || typeof code !== 'string' || !code) {
      return { ok: false, conflict: null, reason: 'Invalid action or key code.' };
    }
    const conflict = this.findConflict(action, code);
    if (conflict) {
      if (!allowSwap) {
        return { ok: false, conflict, reason: `Conflicts with ${INPUT_ACTION_LABELS[conflict] ?? conflict}.` };
      }
      const prev = this.bindings[action];
      this.bindings[action] = code;
      this.bindings[conflict] = prev;
      return { ok: true, conflict };
    }
    this.bindings[action] = code;
    return { ok: true, conflict: null };
  }

  resetAll() {
    this.bindings = { ...DEFAULT_INPUT_BINDINGS };
  }

  toJSON() {
    return { ...this.bindings };
  }
}

/** Human-readable display label for KeyboardEvent.code or MouseN. */
export function formatBindingCode(code) {
  if (!code) return '-';
  if (code === 'Mouse0') return 'Left Click';
  if (code === 'Mouse1') return 'Middle Click';
  if (code === 'Mouse2') return 'Right Click';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  return code;
}
