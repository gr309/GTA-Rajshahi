import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Tracks player proximity to verified Rajshahi OSM landmarks and awards
 * one-time discovery XP & Taka bonuses.
 */
export class LandmarkDiscoveryManager {
  /**
   * @param {{
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   progression: import('./ProgressionManager.js').ProgressionManager,
   *   events: import('./GameplayEvents.js').GameplayEvents,
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.economy = deps.economy;
    this.progression = deps.progression;
    this.events = deps.events;
    this.landmarks = [];
    this.discoveryRadius = 38;
    this._checkTimer = 0;
  }

  setLandmarks(landmarks = []) {
    this.landmarks = landmarks;
  }

  update(dt, playerPos) {
    if (!playerPos || this.landmarks.length === 0) return;
    this._checkTimer += dt;
    if (this._checkTimer < 0.5) return;
    this._checkTimer = 0;

    for (const lm of this.landmarks) {
      if (this.state.discoveredLandmarks.includes(lm.id)) continue;
      const dist = Math.hypot(lm.x - playerPos.x, lm.z - playerPos.z);
      if (dist <= this.discoveryRadius) {
        this.discover(lm);
      }
    }
  }

  discover(lm) {
    if (!lm?.id || this.state.discoveredLandmarks.includes(lm.id)) return false;
    this.state.discoveredLandmarks.push(lm.id);
    this.economy?.addMoney(50, `landmark:${lm.id}`);
    this.progression?.addExperience(30);
    this.events?.emit(GAMEPLAY_EVENTS.LANDMARK_DISCOVERED, {
      landmark: lm,
      totalDiscovered: this.state.discoveredLandmarks.length,
      totalAvailable: this.landmarks.length,
    });
    return true;
  }
}
