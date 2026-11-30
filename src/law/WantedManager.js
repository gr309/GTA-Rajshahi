import { POLICE_CONFIG } from '../config/police.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages wanted points (0..max), wanted star levels (0..5),
 * search state, cooldown timers, and last known player position.
 */
export class WantedManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(gameState, events) {
    this.state = gameState;
    this.events = events;

    this.responseState = 'CLEAR'; // 'CLEAR' | 'WARNED' | 'PURSUIT' | 'SEARCHING' | 'ARRESTED'
    this.confirmedDetection = false;
    this.lastKnownPos = null;
    this.lastOffence = null;
    this.activeOffences = [];

    this.searchTimer = 0;
    this.cooldownTimer = 0;
  }

  /** Restore wanted level & response state from saved law state without clearing active stars. */
  restoreState(law) {
    if (!law) return;
    this.state.law.wantedPoints = Math.max(0, Number(law.wantedPoints) || 0);
    this.state.law.wantedLevel = WantedManager.levelFromPoints(this.state.law.wantedPoints);
    if (this.state.law.wantedLevel > 0) {
      this.responseState = 'SEARCHING';
      this.searchTimer = POLICE_CONFIG.searchDurationSeconds ?? 20;
      this.cooldownTimer = POLICE_CONFIG.cooldownSecondsByLevel?.[this.state.law.wantedLevel] ?? 25;
      this.confirmedDetection = false;
    } else {
      this.responseState = 'CLEAR';
      this.searchTimer = 0;
      this.cooldownTimer = 0;
      this.confirmedDetection = false;
    }
  }

  get wantedLevel() {
    return this.state.law.wantedLevel;
  }

  get wantedPoints() {
    return this.state.law.wantedPoints;
  }

  /** Compute 0..5 star level from current points. */
  static levelFromPoints(points) {
    const thresholds = POLICE_CONFIG.wantedThresholds;
    let lvl = 0;
    for (let i = 1; i < thresholds.length; i += 1) {
      if (points >= thresholds[i]) lvl = i;
    }
    return Math.min(POLICE_CONFIG.maxWantedLevel, lvl);
  }

  /**
   * Add wanted points from a reported/detected offence.
   * @param {object} incident
   */
  addWantedPoints(points, incident = null) {
    if (!Number.isFinite(points) || points <= 0) return this.wantedLevel;
    const prevLevel = this.wantedLevel;
    const nextPoints = Math.min(POLICE_CONFIG.maxWantedPoints, Math.max(0, this.state.law.wantedPoints + Math.round(points)));
    this.state.law.wantedPoints = nextPoints;

    const nextLevel = WantedManager.levelFromPoints(nextPoints);
    this.state.law.wantedLevel = nextLevel;

    if (incident) {
      this.lastOffence = incident;
      this.activeOffences.push(incident);
      if (this.activeOffences.length > 15) this.activeOffences.shift();
      if (incident.position) {
        this.lastKnownPos = { x: incident.position.x, z: incident.position.z };
      }
    }

    this.cooldownTimer = POLICE_CONFIG.timers.cooldownPerLevelSec;
    if (nextLevel > 0) {
      this.confirmedDetection = true;
      this.searchTimer = 0;
      if (this.responseState === 'CLEAR' || this.responseState === 'SEARCHING') {
        this.responseState = nextLevel === 1 && prevLevel === 0 ? 'WARNED' : 'PURSUIT';
        if (this.responseState === 'PURSUIT') {
          this.events.emit(GAMEPLAY_EVENTS.POLICE_PURSUIT_STARTED, { level: nextLevel });
        }
      }
    }

    if (nextLevel !== prevLevel) {
      this.events.emit(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, {
        prevLevel,
        level: nextLevel,
        points: nextPoints,
      });
    }
    return nextLevel;
  }

  /** Directly set wanted level (used by dev tools & tests). */
  setWantedLevel(level) {
    const clamped = Math.max(0, Math.min(POLICE_CONFIG.maxWantedLevel, Math.round(level)));
    if (clamped === 0) {
      this.clearWanted('Manual clear');
      return 0;
    }
    const prevLevel = this.wantedLevel;
    const pts = POLICE_CONFIG.wantedThresholds[clamped] ?? 10;
    this.state.law.wantedPoints = pts;
    this.state.law.wantedLevel = clamped;
    this.confirmedDetection = true;
    this.responseState = clamped === 1 ? 'WARNED' : 'PURSUIT';
    this.cooldownTimer = POLICE_CONFIG.timers.cooldownPerLevelSec;
    this.searchTimer = 0;

    if (clamped !== prevLevel) {
      this.events.emit(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, {
        prevLevel,
        level: clamped,
        points: pts,
      });
    }
    return clamped;
  }

  /** Called by police AI when player is visually spotted. */
  reportConfirmedSighting(pos) {
    if (this.wantedLevel <= 0) return;
    const wasSearching = this.responseState === 'SEARCHING';
    this.confirmedDetection = true;
    this.lastKnownPos = { x: pos.x, z: pos.z };
    this.searchTimer = 0;
    this.cooldownTimer = POLICE_CONFIG.timers.cooldownPerLevelSec;

    if (wasSearching || this.responseState === 'CLEAR') {
      this.responseState = 'PURSUIT';
      this.events.emit(GAMEPLAY_EVENTS.POLICE_PURSUIT_STARTED, { level: this.wantedLevel });
    }
  }

  /** Called when no police unit has line of sight to player. */
  reportContactLost() {
    if (this.wantedLevel <= 0 || !this.confirmedDetection) return;
    this.confirmedDetection = false;
    if (this.responseState === 'PURSUIT' || this.responseState === 'WARNED') {
      this.responseState = 'SEARCHING';
      this.searchTimer = POLICE_CONFIG.timers.searchDurationSec;
      this.events.emit(GAMEPLAY_EVENTS.POLICE_CONTACT_LOST, { lastKnownPos: this.lastKnownPos });
      this.events.emit(GAMEPLAY_EVENTS.POLICE_SEARCH_STARTED, {
        duration: this.searchTimer,
        lastKnownPos: this.lastKnownPos,
      });
    }
  }

  /** Step search & cooldown timers (only when simulation is unpaused). */
  update(dt) {
    if (this.wantedLevel <= 0) return;

    if (this.responseState === 'SEARCHING') {
      this.searchTimer = Math.max(0, this.searchTimer - dt);
      if (this.searchTimer === 0) {
        this.events.emit(GAMEPLAY_EVENTS.POLICE_SEARCH_ENDED, { level: this.wantedLevel });
        this.clearWanted('Escaped police search');
        return;
      }
    }

    if (!this.confirmedDetection) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      if (this.cooldownTimer === 0) {
        const nextLvl = this.wantedLevel - 1;
        if (nextLvl <= 0) {
          this.clearWanted('Wanted cooldown expired');
        } else {
          const prevLevel = this.wantedLevel;
          this.state.law.wantedLevel = nextLvl;
          this.state.law.wantedPoints = POLICE_CONFIG.wantedThresholds[nextLvl];
          this.cooldownTimer = POLICE_CONFIG.timers.cooldownPerLevelSec;
          this.events.emit(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, {
            prevLevel,
            level: nextLvl,
            points: this.state.law.wantedPoints,
          });
        }
      }
    }
  }

  clearWanted(reason = 'Cleared') {
    const prevLevel = this.wantedLevel;
    this.state.law.wantedPoints = 0;
    this.state.law.wantedLevel = 0;
    this.responseState = 'CLEAR';
    this.confirmedDetection = false;
    this.searchTimer = 0;
    this.cooldownTimer = 0;
    this.activeOffences = [];
    this.lastKnownPos = null;

    if (prevLevel > 0) {
      this.events.emit(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, { prevLevel, level: 0, points: 0 });
      this.events.emit(GAMEPLAY_EVENTS.WANTED_CLEARED, { reason });
    }
  }
}
