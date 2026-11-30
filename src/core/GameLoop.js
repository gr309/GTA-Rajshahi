/**
 * Frame-rate-independent game loop with delta clamping and FPS telemetry.
 */
export class GameLoop {
  /**
   * @param {(dt: number, elapsed: number) => void} onUpdate
   * @param {() => void} onRender
   */
  constructor(onUpdate, onRender) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;

    this._rafId = 0;
    this._running = false;
    this._paused = false;
    this._lastTime = 0;
    this._elapsed = 0;

    // Performance metrics updated once every 0.25s without per-frame allocation
    this._fpsAccumulator = 0;
    this._frameCount = 0;
    this._minFrameIntervalMs = 0;
    this._lastRenderTime = 0;
    this.fps = 60;
    this.frameTimeMs = 16.67;

    this._tick = this._tick.bind(this);
  }

  /** Start the animation frame loop. */
  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._tick);
  }

  /** Stop the animation frame loop. */
  stop() {
    this._running = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  /** @param {boolean} paused */
  setPaused(paused) {
    this._paused = paused;
    this._lastTime = performance.now();
  }

  /** @param {number} fpsLimit 0 = unlimited */
  setFpsLimit(fpsLimit) {
    this._minFrameIntervalMs = fpsLimit > 0 ? 1000 / fpsLimit : 0;
  }

  /** @param {number} now */
  _tick(now) {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(this._tick);

    if (this._minFrameIntervalMs > 0 && now - this._lastRenderTime < this._minFrameIntervalMs * 0.92) {
      return;
    }
    this._lastRenderTime = now;

    const rawDt = (now - this._lastTime) * 0.001;
    this._lastTime = now;

    // Clamp dt to 50 ms so tab switches or stalls never tunnel collisions
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

    this._fpsAccumulator += rawDt;
    this._frameCount += 1;
    if (this._fpsAccumulator >= 0.25) {
      this.fps = Math.round(this._frameCount / this._fpsAccumulator);
      this.frameTimeMs = (this._fpsAccumulator / this._frameCount) * 1000;
      this._fpsAccumulator = 0;
      this._frameCount = 0;
    }

    if (!this._paused) {
      this._elapsed += dt;
      this.onUpdate(dt, this._elapsed);
    }

    this.onRender();
  }
}
