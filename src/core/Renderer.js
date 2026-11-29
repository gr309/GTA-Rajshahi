import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Configures and manages the Three.js WebGLRenderer, viewport resizing,
 * and dynamic graphics quality presets.
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {string} [initialQuality]
   */
  constructor(canvas, initialQuality = GAME_CONFIG.defaultQuality) {
    this.canvas = canvas;
    this.qualityId = initialQuality;

    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.instance.outputColorSpace = THREE.SRGBColorSpace;
    this.instance.toneMapping = THREE.ACESFilmicToneMapping;
    this.instance.toneMappingExposure = 1.05;
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = THREE.PCFSoftShadowMap;

    this.applyQuality(initialQuality);
    this.resize();
  }

  /**
   * Apply a named quality preset from GAME_CONFIG.qualityPresets.
   * @param {string} qualityId
   * @returns {typeof GAME_CONFIG.qualityPresets.high}
   */
  applyQuality(qualityId) {
    const preset =
      GAME_CONFIG.qualityPresets[qualityId] ??
      GAME_CONFIG.qualityPresets[GAME_CONFIG.defaultQuality];
    this.qualityId = preset.id;

    const dpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    this.instance.setPixelRatio(dpr);
    this.instance.shadowMap.enabled = preset.shadowsEnabled;
    this.instance.setSize(window.innerWidth, window.innerHeight, false);
    return preset;
  }

  /** Resize renderer to match current browser viewport. */
  resize() {
    const preset =
      GAME_CONFIG.qualityPresets[this.qualityId] ??
      GAME_CONFIG.qualityPresets[GAME_CONFIG.defaultQuality];
    const dpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    this.instance.setPixelRatio(dpr);
    this.instance.setSize(window.innerWidth, window.innerHeight, false);
  }

  /**
   * Render a scene with a camera.
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   */
  render(scene, camera) {
    this.instance.render(scene, camera);
  }

  /** @returns {{ calls: number, triangles: number }} */
  getStats() {
    return {
      calls: this.instance.info.render.calls,
      triangles: this.instance.info.render.triangles,
    };
  }

  dispose() {
    this.instance.dispose();
  }
}
