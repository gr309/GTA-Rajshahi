import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Loads visual-overrides.json and optional custom GLB landmark models.
 * Handles missing override files or missing GLB assets gracefully by falling back
 * to procedural L2 civic buildings.
 */
export class LandmarkLoader {
  /**
   * Fetch and validate visual-overrides.json if available.
   * @param {string} url
   * @returns {Promise<{ heightOverrides: Record<string, number>, landmarks: Array<object> }>}
   */
  static async loadOverrides(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        return { heightOverrides: {}, landmarks: [] };
      }
      const data = await res.json();
      return LandmarkLoader.validateOverrides(data);
    } catch {
      return { heightOverrides: {}, landmarks: [] };
    }
  }

  /**
   * Validate landmark override schema.
   * @param {any} data
   */
  static validateOverrides(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Visual overrides must be a JSON object.');
    }
    const heightOverrides =
      data.heightOverrides && typeof data.heightOverrides === 'object'
        ? data.heightOverrides
        : {};
    const landmarks = Array.isArray(data.landmarks) ? data.landmarks : [];
    for (const lm of landmarks) {
      if (!lm || typeof lm.id !== 'string') {
        throw new Error('Landmark override entry missing string "id".');
      }
    }
    return { heightOverrides, landmarks };
  }

  /**
   * Attempt to load custom GLB models for any landmark entry defining a non-null `modelUrl`.
   * Returns a Map<buildingId, { root: THREE.Group, entry: object }>.
   * Missing or broken GLB files log a warning and fall back cleanly.
   * @param {Array<object>} landmarks
   */
  static async loadCustomLandmarkModels(landmarks) {
    /** @type {Map<string, { root: THREE.Group, entry: object }>} */
    const loaded = new Map();
    const withModels = (landmarks ?? []).filter(
      (lm) => typeof lm.modelUrl === 'string' && lm.modelUrl.trim().length > 0
    );
    if (withModels.length === 0) return loaded;

    const loader = new GLTFLoader();
    for (const lm of withModels) {
      try {
        const gltf = await loader.loadAsync(lm.modelUrl);
        if (!gltf?.scene) throw new Error('GLTF missing scene');

        const wrapper = new THREE.Group();
        wrapper.name = `Landmark_${lm.id}`;
        const model = gltf.scene;
        model.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });

        const s = typeof lm.scale === 'number' ? lm.scale : 1.0;
        model.scale.setScalar(s);
        wrapper.add(model);

        const pos = lm.position ?? { x: 0, y: 0, z: 0 };
        wrapper.position.set(
          pos.x ?? 0,
          (pos.y ?? 0) + (lm.verticalOffset ?? 0),
          pos.z ?? 0
        );
        wrapper.rotation.y = lm.rotationY ?? 0;

        loaded.set(lm.id, { root: wrapper, entry: lm });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[LandmarkLoader] Landmark "${lm.id}" failed (${lm.modelUrl}), using procedural fallback: ${msg}`);
      }
    }
    return loaded;
  }
}
