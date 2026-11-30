/**
 * Configuration for dynamic world chunk streaming and simulation LOD.
 */
export const STREAMING_CONFIG = {
  chunkSize: 250,
  hysteresisMeters: 22,
  maxConcurrentRequests: 3,
  maxBuildsPerFrame: 1,
  presets: {
    low: {
      activeRadius: 1,
      prefetchRadius: 1,
      unloadRadius: 2,
      simNearMeters: 65,
      simIntermediateMeters: 130,
      simDistantMeters: 210,
      maxBuildsPerFrame: 1,
    },
    medium: {
      activeRadius: 1,
      prefetchRadius: 2,
      unloadRadius: 2,
      simNearMeters: 90,
      simIntermediateMeters: 175,
      simDistantMeters: 260,
      maxBuildsPerFrame: 1,
    },
    high: {
      activeRadius: 2,
      prefetchRadius: 2,
      unloadRadius: 3,
      simNearMeters: 115,
      simIntermediateMeters: 220,
      simDistantMeters: 340,
      maxBuildsPerFrame: 2,
    },
  },
};
