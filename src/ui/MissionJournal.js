import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';
import { MISSION_STATES } from '../missions/MissionState.js';

/**
 * Campaign & Story Mission Journal toggled via `K`.
 */
export class MissionJournal {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   missionManager: import('../missions/MissionManager.js').MissionManager,
   *   campaignManager: import('../campaign/CampaignManager.js').CampaignManager,
   *   getContext: () => any,
   *   onClose?: () => void
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this.el = document.createElement('div');
    this.el.id = 'mission-journal';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);
  }

  open() {
    this.isOpen = true;
    this.render();
    this.el.style.display = 'flex';
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  render() {
    const c = GAMEPLAY_CONFIG.currencySymbol;
    const { missionManager, campaignManager } = this.deps;
    missionManager.refreshAvailability();
    const prog = campaignManager.getChapterProgress('chapter-01');
    const active = missionManager.activeMission;

    const cards = [];
    for (const m of missionManager.missions.values()) {
      const rewardStr = [
        m.rewards.money > 0 ? `${c}${m.rewards.money}` : null,
        m.rewards.xp > 0 ? `+${m.rewards.xp} XP` : null,
      ].filter(Boolean).join(' • ') || 'Story Progress';

      let actionHtml = '';
      if (active?.id === m.id) {
        const obj = m.currentObjectiveDef?.description ?? 'In Progress';
        const timer = typeof m.remainingTimeSec === 'number' ? ` • ${Math.ceil(m.remainingTimeSec)}s left` : '';
        actionHtml = `
          <div class="gp-card-meta">Active Objective: <strong>${obj}</strong>${timer}</div>
          <div class="gp-actions">
            <button type="button" class="gp-btn gp-btn-danger" id="btn-abandon-mission">Abandon Mission</button>
          </div>
        `;
      } else if (m.state === MISSION_STATES.AVAILABLE) {
        actionHtml = `
          <div class="gp-actions" style="display:flex; gap:8px;">
            <button type="button" class="gp-btn gp-btn-primary" data-start-mission="${m.id}">Start Mission</button>
            <button type="button" class="gp-btn" style="background:rgba(56,189,248,0.2);color:#7dd3fc;" data-track-mission="${m.id}">Track on Map</button>
          </div>
        `;
      } else if (m.state === MISSION_STATES.FAILED) {
        actionHtml = `
          <div class="gp-actions">
            <button type="button" class="gp-btn gp-btn-primary" data-retry-mission="${m.id}">Retry Failed Mission</button>
          </div>
        `;
      } else if (m.state === MISSION_STATES.LOCKED) {
        const reqs = m.prerequisites.length ? `Requires: ${m.prerequisites.join(', ')}` : `Requires Lv ${m.minLevel}`;
        actionHtml = `<div class="gp-card-meta">${reqs}</div>`;
      }

      const activeCls = active?.id === m.id ? 'gp-card-active' : '';
      cards.push(`
        <div class="gp-card ${activeCls}">
          <div class="gp-card-head">
            <span class="gp-card-title">${m.id} — ${m.title}</span>
            <span class="gp-badge">${m.state}</span>
          </div>
          <div class="gp-card-sub">${m.description}</div>
          <div class="gp-card-meta">Contact: ${m.giver.toUpperCase()} &bull; Reward: ${rewardStr}</div>
          ${actionHtml}
        </div>
      `);
    }

    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2>${prog.title}</h2>
            <div class="gp-modal-sub">Campaign Progress: <strong>${prog.completed}/${prog.total} (${prog.percent}%)</strong>${prog.isComplete ? ' &bull; CHAPTER COMPLETE!' : ''}</div>
          </div>
          <button type="button" class="gp-close-btn" id="btn-close-journal">&times;</button>
        </div>
        <div class="gp-modal-body">${cards.join('')}</div>
        <div class="gp-modal-footer">Press <kbd>K</kbd> or <kbd>Esc</kbd> to close</div>
      </div>
    `;

    this.el.querySelector('#btn-close-journal')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-abandon-mission')?.addEventListener('click', () => {
      missionManager.failActiveMission('Abandoned by player');
      this.render();
    });
    this.el.querySelectorAll('[data-start-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-start-mission');
        const res = missionManager.startMission(id, this.deps.getContext?.() ?? {});
        if (res.ok) this.close();
      });
    });
    this.el.querySelectorAll('[data-retry-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-retry-mission');
        const res = missionManager.restartMission(id, this.deps.getContext?.() ?? {});
        if (res.ok) this.close();
      });
    });
    this.el.querySelectorAll('[data-track-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-track-mission');
        const ctx = this.deps.getContext?.() ?? {};
        missionManager.trackMission(id, ctx.focusPos ?? null, Boolean(ctx.activeVehicle));
        this.close();
      });
    });
  }

  dispose() {
    this.el.remove();
  }
}
