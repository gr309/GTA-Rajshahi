import { AUTOSAVE_SLOT_ID } from '../persistence/SaveSchema.js';

/**
 * Save & Load slots modal supporting Autosave + 5 manual slots, overwrite/delete confirmation,
 * JSON export, and validated JSON import.
 */
export class SaveLoadPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   saveManager: import('../persistence/SaveManager.js').SaveManager,
   *   onSaveSlot: (slotId: string, label: string) => Promise<void>,
   *   onLoadSlot: (slotId: string) => Promise<void>,
   *   onImportSuccess?: () => void,
   *   onNotify?: (msg: string, kind?: string) => void,
   *   onClose?: () => void,
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;
    this.mode = 'load'; // 'save' | 'load'

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'save-load-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="gp-modal-card" style="max-width: 680px;">
        <div class="gp-modal-header">
          <div>
            <h2 id="sl-title">Save / Load Game</h2>
            <p class="gp-modal-sub" id="sl-sub">IndexedDB Browser Storage &bull; 1 Autosave + 5 Manual Slots</p>
          </div>
          <button type="button" class="gp-close-btn" id="btn-sl-close">&times;</button>
        </div>

        <div id="sl-status" class="sl-status" style="display: none;"></div>
        <div id="sl-slots" class="gp-list"></div>

        <div class="sl-import-row">
          <label class="btn-secondary sl-import-label">
            Import Save JSON
            <input type="file" id="sl-import-file" accept=".json,application/json" style="display: none;" />
          </label>
          <select id="sl-import-target" class="sl-target-select">
            <option value="slot-1">Import into Slot 1</option>
            <option value="slot-2">Import into Slot 2</option>
            <option value="slot-3">Import into Slot 3</option>
            <option value="slot-4">Import into Slot 4</option>
            <option value="slot-5">Import into Slot 5</option>
          </select>
        </div>
      </div>
    `;

    this.root.appendChild(this.el);
    this._titleEl = /** @type {HTMLElement} */ (this.el.querySelector('#sl-title'));
    this._statusEl = /** @type {HTMLElement} */ (this.el.querySelector('#sl-status'));
    this._slotsEl = /** @type {HTMLElement} */ (this.el.querySelector('#sl-slots'));
    this._importInput = /** @type {HTMLInputElement} */ (this.el.querySelector('#sl-import-file'));
    this._importTarget = /** @type {HTMLSelectElement} */ (this.el.querySelector('#sl-import-target'));

    this.el.querySelector('#btn-sl-close').addEventListener('click', () => this.close());
    this._importInput.addEventListener('change', async () => {
      const file = this._importInput.files?.[0];
      this._importInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const targetSlot = this._importTarget.value || 'slot-1';
        const res = await this.deps.saveManager.importSaveJSON(text, targetSlot);
        if (res.ok) {
          this._setStatus(`Imported save into ${targetSlot}.`, false);
          this.deps.onImportSuccess?.();
          await this.render();
        } else {
          this._setStatus(`Import rejected: ${res.error}`, true);
        }
      } catch (err) {
        this._setStatus(`Import failed: ${err?.message || 'Unable to read file.'}`, true);
      }
    });
  }

  async open(mode = 'load') {
    this.mode = mode;
    this.isOpen = true;
    this._titleEl.textContent = mode === 'save' ? 'Save Game' : 'Load Game';
    this._statusEl.style.display = 'none';
    this.el.style.display = 'flex';
    await this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  _setStatus(msg, isError = false) {
    this._statusEl.textContent = msg;
    this._statusEl.className = isError ? 'sl-status sl-error' : 'sl-status sl-ok';
    this._statusEl.style.display = 'block';
  }

  async render() {
    const slots = await this.deps.saveManager.listSlots();
    this._slotsEl.innerHTML = '';

    for (const { slotId, summary } of slots) {
      const row = document.createElement('div');
      row.className = 'gp-row';
      const isAuto = slotId === AUTOSAVE_SLOT_ID;
      const title = isAuto ? 'Autosave Slot' : `Manual ${slotId.replace('slot-', 'Slot ')}`;

      let meta = 'Empty slot';
      if (summary) {
        const dtStr = new Date(summary.updatedAt).toLocaleString();
        meta = `${summary.activeMapId} • Lv ${summary.level} • ৳${summary.money} • ${summary.completedMissionsCount} missions • ${Math.floor(summary.playTimeSeconds / 60)}m • ${dtStr}`;
      }

      row.innerHTML = `
        <div class="gp-row-info">
          <strong>${title}</strong>
          <span>${meta}</span>
        </div>
        <div class="gp-row-actions"></div>
      `;

      const actions = row.querySelector('.gp-row-actions');
      if (this.mode === 'save' && !isAuto) {
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-primary';
        saveBtn.textContent = summary ? 'Overwrite' : 'Save';
        saveBtn.addEventListener('click', async () => {
          if (summary && typeof window !== 'undefined' && !window.confirm(`Overwrite ${title}?`)) return;
          await this.deps.onSaveSlot(slotId, title);
          this._setStatus(`Saved to ${title}.`, false);
          await this.render();
        });
        actions.appendChild(saveBtn);
      }

      if (summary) {
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'btn-secondary';
        loadBtn.textContent = 'Load';
        loadBtn.addEventListener('click', async () => {
          await this.deps.onLoadSlot(slotId);
        });
        actions.appendChild(loadBtn);

        const expBtn = document.createElement('button');
        expBtn.type = 'button';
        expBtn.className = 'btn-secondary';
        expBtn.textContent = 'Export';
        expBtn.addEventListener('click', async () => {
          const res = await this.deps.saveManager.exportSaveJSON(slotId);
          if (res.ok && res.json) {
            const blob = new Blob([res.json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `project-padma-${slotId}.json`;
            a.click();
            URL.revokeObjectURL(url);
            this._setStatus(`Exported ${slotId} JSON.`, false);
          }
        });
        actions.appendChild(expBtn);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-secondary';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', async () => {
          if (typeof window !== 'undefined' && !window.confirm(`Delete ${title}? This cannot be undone.`)) return;
          await this.deps.saveManager.deleteSlot(slotId);
          this._setStatus(`Deleted ${title}.`, false);
          this.deps.onImportSuccess?.();
          await this.render();
        });
        actions.appendChild(delBtn);
      }

      this._slotsEl.appendChild(row);
    }
  }

  dispose() {
    this.el.remove();
  }
}
