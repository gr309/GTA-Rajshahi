/**
 * Central registry of supported vehicle categories, default configs,
 * and JSON config paths under public/assets/vehicles/.
 */
export const VEHICLE_DEFAULTS = {
  'auto-rickshaw': {
    id: 'auto-rickshaw',
    name: 'Electric Auto-Rickshaw',
    category: 'auto-rickshaw',
    configUrl: '/assets/vehicles/auto-rickshaw/vehicle.config.json',
    modelUrl: null,
    dimensions: { width: 1.38, height: 1.78, length: 2.75 },
    wheelRadius: 0.24,
    wheelbase: 1.9,
    maxSpeedKmh: 35,
    reverseMaxKmh: 12,
    acceleration: 5.8,
    brakeDecel: 13.0,
    handbrakeDecel: 18.0,
    rollingDrag: 1.6,
    maxSteerAngle: 0.62,
    steerSpeed: 4.2,
    highSpeedSteerFactor: 0.72,
    lateralGrip: 9.5,
    driverSeat: { x: 0, y: 0.08, z: 0.48 },
    exitOffsets: [
      { x: -1.25, y: 0, z: 0.35 },
      { x: 1.25, y: 0, z: 0.35 },
      { x: 0, y: 0, z: -2.1 },
    ],
    camera: {
      chaseDistance: 4.6,
      chaseHeight: 2.1,
      nearDistance: 3.4,
      nearHeight: 1.75,
      driverOffset: { x: 0, y: 1.38, z: 0.55 },
    },
    audio: { type: 'electric', baseFreq: 95, maxFreq: 280, hornFreq: [420, 520] },
  },
  sedan: {
    id: 'sedan',
    name: 'Urban Sedan',
    category: 'sedan',
    configUrl: '/assets/vehicles/sedan/vehicle.config.json',
    modelUrl: '/assets/vehicles/sedan/sedan.glb',
    dimensions: { width: 1.84, height: 1.48, length: 4.35 },
    wheelRadius: 0.30,
    wheelbase: 2.65,
    maxSpeedKmh: 100,
    reverseMaxKmh: 24,
    acceleration: 8.4,
    brakeDecel: 17.0,
    handbrakeDecel: 22.0,
    rollingDrag: 1.2,
    maxSteerAngle: 0.52,
    steerSpeed: 3.6,
    highSpeedSteerFactor: 0.34,
    lateralGrip: 8.2,
    driverSeat: { x: -0.34, y: -0.22, z: 0.14 },
    exitOffsets: [
      { x: -1.48, y: 0, z: 0.15 },
      { x: 1.48, y: 0, z: 0.15 },
      { x: 0, y: 0, z: -2.85 },
    ],
    camera: {
      chaseDistance: 5.8,
      chaseHeight: 2.25,
      nearDistance: 4.2,
      nearHeight: 1.75,
      driverOffset: { x: -0.38, y: 1.18, z: 0.32 },
    },
    audio: { type: 'combustion', baseFreq: 52, maxFreq: 175, hornFreq: [340, 425] },
  },
  motorcycle: {
    id: 'motorcycle',
    name: 'Commuter Motorcycle',
    category: 'motorcycle',
    configUrl: '/assets/vehicles/motorcycle/vehicle.config.json',
    modelUrl: '/assets/vehicles/motorcycle/motorcycle.glb',
    dimensions: { width: 0.86, height: 1.15, length: 2.10 },
    wheelRadius: 0.30,
    wheelbase: 1.45,
    maxSpeedKmh: 80,
    reverseMaxKmh: 8,
    acceleration: 9.2,
    brakeDecel: 16.0,
    handbrakeDecel: 20.0,
    rollingDrag: 1.3,
    maxSteerAngle: 0.56,
    steerSpeed: 4.5,
    highSpeedSteerFactor: 0.42,
    lateralGrip: 10.0,
    maxLeanAngle: 0.42,
    driverSeat: { x: 0, y: 0.34, z: -0.36 },
    exitOffsets: [
      { x: -1.05, y: 0, z: 0 },
      { x: 1.05, y: 0, z: 0 },
      { x: 0, y: 0, z: -1.65 },
    ],
    camera: {
      chaseDistance: 4.1,
      chaseHeight: 1.85,
      nearDistance: 3.0,
      nearHeight: 1.5,
      driverOffset: { x: 0, y: 1.34, z: 0.2 },
    },
    audio: { type: 'motorcycle', baseFreq: 72, maxFreq: 240, hornFreq: [480, 480] },
  },
};

export class VehicleRegistry {
  static getDefaults(typeId) {
    const def = VEHICLE_DEFAULTS[typeId];
    if (!def) {
      throw new Error(`Unknown vehicle type "${typeId}".`);
    }
    return structuredClone(def);
  }

  static listTypes() {
    return Object.keys(VEHICLE_DEFAULTS);
  }
}
