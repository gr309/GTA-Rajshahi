/**
 * Canonical application lifecycle states for Project Padma V0.12.
 */
export const APP_STATES = {
  BOOTING: 'BOOTING',
  MAIN_MENU: 'MAIN_MENU',
  LOADING: 'LOADING',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  DEFEATED: 'DEFEATED',
  RETURNING_TO_MENU: 'RETURNING_TO_MENU',
  ERROR: 'ERROR',
};

/**
 * Valid state transition table preventing invalid lifecycle jumps.
 */
export const VALID_APP_TRANSITIONS = {
  [APP_STATES.BOOTING]: [APP_STATES.MAIN_MENU, APP_STATES.LOADING, APP_STATES.ERROR],
  [APP_STATES.MAIN_MENU]: [APP_STATES.LOADING, APP_STATES.ERROR],
  [APP_STATES.LOADING]: [APP_STATES.PLAYING, APP_STATES.MAIN_MENU, APP_STATES.ERROR],
  [APP_STATES.PLAYING]: [
    APP_STATES.PAUSED,
    APP_STATES.DEFEATED,
    APP_STATES.LOADING,
    APP_STATES.RETURNING_TO_MENU,
    APP_STATES.ERROR,
  ],
  [APP_STATES.PAUSED]: [
    APP_STATES.PLAYING,
    APP_STATES.LOADING,
    APP_STATES.RETURNING_TO_MENU,
    APP_STATES.ERROR,
  ],
  [APP_STATES.DEFEATED]: [
    APP_STATES.PLAYING,
    APP_STATES.RETURNING_TO_MENU,
    APP_STATES.LOADING,
    APP_STATES.ERROR,
  ],
  [APP_STATES.RETURNING_TO_MENU]: [APP_STATES.MAIN_MENU, APP_STATES.ERROR],
  [APP_STATES.ERROR]: [APP_STATES.MAIN_MENU, APP_STATES.LOADING],
};

/**
 * @param {string} fromState
 * @param {string} toState
 * @returns {boolean}
 */
export function canTransitionAppState(fromState, toState) {
  if (fromState === toState) return true;
  const allowed = VALID_APP_TRANSITIONS[fromState];
  return Array.isArray(allowed) && allowed.includes(toState);
}
