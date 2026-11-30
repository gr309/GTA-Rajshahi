/**
 * Lightweight offline 2D radar/minimap powered entirely by local processed map data.
 * Pre-renders static roads, parks, water bodies, and building footprints onto an
 * offscreen canvas once per map load for zero per-frame geometry overhead.
 */
export class Minimap {
  /**
   * @param {HTMLElement} root
   */
  constructor(root) {
    this.root = root;
    this.size = 168;
    this.zoomLevels = [1.0, 1.5, 2.2];
    this.zoomIndex = 0;

    this.el = document.createElement('div');
    this.el.className = 'minimap-container ui-interactive';
    this.el.innerHTML = `
      <div class="minimap-header">
        <span class="minimap-title" id="minimap-title">SHAHEB BAZAR</span>
        <div class="minimap-controls">
          <button type="button" class="minimap-btn" id="minimap-zoom-out" title="Zoom out">-</button>
          <button type="button" class="minimap-btn" id="minimap-zoom-in" title="Zoom in">+</button>
        </div>
      </div>
      <div class="minimap-canvas-wrap">
        <canvas id="minimap-canvas" width="${this.size}" height="${this.size}"></canvas>
        <div class="minimap-north" aria-hidden="true">N</div>
      </div>
    `;
    this.root.appendChild(this.el);

    this.canvas = /** @type {HTMLCanvasElement} */ (this.el.querySelector('#minimap-canvas'));
    this.ctx = this.canvas.getContext('2d');
    this._titleEl = /** @type {HTMLElement} */ (this.el.querySelector('#minimap-title'));

    this._offscreen = document.createElement('canvas');
    this._offscreen.width = 640;
    this._offscreen.height = 640;
    this._offCtx = this._offscreen.getContext('2d');

    this._worldWidth = 500;
    this._worldDepth = 500;
    this._pixelsPerMeter = 1.28;

    this.el.querySelector('#minimap-zoom-in')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.zoomIndex = Math.min(this.zoomLevels.length - 1, this.zoomIndex + 1);
    });
    this.el.querySelector('#minimap-zoom-out')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.zoomIndex = Math.max(0, this.zoomIndex - 1);
    });
  }

  /**
   * Convert world (x, z) meters to offscreen texture pixel coordinates.
   * North (-Z) maps toward top (y = 0).
   * @param {number} wx
   * @param {number} wz
   * @param {number} worldWidth
   * @param {number} worldDepth
   * @param {number} canvasSize
   */
  static worldToMinimapPixel(wx, wz, worldWidth, worldDepth, canvasSize) {
    const scale = canvasSize / Math.max(worldWidth, worldDepth);
    return {
      px: (wx + worldWidth * 0.5) * scale,
      py: (wz + worldDepth * 0.5) * scale,
      scale,
    };
  }

  /**
   * Pre-render static map features onto the offscreen cache canvas.
   * @param {object} mapData
   * @param {string} mapName
   */
  setMapData(mapData, mapName) {
    this._titleEl.textContent = (mapName || 'Map').toUpperCase();
    this._worldWidth = mapData.bounds?.width ?? 200;
    this._worldDepth = mapData.bounds?.depth ?? 200;

    const cSize = this._offscreen.width;
    const ctx = this._offCtx;
    if (!ctx) return;

    this._pixelsPerMeter = cSize / Math.max(this._worldWidth, this._worldDepth);

    ctx.fillStyle = '#1b2733';
    ctx.fillRect(0, 0, cSize, cSize);

    const toPx = (wx, wz) =>
      Minimap.worldToMinimapPixel(wx, wz, this._worldWidth, this._worldDepth, cSize);

    // Parks
    for (const p of mapData.parks ?? []) {
      ctx.fillStyle = '#2d5738';
      if (p.outer) {
        this._fillPoly(ctx, p.outer, toPx);
      } else {
        const tl = toPx(p.x - p.width * 0.5, p.z - p.depth * 0.5);
        ctx.fillRect(tl.px, tl.py, p.width * this._pixelsPerMeter, p.depth * this._pixelsPerMeter);
      }
    }

    // Water bodies
    for (const w of mapData.waterBodies ?? []) {
      if (!w.outer) continue;
      ctx.fillStyle = '#236485';
      this._fillPoly(ctx, w.outer, toPx);
    }

    // Roads
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of mapData.roads ?? []) {
      if (r.points) {
        ctx.strokeStyle = r.isFootway ? '#586470' : '#4a5562';
        ctx.lineWidth = Math.max(1.5, (r.width ?? 5) * this._pixelsPerMeter);
        ctx.beginPath();
        r.points.forEach(([x, z], idx) => {
          const pt = toPx(x, z);
          if (idx === 0) ctx.moveTo(pt.px, pt.py);
          else ctx.lineTo(pt.px, pt.py);
        });
        ctx.stroke();
      } else {
        // Fictional Padma Para axis-aligned road format
        ctx.strokeStyle = '#4a5562';
        ctx.lineWidth = Math.max(2, (r.width ?? 8) * this._pixelsPerMeter);
        const p1 = r.axis === 'x' ? toPx(r.start, r.position) : toPx(r.position, r.start);
        const p2 = r.axis === 'x' ? toPx(r.end, r.position) : toPx(r.position, r.end);
        ctx.beginPath();
        ctx.moveTo(p1.px, p1.py);
        ctx.lineTo(p2.px, p2.py);
        ctx.stroke();
      }
    }

    // Building footprints
    ctx.fillStyle = '#8b99a8';
    ctx.strokeStyle = '#2b3642';
    ctx.lineWidth = 0.7;
    for (const b of mapData.buildings ?? []) {
      if (b.outer) {
        this._fillPoly(ctx, b.outer, toPx, true);
      } else {
        const tl = toPx(b.x - b.width * 0.5, b.z - b.depth * 0.5);
        const bw = b.width * this._pixelsPerMeter;
        const bd = b.depth * this._pixelsPerMeter;
        ctx.fillRect(tl.px, tl.py, bw, bd);
      }
    }
  }

  _fillPoly(ctx, ring, toPx, stroke = false) {
    if (!ring || ring.length < 3) return;
    ctx.beginPath();
    ring.forEach(([x, z], idx) => {
      const pt = toPx(x, z);
      if (idx === 0) ctx.moveTo(pt.px, pt.py);
      else ctx.lineTo(pt.px, pt.py);
    });
    ctx.closePath();
    ctx.fill();
    if (stroke) ctx.stroke();
  }

  /**
   * Draw centered minimap view around player (or driven vehicle), parked vehicles,
   * optional navigation route, active waypoint, and shop/job markers.
   * @param {number} playerX
   * @param {number} playerZ
   * @param {number} playerYaw
   * @param {Array<import('../vehicles/Vehicle.js').Vehicle>} [vehicles]
   * @param {import('../vehicles/Vehicle.js').Vehicle | null} [activeVehicle]
   * @param {{ waypoint?: { x:number, z:number, kind?:string } | null, routePoints?: Array<{x:number,z:number}>, markers?: Array<{x:number,z:number,type:string}> }} [nav]
   */
  update(playerX, playerZ, playerYaw, vehicles = [], activeVehicle = null, nav = null) {
    const ctx = this.ctx;
    if (!ctx) return;

    const s = this.size;
    const zoom = this.zoomLevels[this.zoomIndex];
    // View radius in meters: ~90m at 1x, ~60m at 1.5x, ~41m at 2.2x
    const viewSpanMeters = 180 / zoom;
    const srcSpanPx = viewSpanMeters * this._pixelsPerMeter;
    const canvasPerMeter = s / viewSpanMeters;

    const center = Minimap.worldToMinimapPixel(
      playerX,
      playerZ,
      this._worldWidth,
      this._worldDepth,
      this._offscreen.width
    );

    ctx.fillStyle = '#131d27';
    ctx.fillRect(0, 0, s, s);

    ctx.drawImage(
      this._offscreen,
      center.px - srcSpanPx * 0.5,
      center.py - srcSpanPx * 0.5,
      srcSpanPx,
      srcSpanPx,
      0,
      0,
      s,
      s
    );

    // Draw shop, job provider, police station & roadblock markers
    const markers = nav?.markers ?? [];
    for (let i = 0; i < markers.length; i += 1) {
      const m = markers[i];
      const mx = s * 0.5 + (m.x - playerX) * canvasPerMeter;
      const mz = s * 0.5 + (m.z - playerZ) * canvasPerMeter;
      if (mx < -6 || mx > s + 6 || mz < -6 || mz > s + 6) continue;
      if (m.type === 'POLICE_UNIT') {
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(mx, mz, 3.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.type === 'ROADBLOCK') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(mx - 3, mz - 3, 6, 6);
      } else {
        ctx.fillStyle = m.type === 'JOB_PROVIDER'
          ? '#f59e0b'
          : m.type === 'NPC'
            ? '#facc15'
            : m.type === 'SERVICE'
              ? '#60a5fa'
              : '#34d399';
        ctx.fillRect(mx - 2.5, mz - 2.5, 5, 5);
      }
    }

    // Draw active navigation route polyline
    const route = nav?.routePoints ?? [];
    if (route.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < route.length; i += 1) {
        const rx = s * 0.5 + (route[i].x - playerX) * canvasPerMeter;
        const rz = s * 0.5 + (route[i].z - playerZ) * canvasPerMeter;
        if (i === 0) ctx.moveTo(rx, rz);
        else ctx.lineTo(rx, rz);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw active waypoint pin (clamped to radar border if outside view)
    if (nav?.waypoint) {
      const dx = (nav.waypoint.x - playerX) * canvasPerMeter;
      const dz = (nav.waypoint.z - playerZ) * canvasPerMeter;
      const maxR = s * 0.5 - 7;
      const distPx = Math.hypot(dx, dz);
      const scale = distPx > maxR ? maxR / distPx : 1;
      const wx = s * 0.5 + dx * scale;
      const wz = s * 0.5 + dz * scale;
      ctx.fillStyle = nav.waypoint.kind === 'pickup' ? '#38bdf8' : '#facc15';
      ctx.strokeStyle = '#0c1520';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(wx, wz, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Draw parked / unoccupied vehicle markers within visible radar span
    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      if (v === activeVehicle) continue;
      const mx = s * 0.5 + (v.position.x - playerX) * canvasPerMeter;
      const mz = s * 0.5 + (v.position.z - playerZ) * canvasPerMeter;
      if (mx < -6 || mx > s + 6 || mz < -6 || mz > s + 6) continue;

      ctx.fillStyle =
        v.config.id === 'auto-rickshaw'
          ? '#f59e0b'
          : v.config.id === 'sedan'
            ? '#60a5fa'
            : '#f87171';
      ctx.strokeStyle = '#0c1520';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(mx, mz, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player / active vehicle directional chevron
    ctx.save();
    ctx.translate(s * 0.5, s * 0.5);
    // In minimap canvas, -Y is North (-Z), +X is East (+X): forward (sin(yaw), cos(yaw))
    const angle = Math.atan2(Math.sin(playerYaw), -Math.cos(playerYaw));
    ctx.rotate(angle);

    ctx.fillStyle = activeVehicle ? '#38bdf8' : '#34d399';
    ctx.strokeStyle = '#0c1520';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (activeVehicle) {
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 7);
      ctx.lineTo(0, 4);
      ctx.lineTo(-7, 7);
    } else {
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  dispose() {
    this.el.remove();
  }
}
