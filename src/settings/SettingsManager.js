import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { DEFAULT_INPUT_BINDINGS } from '../input/InputBindings.js';
import { cloneDefaultSettings } from './DefaultSettings.js';
import { GRAPHICS_PRESETS } from './GraphicsSettings.js';

const SETTINGS_STORAGE_KEY = 'padma.settings.v1';

/**
 * Centralized persistent settings manager stored in localStorage (independent of save slots).
 */
export class SettingsManager {
  /**
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents | null} [events=null]
   * @param {Storage | null} [storage=null]
   */
  constructor(events = null, storage = null) {
    this.events = events;
    this._storage = storage ?? (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
    this.settings = cloneDefaultSettings();
    this.load();
  }

  load() {
    if (!this._storage) return this.settings;
    try {
      const raw = this._storage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return this.settings;
      const parsed = JSON.parse(raw);
      this.settings = this.validate(parsed);
    } catch {
      this.settings = cloneDefaultSettings();
    }
    return this.settings;
  }

  save() {
    if (!this._storage) return false;
    try {
      this._storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate and clamp settings against defaults.
   * @param {any} candidate
   */
  validate(candidate) {
    const clean = cloneDefaultSettings();
    if (!candidate || typeof candidate !== 'object') return clean;

    const g = candidate.graphics ?? {};
    clean.graphics.preset = ['low', 'medium', 'high', 'custom'].includes(g.preset) ? g.preset : clean.graphics.preset;
    clean.graphics.resolutionScale = clampNum(g.resolutionScale, 0.5, 1.25, clean.graphics.resolutionScale);
    clean.graphics.maxDpr = clampNum(g.maxDpr, 0.5, 2.5, clean.graphics.maxDpr);
    clean.graphics.shadowsEnabled = typeof g.shadowsEnabled === 'boolean' ? g.shadowsEnabled : clean.graphics.shadowsEnabled;
    clean.graphics.shadowQuality = ['low', 'medium', 'high'].includes(g.shadowQuality) ? g.shadowQuality : clean.graphics.shadowQuality;
    clean.graphics.viewDistance = clampNum(g.viewDistance, 150, 800, clean.graphics.viewDistance);
    clean.graphics.buildingDetailDistance = clampNum(g.buildingDetailDistance, 60, 400, clean.graphics.buildingDetailDistance);
    clean.graphics.trafficDensity = ['low', 'medium', 'high'].includes(g.trafficDensity) ? g.trafficDensity : clean.graphics.trafficDensity;
    clean.graphics.pedestrianDensity = ['low', 'medium', 'high'].includes(g.pedestrianDensity) ? g.pedestrianDensity : clean.graphics.pedestrianDensity;
    clean.graphics.animationDistance = clampNum(g.animationDistance, 25, 160, clean.graphics.animationDistance);
    clean.graphics.antialias = typeof g.antialias === 'boolean' ? g.antialias : clean.graphics.antialias;
    clean.graphics.fpsLimit = [0, 30, 60].includes(Number(g.fpsLimit)) ? Number(g.fpsLimit) : clean.graphics.fpsLimit;
    clean.graphics.showDevStats = typeof g.showDevStats === 'boolean' ? g.showDevStats : clean.graphics.showDevStats;

    const a = candidate.audio ?? {};
    for (const k of ['masterVolume', 'musicVolume', 'sfxVolume', 'ambientVolume', 'vehicleVolume', 'uiVolume']) {
      clean.audio[k] = clampNum(a[k], 0, 1, clean.audio[k]);
    }
    clean.audio.muteAll = typeof a.muteAll === 'boolean' ? a.muteAll : clean.audio.muteAll;
    clean.audio.muteOnInactive = typeof a.muteOnInactive === 'boolean' ? a.muteOnInactive : clean.audio.muteOnInactive;

    const gp = candidate.gameplay ?? {};
    clean.gameplay.autosaveEnabled = typeof gp.autosaveEnabled === 'boolean' ? gp.autosaveEnabled : clean.gameplay.autosaveEnabled;
    clean.gameplay.autosaveIntervalSeconds = clampNum(gp.autosaveIntervalSeconds, 30, 600, clean.gameplay.autosaveIntervalSeconds);
    clean.gameplay.tutorialHints = typeof gp.tutorialHints === 'boolean' ? gp.tutorialHints : clean.gameplay.tutorialHints;
    clean.gameplay.interactionPrompts = typeof gp.interactionPrompts === 'boolean' ? gp.interactionPrompts : clean.gameplay.interactionPrompts;
    clean.gameplay.cameraSensitivity = clampNum(gp.cameraSensitivity, 0.2, 3.0, clean.gameplay.cameraSensitivity);
    clean.gameplay.invertY = typeof gp.invertY === 'boolean' ? gp.invertY : clean.gameplay.invertY;
    clean.gameplay.hudVisible = typeof gp.hudVisible === 'boolean' ? gp.hudVisible : clean.gameplay.hudVisible;
    clean.gameplay.minimapVisible = typeof gp.minimapVisible === 'boolean' ? gp.minimapVisible : clean.gameplay.minimapVisible;

    const c = candidate.controls ?? {};
    for (const action of Object.keys(DEFAULT_INPUT_BINDINGS)) {
      if (typeof c[action] === 'string' && c[action].length > 0) {
        clean.controls[action] = c[action];
      }
    }

    return clean;
  }

  /** Apply a named graphics preset (`low` | `medium` | `high`). */
  applyGraphicsPreset(presetId) {
    const preset = GRAPHICS_PRESETS[presetId];
    if (!preset) return false;
    this.settings.graphics = {
      ...this.settings.graphics,
      ...preset,
      preset: preset.id,
    };
    this.save();
    this.events?.emit(GAMEPLAY_EVENTS.GRAPHICS_PRESET_CHANGED, { preset: preset.id, graphics: this.settings.graphics });
    this.events?.emit(GAMEPLAY_EVENTS.SETTINGS_CHANGED, { section: 'graphics', settings: this.settings });
    return true;
  }

  /**
   * Update a settings section (`graphics`, `audio`, `gameplay`, `controls`) and persist.
   * @param {'graphics'|'audio'|'gameplay'|'controls'} section
   * @param {Record<string, any>} patch
   */
  updateSection(section, patch) {
    if (!this.settings[section]) return;
    const merged = {
      ...this.settings,
      [section]: { ...this.settings[section], ...patch },
    };
    if (section === 'graphics' && !('preset' in patch)) {
      merged.graphics.preset = 'custom';
    }
    this.settings = this.validate(merged);
    this.save();

    if (section === 'audio') {
      this.events?.emit(GAMEPLAY_EVENTS.AUDIO_SETTINGS_CHANGED, { audio: this.settings.audio });
    } else if (section === 'controls') {
      this.events?.emit(GAMEPLAY_EVENTS.INPUT_BINDINGS_CHANGED, { controls: this.settings.controls });
    }
    this.events?.emit(GAMEPLAY_EVENTS.SETTINGS_CHANGED, { section, settings: this.settings });
  }

  resetAll() {
    this.settings = cloneDefaultSettings();
    this.save();
    this.events?.emit(GAMEPLAY_EVENTS.GRAPHICS_PRESET_CHANGED, { preset: this.settings.graphics.preset, graphics: this.settings.graphics });
    this.events?.emit(GAMEPLAY_EVENTS.AUDIO_SETTINGS_CHANGED, { audio: this.settings.audio });
    this.events?.emit(GAMEPLAY_EVENTS.INPUT_BINDINGS_CHANGED, { controls: this.settings.controls });
    this.events?.emit(GAMEPLAY_EVENTS.SETTINGS_CHANGED, { section: 'all', settings: this.settings });
  }
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
