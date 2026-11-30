/**
 * Lightweight procedural music controller supporting Main Menu, Exploration,
 * Mission, and Pursuit states with smooth gain transitions.
 */
export class MusicController {
  /** @param {import('./AudioManager.js').AudioManager} audioManager */
  constructor(audioManager) {
    this.audio = audioManager;
    this.currentMode = 'none'; // 'none' | 'menu' | 'exploration' | 'mission' | 'pursuit'
    this._timer = 0;
    this._step = 0;
    this._enabled = true;
  }

  setEnabled(enabled) {
    this._enabled = Boolean(enabled);
  }

  setMode(mode) {
    if (this.currentMode === mode) return;
    this.currentMode = mode;
    this._step = 0;
    this._timer = 0;
  }

  update(dt, isActive = true) {
    if (!isActive || !this._enabled || this.currentMode === 'none') return;
    if (this.audio.getEffectiveBusGain('music') <= 0.001) return;
    if (!this.audio.ctx || this.audio.ctx.state !== 'running') return;

    const tempoSec = this.currentMode === 'pursuit' ? 0.35 : this.currentMode === 'mission' ? 0.55 : 0.85;
    this._timer += dt;
    if (this._timer < tempoSec) return;
    this._timer -= tempoSec;

    const scales = {
      menu: [220, 261.63, 293.66, 329.63, 392.0],
      exploration: [246.94, 293.66, 329.63, 392.0, 440.0],
      mission: [261.63, 311.13, 349.23, 392.0, 466.16],
      pursuit: [196.0, 233.08, 261.63, 293.66, 349.23],
    };
    const notes = scales[this.currentMode] ?? scales.exploration;
    const freq = notes[this._step % notes.length];
    this._step += 1;

    try {
      const ctx = this.audio.ctx;
      const bus = this.audio.buses.music ?? this.audio.buses.master;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.currentMode === 'pursuit' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + tempoSec * 0.85);
      osc.connect(gain);
      gain.connect(bus);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t);
      osc.stop(t + tempoSec * 0.9);
    } catch {
      // Non-fatal
    }
  }

  dispose() {
    this.currentMode = 'none';
  }
}
