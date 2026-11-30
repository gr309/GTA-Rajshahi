import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Displays non-blocking gameplay notifications for job updates, rewards, purchases, and level ups.
 */
export class NotificationManager {
  /**
   * @param {HTMLElement} root
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(root, events) {
    this.root = root;
    this.events = events;
    this._unsubs = [];

    this.el = document.createElement('div');
    this.el.id = 'gameplay-notifications';
    this.el.className = 'gameplay-notifications';
    this.root.appendChild(this.el);

    this._bindEvents();
  }

  _bindEvents() {
    const c = GAMEPLAY_CONFIG.currencySymbol;
    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.JOB_ACCEPTED, ({ job }) => {
        this.show(`Accepted: ${job.title}`, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.OBJECTIVE_COMPLETED, ({ note }) => {
        if (note) this.show(note, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.JOB_COMPLETED, ({ job, reward }) => {
        this.show(`Completed ${job.title}! +${c}${reward} (+${job.xpReward} XP)`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.JOB_CANCELLED, ({ job }) => {
        this.show(`Cancelled: ${job.title}`, 'warn');
      }),
      this.events.on(GAMEPLAY_EVENTS.JOB_FAILED, ({ job, reason }) => {
        this.show(`Failed ${job.title}: ${reason}`, 'error');
      }),
      this.events.on(GAMEPLAY_EVENTS.SHOP_PURCHASED, ({ itemName, quantity, totalCost }) => {
        this.show(`Purchased ${quantity}x ${itemName} (-${c}${totalCost})`, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_LEVEL_CHANGED, ({ level }) => {
        this.show(`Level Up! You reached Level ${level}`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.MISSION_STARTED, ({ mission }) => {
        this.show(`Mission Started: ${mission.id} — ${mission.title}`, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.MISSION_RESTARTED, ({ mission }) => {
        this.show(`Retrying Mission: ${mission.id} — ${mission.title}`, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.MISSION_COMPLETED, ({ mission, money, xp }) => {
        const moneyTxt = money > 0 ? `+${c}${money} ` : '';
        this.show(`Mission Complete: ${mission.title}! ${moneyTxt}(+${xp} XP)`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.MISSION_FAILED, ({ mission, reason }) => {
        this.show(`Mission Failed (${mission.id}): ${reason}`, 'error');
      }),
      this.events.on(GAMEPLAY_EVENTS.CHAPTER_COMPLETED, ({ chapter }) => {
        this.show(`${chapter.title} Completed! Free-roam unlocked.`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.LANDMARK_DISCOVERED, ({ landmark }) => {
        this.show(`Discovered: ${landmark.name} (+৳50, +30 XP)`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.ACHIEVEMENT_UNLOCKED, ({ achievement }) => {
        this.show(`Achievement: ${achievement.title} (+${achievement.xp} XP)`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.WEATHER_CHANGED, ({ weather }) => {
        this.show(`Weather: ${weather.label}`, 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, ({ prevLevel, level }) => {
        if (level > prevLevel) {
          this.show(`Wanted Level Increased: ${level} Star${level > 1 ? 's' : ''}`, 'warn');
        }
      }),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_WARNED, () => {
        this.show('Police Warning: Stop and press [E] to surrender!', 'warn');
      }),
      this.events.on(GAMEPLAY_EVENTS.POLICE_SEARCH_STARTED, () => {
        this.show('Police lost sight — Searching area...', 'info');
      }),
      this.events.on(GAMEPLAY_EVENTS.WANTED_CLEARED, ({ reason }) => {
        this.show(`Wanted Cleared: ${reason}`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_ARRESTED, ({ paidFine }) => {
        this.show(`Arrested! Fine paid: ৳${paidFine}`, 'error');
      }),
      this.events.on(GAMEPLAY_EVENTS.VEHICLE_DISABLED, () => {
        this.show('Vehicle disabled! Exit [F] and repair at a service point.', 'error');
      }),
      this.events.on(GAMEPLAY_EVENTS.VEHICLE_REPAIRED, ({ cost }) => {
        this.show(`Vehicle repaired to 100% (-৳${cost})`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.MEDICAL_SERVICE_COMPLETED, ({ healed, cost }) => {
        this.show(`Treated at clinic (+${healed} HP, -৳${cost})`, 'success');
      }),
      this.events.on(GAMEPLAY_EVENTS.PLAYER_RESPAWNED, ({ paidFee }) => {
        this.show(`Respawned at medical clinic (-৳${paidFee})`, 'info');
      })
    );
  }

  /**
   * Show a temporary toast notification.
   * @param {string} message
   * @param {'info'|'success'|'warn'|'error'} [kind='info']
   */
  show(message, kind = 'info') {
    const toast = document.createElement('div');
    toast.className = `gameplay-toast gameplay-toast-${kind}`;
    toast.textContent = message;
    this.el.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    this.el.remove();
  }
}
