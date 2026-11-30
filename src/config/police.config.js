/**
 * Centralized configuration for Project Padma V0.10 fictional law-enforcement simulation.
 */
export const POLICE_CONFIG = {
  wantedThresholds: [0, 10, 30, 60, 100, 150],
  maxWantedLevel: 5,
  maxWantedPoints: 200,

  finesByLevel: [0, 50, 150, 300, 500, 800],
  maxResponseUnitsByLevel: [0, 1, 2, 3, 4, 6],

  patrol: {
    vehicleCount: 1,
    footOfficerCount: 2,
    spawnMinDist: 28,
    spawnMaxDist: 160,
    despawnDist: 230,
  },

  detection: {
    policeViewRange: 38,
    witnessRange: 24,
    witnessReportDelaySec: 1.5,
    witnessProbability: 0.85,
    pursuitRouteUpdateSec: 1.5,
  },

  timers: {
    searchDurationSec: 18,
    cooldownPerLevelSec: 16,
    warningGraceSec: 6,
  },

  arrest: {
    radiusM: 3.4,
    maxPlayerSpeedMs: 1.8,
  },

  roadblocks: {
    minWantedLevel: 3,
    maxActive: 2,
    spawnDistM: 48,
  },

  stations: {
    'shaheb-bazar': {
      id: 'station_shaheb_bazar',
      name: 'Shaheb Bazar Fictional Civic Post',
      anchor: { x: -34, z: -28 },
    },
    'padma-para': {
      id: 'station_padma_para',
      name: 'Padma Para Fictional Outpost',
      anchor: { x: -24, z: -24 },
    },
  },

  offences: {
    UNAUTHORIZED_VEHICLE: {
      id: 'UNAUTHORIZED_VEHICLE',
      label: 'Unauthorized Vehicle Use',
      severity: 2,
      wantedPoints: 15,
      detectionRadius: 24,
      cooldownSec: 8,
      requiresWitness: true,
      fine: 100,
    },
    RECKLESS_DRIVING: {
      id: 'RECKLESS_DRIVING',
      label: 'Reckless Driving',
      severity: 1,
      wantedPoints: 10,
      detectionRadius: 22,
      cooldownSec: 10,
      requiresWitness: true,
      fine: 50,
    },
    VEHICLE_COLLISION: {
      id: 'VEHICLE_COLLISION',
      label: 'Significant Vehicle Collision',
      severity: 2,
      wantedPoints: 18,
      detectionRadius: 24,
      cooldownSec: 5,
      requiresWitness: true,
      fine: 150,
    },
    PEDESTRIAN_COLLISION: {
      id: 'PEDESTRIAN_COLLISION',
      label: 'Pedestrian Impact',
      severity: 3,
      wantedPoints: 30,
      detectionRadius: 26,
      cooldownSec: 4,
      requiresWitness: false,
      fine: 300,
    },
    PROPERTY_DAMAGE: {
      id: 'PROPERTY_DAMAGE',
      label: 'Protected Property Damage',
      severity: 2,
      wantedPoints: 15,
      detectionRadius: 22,
      cooldownSec: 6,
      requiresWitness: true,
      fine: 120,
    },
    IGNORE_WARNING: {
      id: 'IGNORE_WARNING',
      label: 'Ignoring Police Warning',
      severity: 2,
      wantedPoints: 20,
      detectionRadius: 30,
      cooldownSec: 8,
      requiresWitness: false,
      fine: 150,
    },
    RESISTING_ARREST: {
      id: 'RESISTING_ARREST',
      label: 'Evading / Resisting Arrest',
      severity: 3,
      wantedPoints: 25,
      detectionRadius: 35,
      cooldownSec: 10,
      requiresWitness: false,
      fine: 250,
    },
    RESTRICTED_ZONE: {
      id: 'RESTRICTED_ZONE',
      label: 'Restricted Zone Trespass',
      severity: 2,
      wantedPoints: 20,
      detectionRadius: 20,
      cooldownSec: 10,
      requiresWitness: false,
      fine: 150,
    },
  },
};
