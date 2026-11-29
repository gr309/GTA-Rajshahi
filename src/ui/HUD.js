import { Minimap } from './Minimap.js';
import { VehicleHUD } from './VehicleHUD.js';

/**
 * Minimal immersive in-game HUD:
 * - Subtle center crosshair dot
 * - Pointer-lock helper pill when playing unlocked
 * - Active map / neighborhood badge + character stance/speed
 * - Lightweight offline Minimap in top-right corner
 * - OpenStreetMap ODbL attribution badge when viewing real geographic data
 * - Toggleable development telemetry
 */
export class HUD {
  /**
   * @param {HTMLElement} root
   * @param {{ showDevStats?: boolean }} [opts]
   */
  constructor(root, opts = {}) {
    this.root = root;
    this.showDevStats = opts.showDevStats ?? Boolean(import.meta.env.DEV);

    this.el = document.createElement('div');
    this.el.className = 'hud-layer';
    this.el.style.display = 'none';

    this.el.innerHTML = `
      <div class="hud-crosshair" aria-hidden="true"></div>
      <div class="hud-lock-hint" id="hud-lock-hint">
        Click viewport to control camera &bull; <kbd>Esc</kbd> to pause
      </div>
      <div class="hud-dev-panel" id="hud-dev-panel">
        <div class="hud-dev-row"><span>FPS</span><strong id="hud-fps">60</strong></div>
        <div class="hud-dev-row"><span>Frame</span><strong id="hud-ms">16.7 ms</strong></div>
        <div class="hud-dev-row"><span>Pos</span><strong id="hud-coords">0.0, 0.0, 0.0</strong></div>
        <div class="hud-dev-row"><span>Draw</span><strong id="hud-draws">0 / 0k</strong></div>
        <div class="hud-dev-row"><span>Map</span><strong id="hud-map-stats">-</strong></div>
        <div class="hud-dev-sep"></div>
        <div class="hud-dev-row"><span>Model</span><strong id="hud-model">Loading</strong></div>
        <div class="hud-dev-row"><span>Fallback</span><strong id="hud-fallback">No</strong></div>
        <div class="hud-dev-row"><span>Anim</span><strong id="hud-anim">IDLE</strong></div>
        <div class="hud-dev-row"><span>Clip</span><strong id="hud-clip">-</strong></div>
        <div class="hud-dev-row"><span>Blend</span><strong id="hud-blend">Steady</strong></div>
        <div class="hud-dev-row"><span>Speed</span><strong id="hud-speed">0.0 m/s (Gnd)</strong></div>
      </div>
      <div class="hud-location-badge">
        <div class="hud-location-title" id="hud-location-title">SHAHEB BAZAR</div>
        <div class="hud-location-sub" id="hud-stance">Rajshahi &bull; Idle</div>
      </div>
      <div class="hud-attribution" id="hud-attribution" style="display: none;"></div>
    `;

    this.root.appendChild(this.el);

    this._lockHint = /** @type {HTMLElement} */ (this.el.querySelector('#hud-lock-hint'));
    this._devPanel = /** @type {HTMLElement} */ (this.el.querySelector('#hud-dev-panel'));
    this._fpsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-fps'));
    this._msEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-ms'));
    this._coordsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-coords'));
    this._drawsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-draws'));
    this._mapStatsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-map-stats'));
    this._modelEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-model'));
    this._fallbackEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-fallback'));
    this._animEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-anim'));
    this._clipEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-clip'));
    this._blendEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-blend'));
    this._speedEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-speed'));
    this._locationTitleEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-location-title'));
    this._stanceEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-stance'));
    this._attributionEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-attribution'));
    this.minimap = new Minimap(this.el);
    this.vehicleHud = new VehicleHUD(this.el);

    this._lastUpdateTime = 0;
    this.setDevStatsVisible(this.showDevStats);
  }

