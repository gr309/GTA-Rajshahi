import { DEFAULT_INPUT_BINDINGS } from '../input/InputBindings.js';

/**
 * Default persistent settings (independent of game save progress).
 */
export const DEFAULT_SETTINGS = {
  version: 1,
  graphics: {
    preset: 'high', // 'low' | 'medium' | 'high' | 'custom'
    resolutionScale: 1.0,
    maxDpr: 2,
    shadowsEnabled: true,
    shadowQuality: 'medium', // 'low' | 'medium' | 'high'
    viewDistance: 420,
    buildingDetailDistance: 180,
    trafficDensity: 'medium', // 'low' | 'medium' | 'high'
    pedestrianDensity: 'medium',
    animationDistance: 85,
    antialias: true, // Requires renderer recreation / page reload
    fpsLimit: 0, // 0 = unlimited, or 30 / 60
    showDevStats: false,
  },
  audio: {
    masterVolume: 0.8,
    musicVolume: 0.45,
    sfxVolume: 0.8,
    ambientVolume: 0.55,
    vehicleVolume: 0.75,
    uiVolume: 0.75,
    muteAll: false,
    muteOnInactive: true,
  },
  gameplay: {
    autosaveEnabled: true,
    autosaveIntervalSeconds: 120,
    tutorialHints: true,
    interactionPrompts: true,
    cameraSensitivity: 1.0,
    invertY: false,
    hudVisible: true,
    minimapVisible: true,
  },
  controls: { ...DEFAULT_INPUT_BINDINGS },
};

export function cloneDefaultSettings() {
  return {
    version: DEFAULT_SETTINGS.version,
    graphics: { ...DEFAULT_SETTINGS.graphics },
    audio: { ...DEFAULT_SETTINGS.audio },
    gameplay: { ...DEFAULT_SETTINGS.gameplay },
    controls: { ...DEFAULT_SETTINGS.controls },
  };
}
