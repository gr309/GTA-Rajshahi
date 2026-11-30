import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { AUDIO_MANIFEST } from './AudioRegistry.js';

/**
 * Centralized Web Audio manager with category gain buses (master, music, sfx, ambient, vehicle, ui),
 * browser autoplay gesture unlock, rate-limiting, pause/mute handling, and clean disposal.
 */
export class AudioManager {
  /**
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents | null} [events=null]
   * @param {import('../settings/SettingsManager.js').SettingsManager | null} [settingsManager=null]
   */
  constructor(events = null, settingsManager = null) {
    this.events = events;
    this.settingsManager = settingsManager;

    /** @type {AudioContext | null} */
    this.ctx = null;
    this.buses = {};
    this._muted = false;
    this._inactiveMuted = false;
    this._paused = false;
    this._activeSources = 0;
    this._maxConcurrentSources = 12;
    /** @type {Map<string, number>} */
    this._lastPlayedAt = new Map();
    this._unsubs = [];

    this._audioSettings = settingsManager?.settings?.audio ?? {
      masterVolume: 0.8,
      musicVolume: 0.45,
      sfxVolume: 0.8,
      ambientVolume: 0.55,
      vehicleVolume: 0.75,
      uiVolume: 0.75,
      muteAll: false,
      muteOnInactive: true,
    };

    this._bindGameplayEvents();
  }