  /**
   * Update active map title, OpenStreetMap attribution, and Dev HUD map summary.
   * @param {{ mapName: string, attribution: string | null, buildingsCount: number, roadsCount: number, loadMs: number }} info
   */
  setMapInfo(info) {
    this._locationTitleEl.textContent = info.mapName.toUpperCase();
    this._mapStatsEl.textContent = `${info.buildingsCount}B / ${info.roadsCount}R (${Math.round(info.loadMs)}ms)`;
    if (info.mapData) {
      this.minimap.setMapData(info.mapData, info.mapName);
    }
    if (info.attribution) {
      this._attributionEl.textContent = info.attribution;
      this._attributionEl.style.display = 'block';
    } else {
      this._attributionEl.style.display = 'none';
    }
  }

  /** @param {boolean} visible */
  setVisible(visible) {
    this.el.style.display = visible ? 'block' : 'none';
  }

  /** @param {boolean} visible */
  setDevStatsVisible(visible) {
    this.showDevStats = visible;
    this._devPanel.style.display = visible ? 'flex' : 'none';
  }

  /** @param {boolean} locked */
  setPointerLocked(locked) {
    this._lockHint.style.opacity = locked ? '0' : '1';
  }

  /**
   * Refresh HUD vehicle overlays at full rate and telemetry/minimap at ~10 Hz.
   */
  update(data) {
    const {
      dt = 0.016,
      player,
      animation,
      fps,
      frameTimeMs,
      stats,
      isDriving = false,
      activeVehicle = null,
      nearbyVehicle = null,
      vehicleCameraMode = 'Chase',
      vehicles = [],
    } = data;

    this.vehicleHud.update({
      dt,
      isDriving,
      activeVehicle,
      nearbyVehicle,
      cameraMode: vehicleCameraMode,
    });

    const now = performance.now();
    if (now - this._lastUpdateTime < 100) return;
    this._lastUpdateTime = now;

    if (isDriving && activeVehicle) {
      const kmh = Math.abs(Math.round(activeVehicle.speedKmh));
      this._stanceEl.textContent = `Rajshahi \u2022 Driving ${activeVehicle.config.name} (${kmh} km/h)`;
      this.minimap.update(
        activeVehicle.position.x,
        activeVehicle.position.z,
        activeVehicle.yaw,
        vehicles,
        activeVehicle
      );
    } else {
      let stance = 'Idle';
      if (!player.grounded) stance = 'Airborne';
      else if (player.isRunning && player.horizontalSpeed > 3.0) stance = `Running (${player.horizontalSpeed.toFixed(1)} m/s)`;
      else if (player.horizontalSpeed > 0.2) stance = `Walking (${player.horizontalSpeed.toFixed(1)} m/s)`;

      this._stanceEl.textContent = `Rajshahi \u2022 ${stance}`;
      this.minimap.update(player.position.x, player.position.z, player.yaw, vehicles, null);
    }

    if (this.showDevStats) {
      const targetPos = isDriving && activeVehicle ? activeVehicle.position : player.position;
      this._fpsEl.textContent = String(fps);
      this._msEl.textContent = `${frameTimeMs.toFixed(1)} ms`;
      this._coordsEl.textContent = `${targetPos.x.toFixed(1)}, ${targetPos.y.toFixed(2)}, ${targetPos.z.toFixed(1)}`;
      this._drawsEl.textContent = `${stats.calls} / ${(stats.triangles / 1000).toFixed(1)}k`;

      this._modelEl.textContent = player.modelStatus === 'loaded' ? 'GLB Loaded' : player.modelStatus;
      this._fallbackEl.textContent = player.isFallback ? 'Yes (Procedural)' : 'No';

      if (animation) {
        this._animEl.textContent = animation.state;
        this._clipEl.textContent = animation.clipName;
        this._blendEl.textContent = animation.isTransitioning ? 'Crossfading' : 'Steady';
      }
      if (isDriving && activeVehicle) {
        this._speedEl.textContent = `${Math.abs(activeVehicle.speedKmh).toFixed(1)} km/h (${activeVehicle.gearLabel})`;
      } else {
        const groundLabel = player.grounded ? 'Grounded' : 'Airborne';
        this._speedEl.textContent = `${player.horizontalSpeed.toFixed(1)} m/s (${groundLabel})`;
      }
    }
  }

  dispose() {
    this.vehicleHud.dispose();
    this.minimap.dispose();
    this.el.remove();
  }
}
