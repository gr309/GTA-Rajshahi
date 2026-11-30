/**
 * Functional dialogue overlay driven by DialogueManager.
 * Disables gameplay movement while open and prevents held-key accidental skips.
 */
export class DialoguePanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   dialogueManager: import('../dialogue/DialogueManager.js').DialogueManager,
   *   onOpen?: () => void,
   *   onClose?: () => void
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this._openedAt = 0;

    this.el = document.createElement('div');
    this.el.id = 'dialogue-panel';
    this.el.className = 'gameplay-modal ui-interactive';
    this.el.style.display = 'none';
    this.root.appendChild(this.el);

    this.deps.dialogueManager._onUpdate = (mgr) => {
      if (mgr && mgr.isActive) {
        if (!this.isOpen) {
          this.isOpen = true;
          this._openedAt = performance.now();
          this.deps.onOpen?.();
        }
        this.render();
        this.el.style.display = 'flex';
      } else {
        this.close(false);
      }
    };
  }

  close(notifyMgr = true) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    if (notifyMgr && this.deps.dialogueManager.isActive) {
      this.deps.dialogueManager.close(false);
    }
    this.deps.onClose?.();
  }

  render() {
    const dm = this.deps.dialogueManager;
    const node = dm.currentNode;
    if (!node) return;
    const speaker = dm.activeTree?.speaker ?? 'Contact';
    const choices = node.choices ?? [];

    const buttonsHtml = choices.length > 0
      ? choices.map((c, idx) => `
          <button type="button" class="gp-btn gp-btn-primary" data-dlg-choice="${idx}">
            ${idx + 1}. ${c.label}
          </button>
        `).join('')
      : `<button type="button" class="gp-btn gp-btn-primary" id="btn-dlg-continue">Continue</button>`;

    this.el.innerHTML = `
      <div class="gp-modal-box">
        <div class="gp-modal-header">
          <div>
            <h2>${speaker}</h2>
            <div class="gp-modal-sub">Story Conversation</div>
          </div>
          <button type="button" class="gp-close-btn" id="btn-dlg-close">&times;</button>
        </div>
        <div class="gp-modal-body">
          <div class="gp-card">
            <div class="gp-card-title" style="line-height: 1.5; font-weight: 500;">${node.text}</div>
          </div>
          <div class="gp-actions" style="display: flex; flex-direction: column; gap: 8px;">
            ${buttonsHtml}
          </div>
        </div>
        <div class="gp-modal-footer">Click a response or press <kbd>Esc</kbd> to close</div>
      </div>
    `;

    this.el.querySelector('#btn-dlg-close')?.addEventListener('click', () => this.close(true));
    this.el.querySelector('#btn-dlg-continue')?.addEventListener('click', () => {
      if (performance.now() - this._openedAt < 120) return;
      dm.continue();
    });
    this.el.querySelectorAll('[data-dlg-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (performance.now() - this._openedAt < 120) return;
        const idx = Number(btn.getAttribute('data-dlg-choice'));
        dm.selectChoice(idx);
      });
    });
  }

  dispose() {
    this.el.remove();
  }
}
