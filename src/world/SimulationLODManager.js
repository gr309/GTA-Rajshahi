import { STREAMING_CONFIG } from '../config/streaming.config.js';

export const SIM_LOD = {
  NEAR: 'NEAR',
  INTERMEDIATE: 'INTERMEDIATE',
  DISTANT: 'DISTANT',
  UNLOADED: 'UNLOADED',
};

/**
 * Classifies simulation entities by distance from player/camera focus
 * to keep AI, animation, and physics budgets bounded in large streamed worlds.
 */
export class SimulationLODManager {
  constructor(presetId = 'medium') {
    this.applyPreset(presetId);
    this.counts = { NEAR: 0, INTERMEDIATE: 0, DISTANT: 0, UNLOADED: 0 };
  }

  applyPreset(presetId = 'medium') {
    const p = STREAMING_CONFIG.presets[presetId] ?? STREAMING_CONFIG.presets.medium;
    this.nearMeters = p.simNearMeters;
    this.intermediateMeters = p.simIntermediateMeters;
    this.distantMeters = p.simDistantMeters;
  }

  /**
   * @param {{ x: number, z: number }} entityPos
   * @param {{ x: number, z: number }} focusPos
   */
  classify(entityPos, focusPos) {
    const d = Math.hypot(entityPos.x - focusPos.x, entityPos.z - focusPos.z);
    if (d <= this.nearMeters) return SIM_LOD.NEAR;
    if (d <= this.intermediateMeters) return SIM_LOD.INTERMEDIATE;
    if (d <= this.distantMeters) return SIM_LOD.DISTANT;
    return SIM_LOD.UNLOADED;
  }

  resetFrameCounts() {
    this.counts.NEAR = 0;
    this.counts.INTERMEDIATE = 0;
    this.counts.DISTANT = 0;
    this.counts.UNLOADED = 0;
  }
}
