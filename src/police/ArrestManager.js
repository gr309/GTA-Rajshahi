import { POLICE_CONFIG } from '../config/police.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Handles police warning, player surrender, arrest eligibility, fine deduction,
 * and safe respawn at the active map's fictional police station.
 */
export class ArrestManager {
  /**
   * @param {{
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   economy: import('../economy/EconomyManager.js').EconomyManager,
   *   wanted: import('../law/WantedManager.js').WantedManager
   * }} deps
   */
  constructor(deps) {
    this.state = deps.gameState;
    this.events = deps.events;
    this.economy = deps.economy;
    this.wanted = deps.wanted;

    this.arrestState = 'NONE'; // 'NONE' | 'WARNING' | 'SURRENDER_AVAILABLE' | 'ARRESTED'
    this.warningTimer = 0;
    this.lastArrestSummary = null;
    this._processingArrest = false;

    /** @type {((summary: object) => void) | null} */
    this.onPlayerArrested = null;
  }

  reset() {
    this.arrestState = 'NONE';
    this.warningTimer = 0;
    this._processingArrest = false;
  }

  /**
   * Evaluate proximity of police units to player for warning / surrender / arrest.
   */
  update(dt, units, playerPos, playerSpeedMs) {
    if (this.wanted.wantedLevel <= 0) {
      this.arrestState = 'NONE';
      this.warningTimer = 0;
      return;
    }
    if (this._processingArrest) return;

    let closestLosUnit = null;
    let closestDist = Infinity;
    for (const u of units) {
      if (!u.hasLineOfSight) continue;
      const d = Math.hypot(u.position.x - playerPos.x, u.position.z - playerPos.z);
      if (d < closestDist) {
        closestDist = d;
        closestLosUnit = u;
      }
    }

    const inArrestRange = closestLosUnit && closestDist <= POLICE_CONFIG.arrest.radiusM + 1.2;
    const isSlow = playerSpeedMs <= POLICE_CONFIG.arrest.maxPlayerSpeedMs;

    if (!inArrestRange) {
      if (this.arrestState === 'WARNING' || this.arrestState === 'SURRENDER_AVAILABLE') {
        this.arrestState = 'NONE';
        this.warningTimer = 0;
      }
      return;
    }

    // Level 1: Issue warning + allow surrender before escalating/arresting
    if (this.wanted.wantedLevel === 1 && this.arrestState === 'NONE') {
      this.arrestState = 'WARNING';
      this.warningTimer = POLICE_CONFIG.timers.warningGraceSec;
      this.events.emit(GAMEPLAY_EVENTS.PLAYER_WARNED, {
        unitId: closestLosUnit.id,
        level: this.wanted.wantedLevel,
      });
      return;
    }

    if (this.arrestState === 'WARNING') {
      this.arrestState = 'SURRENDER_AVAILABLE';
    }

    if (this.arrestState === 'SURRENDER_AVAILABLE') {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0 && isSlow) {
        this.executeArrest('Failed to comply with warning');
      }
      return;
    }

    // Wanted >= 2: arrest immediately when close, visible, and stationary/slow
    if (isSlow && closestDist <= POLICE_CONFIG.arrest.radiusM + 1.0) {
      this.executeArrest('Apprehended by police');
    }
  }

  /** Player chooses to surrender via contextual interaction. */
  surrender() {
    if (this.wanted.wantedLevel <= 0 || this._processingArrest) return false;
    this.events.emit(GAMEPLAY_EVENTS.PLAYER_SURRENDERED, { level: this.wanted.wantedLevel });
    return this.executeArrest('Surrendered to police');
  }

  /**
   * Execute arrest once, deduct affordable fine without debt/negative balance,
   * clear wanted state, and invoke release handler.
   */
  executeArrest(reason = 'Arrested') {
    if (this._processingArrest || this.wanted.wantedLevel <= 0) return false;
    this._processingArrest = true;
    this.arrestState = 'ARRESTED';

    const lvl = this.wanted.wantedLevel;
    const configuredFine = POLICE_CONFIG.finesByLevel[lvl] ?? 50;
    const currentBalance = this.economy.getBalance();
    const paidFine = Math.min(currentBalance, configuredFine);

    if (paidFine > 0) {
      const res = this.economy.spendMoney(
        paidFine,
        `Law enforcement fine (Level ${lvl})`,
        'SERVICE_FEE',
        `arrest_${this.state.law.arrestCount + 1}`
      );
      if (res.ok) {
        this.state.law.totalFinesPaid += paidFine;
        this.events.emit(GAMEPLAY_EVENTS.FINE_PAID, { amount: paidFine, configuredFine, level: lvl });
      }
    }

    this.state.law.arrestCount += 1;
    const summary = {
      reason,
      wantedLevel: lvl,
      configuredFine,
      paidFine,
      balanceAfter: this.economy.getBalance(),
      timestamp: Date.now(),
    };
    this.state.law.arrestHistory.push(summary);
    this.lastArrestSummary = summary;

    this.wanted.clearWanted('Player arrested');
    this.events.emit(GAMEPLAY_EVENTS.PLAYER_ARRESTED, summary);
    this.onPlayerArrested?.(summary);

    return true;
  }

  completeRelease() {
    this._processingArrest = false;
    this.arrestState = 'NONE';
    this.warningTimer = 0;
    this.events.emit(GAMEPLAY_EVENTS.PLAYER_RELEASED, this.lastArrestSummary ?? {});
  }
}
