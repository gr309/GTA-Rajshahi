import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Pause-aware 24-hour world clock and day-night lighting/population schedule controller.
 * Default speed: 1.0 in-game minute per real second (24 real minutes = 1 full day).
 */
export class TimeOfDayManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents | null} [events=null]
   * @param {{ minutesPerRealSecond?: number }} [opts]
   */
  constructor(gameState, events = null, opts = {}) {
    this.state = gameState;
    this.events = events;
    this.minutesPerRealSecond = opts.minutesPerRealSecond ?? 1.0;
    this._lastPeriod = this.getPeriod();
  }

  get timeMinutes() {
    return this.state.worldState?.timeMinutes ?? 510;
  }

  get dayCount() {
    return this.state.worldState?.dayCount ?? 1;
  }

  get hour() {
    return Math.floor(this.timeMinutes / 60) % 24;
  }

  get minute() {
    return Math.floor(this.timeMinutes % 60);
  }

  getPeriod() {
    const h = this.hour;
    if (h >= 5 && h < 7) return 'DAWN';
    if (h >= 7 && h < 17) return 'DAY';
    if (h >= 17 && h < 19) return 'DUSK';
    return 'NIGHT';
  }

  getFormattedTime() {
    const h24 = this.hour;
    const m = this.minute;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  setTime(hour, minute = 0) {
    if (!this.state.worldState) this.state.worldState = { timeMinutes: 510, dayCount: 1, weatherId: 'CLEAR' };
    this.state.worldState.timeMinutes = ((hour % 24 + 24) % 24) * 60 + Math.max(0, Math.min(59, minute));
    this._emitIfPeriodChanged(true);
  }

  update(dt) {
    if (!this.state.worldState) return;
    let next = this.state.worldState.timeMinutes + dt * this.minutesPerRealSecond;
    if (next >= 1440) {
      next -= 1440;
      this.state.worldState.dayCount += 1;
    }
    this.state.worldState.timeMinutes = next;
    this._emitIfPeriodChanged(false);
  }

  _emitIfPeriodChanged(force = false) {
    const period = this.getPeriod();
    if (force || period !== this._lastPeriod) {
      this._lastPeriod = period;
      this.events?.emit(GAMEPLAY_EVENTS.TIME_OF_DAY_CHANGED, {
        timeMinutes: this.timeMinutes,
        hour: this.hour,
        dayCount: this.dayCount,
        period,
        formatted: this.getFormattedTime(),
      });
    }
  }

  /** Traffic & pedestrian schedule multiplier based on Rajshahi daily activity. */
  getPopulationScale() {
    const h = this.hour;
    if (h >= 8 && h < 20) return 1.0;
    if ((h >= 6 && h < 8) || (h >= 20 && h < 22)) return 0.7;
    return 0.35;
  }

  /** Normalized lighting parameters for World.js sky/sun/fog. */
  getLightingState() {
    const t = this.timeMinutes / 60; // 0..24
    // Sun arc: 6am rise -> 12pm zenith -> 6pm set
    const dayAngle = ((t - 6) / 12) * Math.PI;
    const sunHeight = Math.sin(dayAngle); // +1 noon, 0 horizon, -1 midnight
    const daylight = Math.max(0, Math.min(1, (sunHeight + 0.15) / 1.15));

    return {
      daylight,
      sunElevation: sunHeight,
      sunIntensity: 0.2 + daylight * 2.15,
      hemiIntensity: 0.35 + daylight * 0.85,
      skyHex: daylight > 0.55 ? 0x7ec8f2 : daylight > 0.2 ? 0xe08d58 : 0x101c2e,
      fogHex: daylight > 0.55 ? 0xcfe8f6 : daylight > 0.2 ? 0xd99b72 : 0x162236,
      sunHex: daylight > 0.55 ? 0xfff2d6 : daylight > 0.2 ? 0xffa45b : 0x6b86b8,
    };
  }
}
