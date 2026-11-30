import { ACHIEVEMENT_DEFS } from '../gameplay/AchievementManager.js';

/**
 * Tabbed Progress, Landmarks, World Status, and Achievements modal ([P]).
 */
export class ProgressPanel {
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this._tab = 'achievements';

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'progress-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="gp-modal-card" style="max-width: 640px;">
        <div class="gp-modal-header">
          <div>
            <h2>City Progress &amp; Achievements</h2>
            <p class="gp-modal-sub" id="prog-sub">Rajshahi Exploration &amp; Statistics</p>
          </div>
          <button type="button" class="gp-close-btn" id="btn-prog-close">&times;</button>
        </div>
        <div class="gp-tabs">
          <button type="button" class="gp-tab active" data-tab="achievements">Achievements</button>
          <button type="button" class="gp-tab" data-tab="landmarks">Landmarks</button>
          <button type="button" class="gp-tab" data-tab="stats">Statistics</button>
        </div>
        <div id="prog-body" class="gp-list"></div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._subEl = /** @type {HTMLElement} */ (this.el.querySelector('#prog-sub'));
    this._bodyEl = /** @type {HTMLElement} */ (this.el.querySelector('#prog-body'));
    this.el.querySelector('#btn-prog-close').addEventListener('click', () => this.close());
    this.el.querySelectorAll('.gp-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._tab = btn.getAttribute('data-tab') || 'achievements';
        this.el.querySelectorAll('.gp-tab').forEach((b) => b.classList.toggle('active', b === btn));
        this.render();
      });
    });
  }

  open() {
    this.isOpen = true;
    this.el.style.display = 'flex';
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  render() {
    const gs = this.deps.gameState;
    const tod = this.deps.timeOfDay;
    const weather = this.deps.weather;
    const lms = this.deps.landmarkDiscovery?.landmarks ?? [];
    this._subEl.textContent = `Day ${tod?.dayCount ?? 1} • ${tod?.getFormattedTime?.() ?? '08:30 AM'} • ${weather?.currentWeather?.label ?? 'Clear'}`;
    this._bodyEl.innerHTML = '';

    if (this._tab === 'achievements') {
      for (const a of ACHIEVEMENT_DEFS) {
        const done = gs.achievements.includes(a.id);
        const row = document.createElement('div');
        row.className = 'gp-row';
        row.innerHTML = `
          <div class="gp-row-info">
            <strong>${done ? '✓ ' : ''}${a.title}</strong>
            <span>${a.desc} (+${a.xp} XP)</span>
          </div>
          <div class="gp-row-actions"><span>${done ? 'Unlocked' : 'Locked'}</span></div>
        `;
        this._bodyEl.appendChild(row);
      }
      return;
    }

    if (this._tab === 'landmarks') {
      if (lms.length === 0) {
        this._bodyEl.innerHTML = '<div class="gp-row"><div class="gp-row-info"><strong>No verified landmarks on this map</strong></div></div>';
        return;
      }
      for (const lm of lms.slice(0, 30)) {
        const found = gs.discoveredLandmarks.includes(lm.id);
        const row = document.createElement('div');
        row.className = 'gp-row';
        row.innerHTML = `
          <div class="gp-row-info">
            <strong>${found ? '✓ ' : ''}${lm.name}</strong>
            <span>${lm.category} • (${Math.round(lm.x)}, ${Math.round(lm.z)})</span>
          </div>
          <div class="gp-row-actions"><span>${found ? 'Discovered' : 'Undiscovered'}</span></div>
        `;
        this._bodyEl.appendChild(row);
      }
      return;
    }

    const st = gs.stats;
    const rows = [
      ['Distance Travelled', `${Math.round(st.distanceTravelled)} m`],
      ['Jobs Completed', String(st.jobsCompleted)],
      ['Missions Completed', `${gs.campaign.completedMissionIds.length} / 10`],
      ['Landmarks Discovered', `${gs.discoveredLandmarks.length} / ${lms.length}`],
      ['Achievements Unlocked', `${gs.achievements.length} / ${ACHIEVEMENT_DEFS.length}`],
      ['Vehicles Owned', String(gs.garage.ownedVehicles.length)],
      ['Total Earnings', `৳${st.totalEarnings}`],
      ['Total Spent', `৳${st.totalSpent}`],
      ['Playtime', `${Math.floor((gs.playTimeSeconds ?? 0) / 60)}m ${Math.floor((gs.playTimeSeconds ?? 0) % 60)}s`],
    ];
    for (const [k, v] of rows) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.innerHTML = `<div class="gp-row-info"><strong>${k}</strong></div><div class="gp-row-actions"><strong>${v}</strong></div>`;
      this._bodyEl.appendChild(row);
    }
  }

  dispose() {
    this.el.remove();
  }
}
