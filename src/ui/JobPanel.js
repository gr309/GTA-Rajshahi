import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Interactive Job Board modal toggled via `J` or at a Job Provider kiosk (`E`).
 */
export class JobPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   jobManager: import('../jobs/JobManager.js').JobManager,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager,
   *   getContext: () => any,
   *   onClose: () => void
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this.el = document.createElement('div');
    this.el.id = 'job-panel';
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
    const { jobManager, gameState, waypointManager } = this.deps;
    const active = jobManager.activeJob;

    let bodyHtml = '';
    if (active) {
      const distText = waypointManager ? `${Math.round(waypointManager.remainingDistance)} m` : `${active.distanceM} m`;
      const timerText = typeof active.remainingTimeSec === 'number'
        ? ` &bull; Time left: <strong>${Math.ceil(active.remainingTimeSec)}s</strong>`
        : '';
      bodyHtml = `
        <div class="gp-card gp-card-active">
          <div class="gp-card-title">${active.title}</div>
          <div class="gp-card-sub">Objective: <strong>${active.currentObjective}</strong></div>
          <div class="gp-card-meta">Reward: <strong>${c}${active.reward}</strong> &bull; Remaining: <strong>${distText}</strong>${timerText}</div>
          <div class="gp-actions">
            <button type="button" class="gp-btn gp-btn-danger" id="btn-cancel-job">Cancel Active Job</button>
          </div>
        </div>
      `;
    } else {
      const jobs = jobManager.availableJobs;
      bodyHtml = jobs.length === 0
        ? `<div class="gp-empty">No contracts available right now.</div>`
        : jobs.map((j) => {
            const req = j.requiredVehicleType ? `Requires: ${j.requiredVehicleType}` : 'Any vehicle / On foot';
            const locked = gameState.level < j.minLevel;
            return `
              <div class="gp-card">
                <div class="gp-card-head">
                  <span class="gp-card-title">${j.title}</span>
                  <span class="gp-badge">${c}${j.reward}</span>
                </div>
                <div class="gp-card-sub">${j.description}</div>
                <div class="gp-card-meta">${req} &bull; ~${j.distanceM} m &bull; +${j.xpReward} XP</div>
                <div class="gp-actions">
                  <button type="button" class="gp-btn gp-btn-primary" data-accept-job="${j.id}" ${locked ? 'disabled' : ''}>
                    ${locked ? `Requires Lv ${j.minLevel}` : 'Accept Job'}
                  </button>
                </div>
              </div>
            `;
          }).join('');
    }

    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2>Jobs &amp; Contracts</h2>
            <div class="gp-modal-sub">Level ${gameState.level} (${gameState.experience} XP) &bull; Balance: ${c}${gameState.money}</div>
          </div>
          <button type="button" class="gp-close-btn" id="btn-close-jobs">&times;</button>
        </div>
        <div class="gp-modal-body">${bodyHtml}</div>
        <div class="gp-modal-footer">Press <kbd>J</kbd> or <kbd>Esc</kbd> to close</div>
      </div>
    `;

    this.el.querySelector('#btn-close-jobs')?.addEventListener('click', () => this.close());
    this.el.querySelector('#btn-cancel-job')?.addEventListener('click', () => {
      jobManager.cancelActiveJob('Cancelled by player');
      this.render();
    });
    this.el.querySelectorAll('[data-accept-job]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-accept-job');
        const res = jobManager.acceptJob(id, this.deps.getContext?.() ?? {});
        if (res.ok) this.close();
      });
    });
  }

  dispose() {
    this.el.remove();
  }
}