  /** Initialize or resume the single AudioContext safely after a user gesture. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this._paused) {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.connect(ctx.destination);

      const buses = { master };
      for (const cat of AUDIO_MANIFEST.categories) {
        const g = ctx.createGain();
        g.connect(master);
        buses[cat] = g;
      }

      this.ctx = ctx;
      this.buses = buses;
      this._applyGains();
      return true;
    } catch {
      return false;
    }
  }

  applySettings(audioSettings) {
    if (!audioSettings) return;
    this._audioSettings = { ...this._audioSettings, ...audioSettings };
    this._muted = Boolean(this._audioSettings.muteAll);
    this._applyGains();
  }

  setInactiveMuted(inactive) {
    this._inactiveMuted = Boolean(inactive && this._audioSettings.muteOnInactive);
    this._applyGains();
  }

  pause() {
    this._paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    this._paused = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  getEffectiveBusGain(busName) {
    if (this._muted || this._inactiveMuted) return 0;
    const s = this._audioSettings;
    if (busName === 'master') return s.masterVolume ?? 0.8;
    const key = `${busName}Volume`;
    return s[key] ?? 0.75;
  }

  _applyGains() {
    if (!this.ctx || !this.buses.master) return;
    const now = this.ctx.currentTime;
    const masterVal = this._muted || this._inactiveMuted ? 0 : (this._audioSettings.masterVolume ?? 0.8);
    this.buses.master.gain.setTargetAtTime(masterVal, now, 0.03);
    for (const cat of AUDIO_MANIFEST.categories) {
      if (this.buses[cat]) {
        const val = this._audioSettings[`${cat}Volume`] ?? 0.75;
        this.buses[cat].gain.setTargetAtTime(val, now, 0.03);
      }
    }
  }

  /** Play a manifest sound effect with cooldown rate-limiting and source cap. */
  playSfx(sfxId) {
    const def = AUDIO_MANIFEST.sfx[sfxId];
    if (!def || this._muted || this._inactiveMuted || this._paused) return false;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this._lastPlayedAt.get(sfxId) ?? 0;
    if (nowMs - last < (def.cooldownMs ?? 80)) return false;
    if (this._activeSources >= this._maxConcurrentSources) return false;
    if (!this.unlock() || !this.ctx) return false;

    this._lastPlayedAt.set(sfxId, nowMs);
    const bus = this.buses[def.bus] ?? this.buses.sfx ?? this.buses.master;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = def.type ?? 'sine';
    osc.frequency.setValueAtTime(def.freq, t);
    if (def.freq2) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, def.freq2), t + def.duration);
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(def.gain ?? 0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + def.duration);

    osc.connect(gain);
    gain.connect(bus);
    this._activeSources += 1;
    osc.onended = () => {
      this._activeSources = Math.max(0, this._activeSources - 1);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(t);
    osc.stop(t + def.duration + 0.02);
    return true;
  }

  getActiveSourceCount() {
    return this._activeSources;
  }

  _bindGameplayEvents() {
    if (!this.events) return;
    const map = [
      [GAMEPLAY_EVENTS.JOB_ACCEPTED, () => this.playSfx('job_accepted')],
      [GAMEPLAY_EVENTS.JOB_COMPLETED, () => this.playSfx('job_completed')],
      [GAMEPLAY_EVENTS.MISSION_STARTED, () => this.playSfx('mission_accepted')],
      [GAMEPLAY_EVENTS.MISSION_COMPLETED, () => this.playSfx('mission_completed')],
      [GAMEPLAY_EVENTS.MISSION_FAILED, () => this.playSfx('mission_failed')],
      [GAMEPLAY_EVENTS.MONEY_CHANGED, (p) => { if ((p?.delta ?? 0) > 0) this.playSfx('money_received'); }],
      [GAMEPLAY_EVENTS.SHOP_PURCHASED, () => this.playSfx('shop_purchased')],
      [GAMEPLAY_EVENTS.MEDICAL_ITEM_USED, () => this.playSfx('item_used')],
      [GAMEPLAY_EVENTS.DAMAGE_APPLIED, (p) => { if (p?.isPlayer) this.playSfx('damage_taken'); }],
      [GAMEPLAY_EVENTS.MEDICAL_SERVICE_COMPLETED, () => this.playSfx('healed')],
      [GAMEPLAY_EVENTS.EQUIPMENT_CHANGED, () => this.playSfx('equipment_changed')],
      [GAMEPLAY_EVENTS.ATTACK_STARTED, () => this.playSfx('attack')],
      [GAMEPLAY_EVENTS.WANTED_LEVEL_CHANGED, (p) => { if ((p?.level ?? 0) > (p?.prevLevel ?? 0)) this.playSfx('wanted_up'); }],
      [GAMEPLAY_EVENTS.PLAYER_ARRESTED, () => this.playSfx('arrest')],
      [GAMEPLAY_EVENTS.PLAYER_DEFEATED, () => this.playSfx('defeat')],
      [GAMEPLAY_EVENTS.PLAYER_RESPAWNED, () => this.playSfx('respawn')],
      [GAMEPLAY_EVENTS.VEHICLE_ENTERED, () => this.playSfx('vehicle_enter')],
      [GAMEPLAY_EVENTS.VEHICLE_EXITED, () => this.playSfx('vehicle_exit')],
      [GAMEPLAY_EVENTS.VEHICLE_DAMAGED, () => this.playSfx('vehicle_collision')],
      [GAMEPLAY_EVENTS.VEHICLE_REPAIRED, () => this.playSfx('vehicle_repair')],
      [GAMEPLAY_EVENTS.LANDMARK_DISCOVERED, () => this.playSfx('landmark_discovered')],
      [GAMEPLAY_EVENTS.ACHIEVEMENT_UNLOCKED, () => this.playSfx('achievement_unlocked')],
      [GAMEPLAY_EVENTS.VEHICLE_PURCHASED, () => this.playSfx('vehicle_purchased')],
      [GAMEPLAY_EVENTS.VEHICLE_REFUELED, () => this.playSfx('vehicle_refueled')],
      [GAMEPLAY_EVENTS.AUDIO_SETTINGS_CHANGED, (p) => this.applySettings(p?.audio)],
    ];
    for (const [ev, fn] of map) {
      this._unsubs.push(this.events.on(ev, fn));
    }
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    this._activeSources = 0;
    if (this.ctx) {
      try {
        this.ctx.close().catch(() => {});
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
      this.buses = {};
    }
  }
}
