import { POLICE_CONFIG } from '../config/police.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Coordinates police unit allocation and response spawning based on wanted level,
 * respecting maximum response caps and clear road spawn validation.
 */
export class PoliceDispatchManager {
  /**
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   * @param {import('../law/WantedManager.js').WantedManager} wanted
   */
  constructor(events, wanted) {
    this.events = events;
    this.wanted = wanted;
  }

  /**
   * Evaluate how many response units are desired for the current wanted level
   * and assign/spawn units up to the cap.
   */
  evaluateDispatch(units, playerPos, spawnPursuitVehicleFn) {
    const lvl = this.wanted.wantedLevel;
    if (lvl <= 0) return;

    const maxResponse = POLICE_CONFIG.maxResponseUnitsByLevel[lvl] ?? 1;
    const activeResponders = units.filter(
      (u) => u.unitType !== 'FOOT_OFFICER' || Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z) < 60
    );

    if (activeResponders.length < maxResponse && spawnPursuitVehicleFn) {
      const needed = maxResponse - activeResponders.length;
      for (let i = 0; i < needed; i += 1) {
        const spawned = spawnPursuitVehicleFn(playerPos);
        if (spawned) {
          this.events.emit(GAMEPLAY_EVENTS.POLICE_DISPATCHED, {
            unitId: spawned.id,
            wantedLevel: lvl,
          });
        }
      }
    }
  }
}
