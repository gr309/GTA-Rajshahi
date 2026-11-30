/**
 * Displays 5-star Wanted HUD, pursuit/search status, and warning/surrender prompt.
 */
export class WantedHUD {
  /**
   * @param {HTMLElement} root
   */
  constructor(root) {
    this.root = root;
    this.el = document.createElement('div');
    this.el.id = 'wanted-hud';
    this.el.className = 'wanted-hud';
    this.el.style.display = 'none';
    this.el.innerHTML = `
      <div class="wanted-stars" id="wanted-stars">☆☆☆☆☆</div>
      <div class="wanted-status" id="wanted-status">CLEAR</div>
    `;
    this.root.appendChild(this.el);

    this._starsEl = this.el.querySelector('#wanted-stars');
    this._statusEl = this.el.querySelector('#wanted-status');
  }

  update(info) {
    if (!info || info.wantedLevel <= 0) {
      this.el.style.display = 'none';
      return;
    }

    this.el.style.display = 'flex';
    const lvl = info.wantedLevel;
    this._starsEl.textContent = '★'.repeat(lvl) + '☆'.repeat(Math.max(0, 5 - lvl));

    if (info.arrestState === 'WARNING' || info.arrestState === 'SURRENDER_AVAILABLE') {
      this._statusEl.textContent = `WARNING — Press [E] to Surrender (${Math.ceil(info.warningTimer ?? 0)}s)`;
      this.el.dataset.state = 'warning';
    } else if (info.responseState === 'SEARCHING') {
      this._statusEl.textContent = `POLICE SEARCHING (${Math.ceil(info.searchTimer ?? 0)}s)`;
      this.el.dataset.state = 'searching';
    } else if (info.confirmedDetection) {
      this._statusEl.textContent = `POLICE PURSUIT — ${lvl} STAR${lvl > 1 ? 'S' : ''}`;
      this.el.dataset.state = 'pursuit';
    } else {
      this._statusEl.textContent = `WANTED — ${lvl} STAR${lvl > 1 ? 'S' : ''}`;
      this.el.dataset.state = 'wanted';
    }
  }

  dispose() {
    this.el.remove();
  }
}
