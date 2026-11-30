/**
 * Full-screen interactive geographical map ([M]) reusing local world coordinates.
 * Supports pan, zoom, center-on-player, category toggles, destination info,
 * and placing/clearing custom waypoints synchronized with WaypointManager & Minimap.
 */
export class WorldMapPanel {
  /**
   * @param {HTMLElement} root
   * @param {{
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager,
   *   getSnapshot: () => any,
   *   onNotify?: (msg: string, kind?: string) => void,
   *   onClose?: () => void,
   * }} deps
   */
  constructor(root, deps) {
    this.root = root;
    this.deps = deps;
    this.isOpen = false;

    this._zoom = 1.1;
    this._panX = 0;
    this._panZ = 0;
    this._dragging = false;
    this._dragMoved = false;
    this._lastMouse = { x: 0, y: 0 };
    this._categories = {
      missions: true,
      jobs: true,
      shops: true,
      services: true,
      police: true,
    };

    this.el = document.createElement('div');
    this.el.className = 'gp-modal-overlay ui-interactive';
    this.el.id = 'world-map-panel';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="world-map-card">
        <div class="gp-modal-header">
          <div>
            <h2 id="wm-title">Rajshahi World Map</h2>
            <p class="gp-modal-sub" id="wm-info">Click anywhere on the map to set a custom waypoint &bull; Drag to pan &bull; Scroll to zoom</p>
          </div>
          <div class="wm-header-actions">
            <button type="button" class="btn-secondary" id="btn-wm-center">Center Player</button>
            <button type="button" class="btn-secondary" id="btn-wm-clear-wp">Clear Waypoint</button>
            <button type="button" class="btn-secondary" id="btn-wm-zoom-in">+</button>
            <button type="button" class="btn-secondary" id="btn-wm-zoom-out">-</button>
            <button type="button" class="gp-close-btn" id="btn-wm-close">&times;</button>
          </div>
        </div>

        <div class="wm-filters">
          <label><input type="checkbox" data-cat="missions" checked /> Missions</label>
          <label><input type="checkbox" data-cat="jobs" checked /> Jobs</label>
          <label><input type="checkbox" data-cat="shops" checked /> Shops</label>
          <label><input type="checkbox" data-cat="services" checked /> Clinic &amp; Repair</label>
          <label><input type="checkbox" data-cat="police" checked /> Police Post</label>
        </div>

        <canvas id="wm-canvas" width="760" height="460"></canvas>
      </div>
    `;

    this.root.appendChild(this.el);
    this._canvas = /** @type {HTMLCanvasElement} */ (this.el.querySelector('#wm-canvas'));
    this._ctx = this._canvas.getContext('2d');
    this._titleEl = /** @type {HTMLElement} */ (this.el.querySelector('#wm-title'));
    this._infoEl = /** @type {HTMLElement} */ (this.el.querySelector('#wm-info'));

    this.el.querySelector('#btn-wm-close').addEventListener('click', () => this.close());
    this.el.querySelector('#btn-wm-center').addEventListener('click', () => this.centerOnPlayer());
    this.el.querySelector('#btn-wm-clear-wp').addEventListener('click', () => {
      const snap = this.deps.getSnapshot();
      this.deps.waypointManager.clearCustomWaypoint(snap.playerPos, snap.isDriving);
      this._infoEl.textContent = 'Custom waypoint cleared.';
      this.render();
    });
    this.el.querySelector('#btn-wm-zoom-in').addEventListener('click', () => {
      this._zoom = Math.min(4.0, this._zoom * 1.25);
      this.render();
    });
    this.el.querySelector('#btn-wm-zoom-out').addEventListener('click', () => {
      this._zoom = Math.max(0.18, this._zoom / 1.25);
      this.render();
    });

    this.el.querySelectorAll('.wm-filters input[data-cat]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const cat = cb.getAttribute('data-cat');
        this._categories[cat] = /** @type {HTMLInputElement} */ (cb).checked;
        this.render();
      });
    });

    this._canvas.addEventListener('mousedown', (e) => {
      this._dragging = true;
      this._dragMoved = false;
      this._lastMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', (e) => {
      if (!this._dragging || !this.isOpen) return;
      const dx = e.clientX - this._lastMouse.x;
      const dy = e.clientY - this._lastMouse.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this._dragMoved = true;
      this._lastMouse = { x: e.clientX, y: e.clientY };
      this._panX -= dx / this._zoom;
      this._panZ -= dy / this._zoom;
      this.render();
    });
    window.addEventListener('mouseup', () => {
      this._dragging = false;
    });
    this._canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._zoom = e.deltaY < 0 ? Math.min(4.0, this._zoom * 1.12) : Math.max(0.18, this._zoom / 1.12);
      this.render();
    }, { passive: false });

    this._canvas.addEventListener('click', (e) => {
      if (this._dragMoved) return;
      const rect = this._canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * this._canvas.width;
      const py = ((e.clientY - rect.top) / rect.height) * this._canvas.height;
      const worldPt = this._pixelToWorld(px, py);
      const snap = this.deps.getSnapshot();
      const res = this.deps.waypointManager.setCustomWaypoint(
        worldPt.x,
        worldPt.z,
        `Waypoint (${Math.round(worldPt.x)}, ${Math.round(worldPt.z)})`,
        snap.playerPos,
        snap.isDriving
      );
      if (res.activeOverrideBlocked) {
        this._infoEl.textContent = `Custom waypoint saved at (${Math.round(res.waypoint.x)}, ${Math.round(res.waypoint.z)}) — active Mission/Job objective keeps navigation priority.`;
      } else {
        this._infoEl.textContent = `Custom waypoint set at (${Math.round(res.waypoint.x)}, ${Math.round(res.waypoint.z)})${res.snapped ? ' (snapped to nearest path)' : ''}.`;
      }
      this.render();
    });
  }

  open() {
    this.isOpen = true;
    this.el.style.display = 'flex';
    this.centerOnPlayer();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.deps.onClose?.();
  }

  centerOnPlayer() {
    const snap = this.deps.getSnapshot();
    this._panX = snap.playerPos?.x ?? 0;
    this._panZ = snap.playerPos?.z ?? 0;
    this.render();
  }

  _worldToPixel(wx, wz) {
    const cx = this._canvas.width * 0.5;
    const cy = this._canvas.height * 0.5;
    return {
      x: cx + (wx - this._panX) * this._zoom,
      y: cy + (wz - this._panZ) * this._zoom,
    };
  }

  _pixelToWorld(px, py) {
    const cx = this._canvas.width * 0.5;
    const cy = this._canvas.height * 0.5;
    return {
      x: (px - cx) / this._zoom + this._panX,
      z: (py - cy) / this._zoom + this._panZ,
    };
  }

  render() {
    if (!this._ctx) return;
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;
    const snap = this.deps.getSnapshot();
    const mapData = snap.mapData;

    this._titleEl.textContent = `${snap.mapName || 'Rajshahi'} — Full Map`;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    if (!mapData) return;

    // Boundary
    const bounds = mapData.bounds ?? { minX: -250, maxX: 250, minZ: -250, maxZ: 250 };
    const tl = this._worldToPixel(bounds.minX, bounds.minZ);
    const br = this._worldToPixel(bounds.maxX, bounds.maxZ);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // Parks
    ctx.fillStyle = 'rgba(22, 101, 52, 0.45)';
    for (const p of mapData.parks ?? []) {
      this._fillPoly(ctx, p.polygon);
    }

    // Water
    ctx.fillStyle = 'rgba(14, 116, 144, 0.65)';
    for (const water of mapData.water ?? []) {
      this._fillPoly(ctx, water.polygon);
    }

    // Roads
    ctx.strokeStyle = '#475569';
    ctx.lineCap = 'round';
    for (const road of mapData.roads ?? []) {
      const pts = road.points;
      if (!pts || pts.length < 2) continue;
      ctx.lineWidth = Math.max(1.5, (road.width ?? 6) * 0.45 * this._zoom);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const p = this._worldToPixel(pt[0], pt[1]);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    // Buildings
    ctx.fillStyle = '#334155';
    for (const b of mapData.buildings ?? []) {
      this._fillPoly(ctx, b.polygon);
    }

    // Active route
    const route = this.deps.waypointManager.routePoints ?? [];
    if (route.length > 1) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      route.forEach((pt, idx) => {
        const p = this._worldToPixel(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    // Verified Landmarks
    for (const lm of snap.landmarks ?? []) {
      const p = this._worldToPixel(lm.x, lm.z);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }

    // Markers
    for (const m of snap.markers ?? []) {
      if (m.category === 'missions' && !this._categories.missions) continue;
      if (m.category === 'jobs' && !this._categories.jobs) continue;
      if (m.category === 'shops' && !this._categories.shops) continue;
      if (m.category === 'services' && !this._categories.services) continue;
      if (m.category === 'police' && !this._categories.police) continue;

      const p = this._worldToPixel(m.x, m.z);
      ctx.fillStyle = m.color || '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Custom waypoint
    const cw = this.deps.waypointManager.customWaypoint;
    if (cw) {
      const p = this._worldToPixel(cw.x, cw.z);
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Active objective waypoint
    const aw = this.deps.waypointManager.waypoint;
    if (aw && aw.kind !== 'custom') {
      const p = this._worldToPixel(aw.x, aw.z);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player marker
    if (snap.playerPos) {
      const pp = this._worldToPixel(snap.playerPos.x, snap.playerPos.z);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  _fillPoly(ctx, ring) {
    if (!ring || ring.length < 3) return;
    ctx.beginPath();
    ring.forEach((pt, idx) => {
      const p = this._worldToPixel(pt[0], pt[1]);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
  }

  dispose() {
    this.el.remove();
  }
}
