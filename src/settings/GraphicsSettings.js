/**
 * Graphics quality presets and live application to Renderer, World, PopulationManager, and HUD.
 * Note: `antialias` requires WebGLRenderer recreation (page reload) to take effect.
 */
export const GRAPHICS_PRESETS = {
  low: {
    id: 'low',
    label: 'Low',
    resolutionScale: 0.75,
    maxDpr: 1,
    shadowsEnabled: false,
    shadowQuality: 'low',
    viewDistance: 240,
    buildingDetailDistance: 95,
    trafficDensity: 'low',
    pedestrianDensity: 'low',
    animationDistance: 45,
    fpsLimit: 0,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    resolutionScale: 0.9,
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowQuality: 'medium',
    viewDistance: 340,
    buildingDetailDistance: 140,
    trafficDensity: 'medium',
    pedestrianDensity: 'medium',
    animationDistance: 65,
    fpsLimit: 0,
  },
  high: {
    id: 'high',
    label: 'High',
    resolutionScale: 1.0,
    maxDpr: 2,
    shadowsEnabled: true,
    shadowQuality: 'high',
    viewDistance: 420,
    buildingDetailDistance: 180,
    trafficDensity: 'high',
    pedestrianDensity: 'high',
    animationDistance: 85,
    fpsLimit: 0,
  },
};

/**
 * Apply graphics settings to live engine subsystems without introducing unrequested visual effects.
 * @param {import('./DefaultSettings.js').DEFAULT_SETTINGS['graphics']} gfx
 * @param {{
 *   renderer?: any,
 *   world?: any,
 *   population?: any,
 *   camera?: any,
 *   hud?: any,
 *   loop?: any,
 * }} targets
 */
export function applyGraphicsSettings(gfx, targets = {}) {
  const { renderer, world, population, camera, hud, loop } = targets;

  if (renderer?.instance && typeof window !== 'undefined') {
    const scale = Math.max(0.5, Math.min(1.25, Number(gfx.resolutionScale) || 1.0));
    const maxDpr = Math.max(0.5, Math.min(2.5, Number(gfx.maxDpr) || 2));
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * scale;
    renderer.instance.setPixelRatio(dpr);
    renderer.instance.shadowMap.enabled = Boolean(gfx.shadowsEnabled);
    renderer.instance.shadowMap.needsUpdate = true;
    renderer.instance.setSize(window.innerWidth, window.innerHeight, false);
  }

  if (world) {
    if (gfx.preset === 'low' || gfx.preset === 'medium' || gfx.preset === 'high') {
      world.applyQuality?.(gfx.preset);
      world.streaming?.applyPreset?.(gfx.preset);
    }
    if (world.sunLight?.shadow) {
      world.sunLight.castShadow = Boolean(gfx.shadowsEnabled);
      const mapRes = gfx.shadowQuality === 'high' ? 2048 : gfx.shadowQuality === 'medium' ? 1024 : 512;
      if (world.sunLight.shadow.mapSize.width !== mapRes) {
        world.sunLight.shadow.mapSize.set(mapRes, mapRes);
        world.sunLight.shadow.map?.dispose();
        world.sunLight.shadow.map = null;
      }
    }
    if (world.scene?.fog) {
      const vd = Math.max(150, Math.min(800, Number(gfx.viewDistance) || 420));
      world.scene.fog.near = vd * 0.45;
      world.scene.fog.far = vd;
    }
  }

  if (camera) {
    const vd = Math.max(150, Math.min(800, Number(gfx.viewDistance) || 420));
    camera.far = Math.max(vd + 80, 300);
    camera.updateProjectionMatrix?.();
  }

  if (population?.setDensity) {
    const density = gfx.trafficDensity || 'medium';
    if (population.setDensity) {
      population.setDensity(density);
    }
    if (population.npcs && gfx.pedestrianDensity) {
      const pedMap = { low: 12, medium: 25, high: 40 };
      population.npcs.maxNPCs = pedMap[gfx.pedestrianDensity] ?? 25;
      if (typeof gfx.animationDistance === 'number') {
        population.npcs.animDistance = gfx.animationDistance;
      }
    }
  }

  if (hud?.setDevStatsVisible) {
    hud.setDevStatsVisible(Boolean(gfx.showDevStats));
  }

  if (loop && typeof loop.setFpsLimit === 'function') {
    loop.setFpsLimit(Number(gfx.fpsLimit) || 0);
  }
}
