/**
 * Lightweight optional Web Audio synthesizer for vehicle engine/electric hum,
 * horn signals, and braking feedback. Gracefully no-ops in headless/Node environments.
 */
export class VehicleAudio {
  /** @param {import('../audio/AudioManager.js').AudioManager | null} [audioManager=null] */
  constructor(audioManager = null) {
    this.audioManager = audioManager;
    this._ownsCtx = false;
    this._ctx = null;
    this._master = null;
    this._engineOsc = null;
    this._engineFilter = null;
    this._engineGain = null;
    this._muted = false;
    this._active = false;
  }

  /** Lazily create or attach to shared AudioContext safely after user gesture. */
  _ensureContext() {
    if (this.audioManager) {
      if (!this.audioManager.unlock() || !this.audioManager.ctx) return false;
      if (this._ctx === this.audioManager.ctx && this._engineOsc) return true;
      this._ctx = this.audioManager.ctx;
      this._master = this.audioManager.buses.vehicle ?? this.audioManager.buses.master;
      this._ownsCtx = false;
      this._buildEngineNodes(this._ctx, this._master);
      return true;
    }

    if (this._ctx) {
      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return true;
    }
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.18;
      master.connect(ctx.destination);
      this._ctx = ctx;
      this._master = master;
      this._ownsCtx = true;
      this._buildEngineNodes(ctx, master);
      return true;
    } catch {
      return false;
    }
  }

  _buildEngineNodes(ctx, dest) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const engGain = ctx.createGain();
    engGain.gain.value = 0;

    osc.connect(filter);
    filter.connect(engGain);
    engGain.connect(dest);
    osc.start();

    this._engineOsc = osc;
    this._engineFilter = filter;
    this._engineGain = engGain;
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    if (this._muted) {
      this.silence();
    }
  }

  /** Immediately silence continuous engine output (e.g. pause/exit). */
  silence() {
    this._active = false;
    if (this._engineGain && this._ctx) {
      this._engineGain.gain.setTargetAtTime(0, this._ctx.currentTime, 0.04);
    }
  }

  /**
   * Modulate continuous engine/motor sound according to active vehicle speed.
   * @param {import('./Vehicle.js').Vehicle | null} vehicle
   * @param {boolean} isPlaying
   */
  update(vehicle, isPlaying) {
    if (!isPlaying || !vehicle || this._muted) {
      this.silence();
      return;
    }
    if (!this._ensureContext()) return;

    const audioCfg = vehicle.config.audio ?? {};
    const baseFreq = audioCfg.baseFreq ?? 65;
    const maxFreq = audioCfg.maxFreq ?? 220;
    const maxSpeed = Math.max(1, vehicle.config.maxSpeedKmh ?? 50);
    const ratio = Math.min(1, Math.abs(vehicle.speedKmh) / maxSpeed);

    const oscType = vehicle.config.id === 'auto-rickshaw' ? 'triangle' : 'sawtooth';
    if (this._engineOsc.type !== oscType) {
      this._engineOsc.type = oscType;
    }

    const now = this._ctx.currentTime;
    const targetFreq = baseFreq + (maxFreq - baseFreq) * ratio + vehicle.throttleInput * 12;
    this._engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this._engineFilter.frequency.setTargetAtTime(
      vehicle.config.id === 'auto-rickshaw' ? 520 : 280 + ratio * 240,
      now,
      0.06
    );
    const vol = (vehicle.config.id === 'auto-rickshaw' ? 0.14 : 0.22) * (0.35 + ratio * 0.65);
    this._engineGain.gain.setTargetAtTime(vol, now, 0.06);
    this._active = true;
  }

  /** Trigger a short vehicle-specific horn pulse. */
  playHorn(vehicle) {
    if (!vehicle || this._muted || !this._ensureContext()) return;
    const freqs = vehicle.config.audio?.hornFreq ?? [380, 460];
    const now = this._ctx.currentTime;

    freqs.forEach((f, idx) => {
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(this._master);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  dispose() {
    this.silence();
    if (this._engineOsc) {
      try {
        this._engineOsc.stop();
        this._engineOsc.disconnect();
      } catch {
        // Ignore already stopped audio node
      }
      this._engineOsc = null;
    }
    if (this._ownsCtx && this._ctx && this._ctx.state !== 'closed') {
      this._ctx.close().catch(() => {});
    }
    this._ctx = null;
  }
}
