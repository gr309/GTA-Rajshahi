import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VehicleRegistry } from './VehicleRegistry.js';

/**
 * Validates and loads vehicle.config.json and optional GLB models,
 * falling back cleanly to procedural vehicle builders when modelUrl is null or fails.
 */
export class VehicleAssetLoader {
  /**
   * Validate a vehicle configuration object.
   * @param {any} data
   */
  static validateConfig(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Vehicle config must be an object.');
    }
    if (typeof data.id !== 'string' || !data.id) {
      throw new Error('Vehicle config missing string "id".');
    }
    if (
      !data.dimensions ||
      data.dimensions.width <= 0 ||
      data.dimensions.height <= 0 ||
      data.dimensions.length <= 0
    ) {
      throw new Error(`Vehicle config "${data.id}" missing positive dimensions.`);
    }
    if (typeof data.maxSpeedKmh !== 'number' || data.maxSpeedKmh <= 0) {
      throw new Error(`Vehicle config "${data.id}" missing positive maxSpeedKmh.`);
    }
    if (!data.driverSeat || typeof data.driverSeat.x !== 'number') {
      throw new Error(`Vehicle config "${data.id}" missing driverSeat.`);
    }
    return data;
  }

  /**
   * Load and validate vehicle config for a given typeId, merging with defaults.
   * Falls back to registry defaults if network fetch fails.
   * @param {string} typeId
   */
  static async loadConfig(typeId) {
    const fallback = VehicleRegistry.getDefaults(typeId);
    try {
      const res = await fetch(fallback.configUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const merged = { ...fallback, ...json };
      return VehicleAssetLoader.validateConfig(merged);
    } catch {
      return fallback;
    }
  }

  /**
   * Attempt to load an external GLB vehicle model if `config.modelUrl` is defined.
   * Returns `{ root, isFallback: false }` on success, or `{ root: null, isFallback: true }` on missing/broken asset.
   * @param {object} config
   * @returns {Promise<{ root: THREE.Group | null, isFallback: boolean, error?: string }>}
   */
  static async loadGLBModel(config) {
    if (!config?.modelUrl) {
      return { root: null, isFallback: true, wheels: [], steerPivots: [] };
    }
    try {
      const res = await fetch(config.modelUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = await res.arrayBuffer();
      const loader = new GLTFLoader();
      const gltf = await loader.parseAsync(buffer, '');
      if (!gltf?.scene) throw new Error('GLTF missing scene');

      const root = new THREE.Group();
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetLen = config.dimensions?.length ?? size.z;
      const scale = size.z > 0.05 ? targetLen / size.z : 1.0;
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z;
      model.position.y -= scaledBox.min.y;

      const wheels = [];
      const steerPivots = [];

      model.traverse((obj) => {
        const name = (obj.name || '').toLowerCase();
        if (/^wheel[-_]?(fl|fr|rl|rr|f|r|front|rear)$/.test(name)) {
          wheels.push(obj);
        } else if (/^steer[-_]?(fl|fr|f|front)$/.test(name)) {
          steerPivots.push(obj);
        }
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      root.add(model);
      return { root, isFallback: false, wheels, steerPivots };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[VehicleAssetLoader] Falling back to procedural model for "${config.id}": ${msg}`);
      return { root: null, isFallback: true, wheels: [], steerPivots: [], error: msg };
    }
  }
}
