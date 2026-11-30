import { Minimap } from './Minimap.js';
import { VehicleHUD } from './VehicleHUD.js';
import { WantedHUD } from './WantedHUD.js';
import { HealthHUD } from './HealthHUD.js';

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
      <div class="hud-gameplay-bar" id="hud-gameplay-bar">
        <span class="hud-money" id="hud-money">৳500</span>
        <span class="hud-level" id="hud-level">Lv 1</span>
        <span class="hud-clock" id="hud-clock">08:30 AM • Clear</span>
        <span class="hud-job-status" id="hud-job-status">No active job • [J] Jobs • [I] Inventory • [P] Progress</span>
      </div>
      <div class="hud-interact-prompt" id="hud-interact-prompt" style="display: none;"></div>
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
        <div class="hud-dev-sep"></div>
        <div class="hud-dev-row"><span>Traffic</span><strong id="hud-traffic">0 veh</strong></div>
        <div class="hud-dev-row"><span>Pedestrians</span><strong id="hud-peds">0 npc</strong></div>
        <div class="hud-dev-row"><span>NavNodes</span><strong id="hud-navnodes">-</strong></div>
        <div class="hud-dev-row"><span>Blocked</span><strong id="hud-blocked">0</strong></div>
        <div class="hud-dev-sep"></div>
        <div class="hud-dev-row"><span>Wanted</span><strong id="hud-wanted">0* (0pt)</strong></div>
        <div class="hud-dev-row"><span>Police</span><strong id="hud-police">0 units</strong></div>
        <div class="hud-dev-row"><span>PoliceAI</span><strong id="hud-police-ms">0.0 ms</strong></div>
        <div class="hud-dev-sep"></div>
        <div class="hud-dev-row"><span>Chunk</span><strong id="hud-chunk">-</strong></div>
        <div class="hud-dev-row"><span>Stream</span><strong id="hud-stream">-</strong></div>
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
    this._trafficEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-traffic'));
    this._pedsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-peds'));
    this._navNodesEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-navnodes'));
    this._blockedEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-blocked'));
    this._wantedEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-wanted'));
    this._policeEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-police'));
    this._policeMsEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-police-ms'));
    this._chunkEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-chunk'));
    this._streamEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-stream'));
    this._locationTitleEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-location-title'));
    this._stanceEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-stance'));
    this._attributionEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-attribution'));
    this._moneyEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-money'));
    this._levelEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-level'));
    this._clockEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-clock'));
    this._jobStatusEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-job-status'));
    this._interactPromptEl = /** @type {HTMLElement} */ (this.el.querySelector('#hud-interact-prompt'));
    this.minimap = new Minimap(this.el);
    this.vehicleHud = new VehicleHUD(this.el);
    this.wantedHud = new WantedHUD(this.el);
    this.healthHud = new HealthHUD(this.el);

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
      simulationStats = null,
      gameplay = null,
      nav = null,
      law = null,
      combat = null,
      streamingStats = null,
    } = data;

    this.wantedHud.update(law);
    this.healthHud.update(combat);

    if (gameplay?.interactPrompt) {
      this._interactPromptEl.innerHTML = `Press <kbd>E</kbd> &bull; ${gameplay.interactPrompt}`;
      this._interactPromptEl.style.display = 'block';
    } else {
      this._interactPromptEl.style.display = 'none';
    }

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
        activeVehicle,
        nav
      );
    } else {
      let stance = 'Idle';
      if (!player.grounded) stance = 'Airborne';
      else if (player.isRunning && player.horizontalSpeed > 3.0) stance = `Running (${player.horizontalSpeed.toFixed(1)} m/s)`;
      else if (player.horizontalSpeed > 0.2) stance = `Walking (${player.horizontalSpeed.toFixed(1)} m/s)`;

      this._stanceEl.textContent = `Rajshahi \u2022 ${stance}`;
      this.minimap.update(player.position.x, player.position.z, player.yaw, vehicles, null, nav);
    }

    if (gameplay) {
      this._moneyEl.textContent = `৳${gameplay.money ?? 500}`;
      this._levelEl.textContent = `Lv ${gameplay.level ?? 1} (${gameplay.xp ?? 0} XP)`;
      if (this._clockEl && gameplay.worldClock) {
        this._clockEl.textContent = `${gameplay.worldClock} • ${gameplay.weatherLabel ?? 'Clear'}`;
      }
      const dist = typeof gameplay.waypointDistance === 'number'
        ? ` (${Math.round(gameplay.waypointDistance)} m)`
        : '';
      if (gameplay.activeMission) {
        const m = gameplay.activeMission;
        const obj = m.currentObjectiveDef?.description ?? 'In Progress';
        const prog = gameplay.missionProgress ? ` [${gameplay.missionProgress}]` : '';
        const timer = typeof m.remainingTimeSec === 'number' ? ` • ${Math.ceil(m.remainingTimeSec)}s` : '';
        this._jobStatusEl.textContent = `[Story ${m.id}] ${obj}${prog}${dist}${timer}`;
      } else if (gameplay.activeJob) {
        this._jobStatusEl.textContent = `[Job] ${gameplay.activeJob.title}: ${gameplay.activeJob.currentObjective}${dist}`;
      } else {
        this._jobStatusEl.textContent = 'Free Roam • [K] Journal • [J] Jobs • [I] Inventory';
      }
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
      if (simulationStats) {
        const t = simulationStats.traffic ?? {};
        const n = simulationStats.npcs ?? {};
        this._trafficEl.textContent = `${t.vehicles ?? 0} veh`;
        this._pedsEl.textContent = `${n.npcs ?? 0} npc`;
        this._navNodesEl.textContent = `${simulationStats.nodeCount ?? 0}n / ${simulationStats.edgeCount ?? 0}e`;
        this._blockedEl.textContent = String(t.blocked ?? 0);
      }
      if (law) {
        this._wantedEl.textContent = `${law.wantedLevel ?? 0}* (${law.wantedPoints ?? 0}pt)`;
        this._policeEl.textContent = `${law.units ?? 0}u / ${law.roadblocks ?? 0}rb`;
        this._policeMsEl.textContent = `${law.aiMs ?? 0} ms`;
      }
      if (streamingStats) {
        this._chunkEl.textContent = streamingStats.currentChunkId ?? '-';
        this._streamEl.textContent = `${streamingStats.activeChunks}A/${streamingStats.prefetchedChunks}P (${streamingStats.buildMs}ms)`;
      } else {
        this._chunkEl.textContent = 'Static';
        this._streamEl.textContent = '-';
      }
    }
  }

  dispose() {
    this.healthHud.dispose();
    this.wantedHud.dispose();
    this.vehicleHud.dispose();
    this.minimap.dispose();
    this.el.remove();
  }
}
