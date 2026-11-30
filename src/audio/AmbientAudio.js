/**
 * Lightweight procedural environmental ambience (filtered city noise + wind swell)
 * routed through AudioManager's `ambient` bus.
 */
export class AmbientAudio {
  /** @param {import('./AudioManager.js').AudioManager} audioManager */
  constructor(audioManager) {
    this.audio = audioManager;
    this._running = false;
    this._source = null;
    this._filter = null;
    this._gain = null;
  }

  start() {
    if (this._running) return;
    if (!this.audio.unlock() || !this.audio.ctx || !this.audio.buses.ambient) return;

    try {
      const ctx = this.audio.ctx;
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.06;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.audio.buses.ambient);
      src.start();

      this._source = src;
      this._filter = filter;
      this._gain = gain;
      this._running = true;
    } catch {
      // Non-fatal in headless environments
    }
  }

  update(isPlaying, nearPark = false, nearTrafficCount = 0) {
    if (!isPlaying) {
      this.stop();
      return;
    }
    if (!this._running || !this.audio.ctx || !this._gain || !this._filter) return;
    const now = this.audio.ctx.currentTime;
    const targetFreq = nearPark ? 520 : Math.min(600, 260 + nearTrafficCount * 22);
    const targetGain = nearPark ? 0.045 : Math.min(0.11, 0.045 + nearTrafficCount * 0.008);
    this._filter.frequency.setTargetAtTime(targetFreq, now, 0.4);
    this._gain.gain.setTargetAtTime(targetGain, now, 0.4);
  }

  stop() {
    if (!this._running) return;
    this._running = false;
    try {
      this._source?.stop();
      this._source?.disconnect();
      this._filter?.disconnect();
      this._gain?.disconnect();
    } catch {
      // Ignore stop errors
    }
    this._source = null;
    this._filter = null;
    this._gain = null;
  }

  dispose() {
    this.stop();
  }
}
