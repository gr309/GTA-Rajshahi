/**
 * Central configuration for Project Padma V0.3.
 * All spatial units are in meters (1 unit = 1 meter).
 */
export const GAME_CONFIG = {
  title: 'Project Padma',
  subtitle: 'Rajshahi Open-World — V0.5',
  characterConfigUrl: '/assets/characters/default/character.config.json',

  maps: {
    'rajshahi-expanded': {
      id: 'rajshahi-expanded',
      label: 'Rajshahi City (Streaming OSM • Expanded)',
      kind: 'streaming',
      url: '/worlds/rajshahi',
      attribution: '© OpenStreetMap contributors (ODbL)',
    },
    'shaheb-bazar': {
      id: 'shaheb-bazar',
      label: 'Shaheb Bazar, Rajshahi (Real OSM • 500×500m)',
      kind: 'geo',
      url: '/maps/rajshahi/shaheb-bazar/world.json',
      attribution: '© OpenStreetMap contributors (ODbL)',
    },
    'padma-para': {
      id: 'padma-para',
      label: 'Padma Para (Fictional Dev Map • 200×200m)',
      kind: 'fictional',
      url: '/maps/neighborhood-v1.json',
      attribution: null,
    },
  },
  defaultMap: 'shaheb-bazar',

  world: {
    size: 500,
    halfSize: 250,
    playableMargin: 1.5,
    skyColor: 0x7ec8f2,
    horizonColor: 0xd8eef9,
    fogColor: 0xcfe8f6,
    fogNear: 95,
    fogFar: 260,
    sunColor: 0xfff2d6,
    sunIntensity: 2.35,
    hemiSkyColor: 0xa4dcfa,
    hemiGroundColor: 0x8b7e6b,
    hemiIntensity: 1.15,
  },

  player: {
    height: 1.8,
    radius: 0.38,
    walkSpeed: 2.5,
    runSpeed: 5.5,
    jumpSpeed: 7.4,
    acceleration: 18.0,
    deceleration: 14.0,
    airControl: 0.45,
    turnSpeed: 12.0,
    spawn: { x: 6.3, y: 0.14, z: 6.3, yaw: -Math.PI * 0.25 },
  },

  animation: {
    fadeDuration: 0.16,
    landFadeDuration: 0.1,
    airborneGraceSeconds: 0.14,
    landTriggerAirTime: 0.22,
    landDuration: 0.24,
  },

  camera: {
    fov: 60,
    near: 0.15,
    far: 920,
    distance: 4.8,
    minDistance: 1.0,
    targetHeight: 1.42,
    shoulderOffset: 0.32,
    pitchMin: -0.38,
    pitchMax: 1.08,
    initialYaw: Math.PI * 0.75,
    initialPitch: 0.24,
    sensitivity: 0.0022,
    followLerp: 14.0,
    collisionLerp: 22.0,
    collisionMargin: 0.25,
  },

  physics: {
    gravity: -20.0,
    maxFallSpeed: -36.0,
    stepHeight: 0.22,
  },

  qualityPresets: {
    low: {
      id: 'low',
      label: 'Low (30+ FPS)',
      maxDpr: 1.0,
      shadowsEnabled: true,
      shadowMapSize: 512,
      shadowDistance: 45,
      fogFar: 185,
    },
    medium: {
      id: 'medium',
      label: 'Medium (Balanced)',
      maxDpr: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      shadowDistance: 65,
      fogFar: 235,
    },
    high: {
      id: 'high',
      label: 'High (60 FPS)',
      maxDpr: 2.0,
      shadowsEnabled: true,
      shadowMapSize: 2048,
      shadowDistance: 85,
      fogFar: 280,
    },
  },

  defaultQuality: 'high',
};
