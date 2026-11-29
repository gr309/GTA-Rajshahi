import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const ANIMATION_STATES = /** @type {const} */ ([
  'IDLE',
  'WALK',
  'RUN',
  'JUMP',
  'FALL',
  'LAND',
  'DRIVING',
]);

/**
 * Loads and normalizes rigged GLTF/GLB human characters and embedded or separate
 * animation clips from a declarative character.config.json file.
 */
export class CharacterLoader {
  /**
   * Validate character configuration schema.
   * @param {any} data
   * @returns {object}
   */
  static validateConfig(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Character config must be a JSON object.');
    }
    if (typeof data.modelUrl !== 'string' || data.modelUrl.trim().length === 0) {
      throw new Error('Character config missing valid "modelUrl".');
    }
    if (typeof data.targetHeight !== 'number' || data.targetHeight <= 0) {
      throw new Error('Character config missing positive "targetHeight".');
    }
    if (data.facingOffsetYaw !== undefined && typeof data.facingOffsetYaw !== 'number') {
      throw new Error('Character config "facingOffsetYaw" must be a number.');
    }
    if (!data.animationClips || typeof data.animationClips !== 'object') {
      throw new Error('Character config missing "animationClips" map.');
    }
    return data;
  }

  /**
   * Normalize a loaded GLTF scene root so:
   * - Height matches `targetHeight` (default 1.80 m)
   * - Model faces +Z after `facingOffsetYaw`
   * - Feet align flush at Y = 0 and centered horizontally at X = 0, Z = 0
   * - Meshes cast/receive shadows cleanly
   *
   * @param {THREE.Object3D} modelScene
   * @param {{ targetHeight?: number, facingOffsetYaw?: number }} [opts]
   * @returns {{ root: THREE.Group, scale: number, originalHeight: number }}
   */
  static normalizeModel(modelScene, opts = {}) {
    const targetHeight = opts.targetHeight ?? 1.8;
    const facingOffsetYaw = opts.facingOffsetYaw ?? 0;

    const normalizedRoot = new THREE.Group();
    normalizedRoot.name = 'NormalizedCharacter';

    const orientWrapper = new THREE.Group();
    orientWrapper.name = 'CharacterOrientation';
    orientWrapper.rotation.y = facingOffsetYaw;
    orientWrapper.add(modelScene);
    normalizedRoot.add(orientWrapper);

    normalizedRoot.updateMatrixWorld(true);
    const initialBox = new THREE.Box3().setFromObject(normalizedRoot);
    const rawHeight = initialBox.max.y - initialBox.min.y;
    const scale = rawHeight > 1e-4 ? targetHeight / rawHeight : 1.0;

    orientWrapper.scale.setScalar(scale);
    normalizedRoot.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(normalizedRoot);
    const centerX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
    const centerZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;

    // Shift orientWrapper in normalizedRoot space so feet sit at Y = 0
    orientWrapper.position.set(-centerX, -scaledBox.min.y, -centerZ);
    normalizedRoot.updateMatrixWorld(true);

    modelScene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        // Prevent bind-pose frustum culling glitches on animated SkinnedMeshes
        if (/** @type {any} */ (child).isSkinnedMesh) {
          child.frustumCulled = false;
        }
      }
    });

    return {
      root: normalizedRoot,
      scale,
      originalHeight: rawHeight,
    };
  }

  /**
   * Build normalized state-to-clip mapping from embedded clips and optional separate GLB clips.
   * @param {object} config
   * @param {THREE.AnimationClip[]} embeddedClips
   * @param {Record<string, THREE.AnimationClip>} [separateClips]
   */
  static buildClipBindings(config, embeddedClips, separateClips = {}) {
    /** @type {Record<string, { clip: THREE.AnimationClip, speed: number, loop: boolean, referenceSpeed?: number }>} */
    const bindings = {};
    const byName = new Map();
    for (const clip of embeddedClips) {
      byName.set(clip.name, clip);
    }

    for (const state of ANIMATION_STATES) {
      const entry = config.animationClips?.[state];
      let clip = null;

      if (separateClips[state]) {
        clip = separateClips[state];
      } else if (entry?.clip && byName.has(entry.clip)) {
        clip = byName.get(entry.clip);
      }

      if (clip) {
        bindings[state] = {
          clip,
          speed: typeof entry?.speed === 'number' ? entry.speed : 1.0,
          loop: entry?.loop !== undefined ? Boolean(entry.loop) : true,
          referenceSpeed:
            typeof entry?.referenceSpeed === 'number' ? entry.referenceSpeed : undefined,
        };
      }
    }

    return bindings;
  }

  /**
   * Fetch character config and load GLTF/GLB model + animations.
   * Never throws on missing/corrupted assets: returns a fallback status instead.
   * @param {string} configUrl
   * @returns {Promise<{
   *   status: 'loaded' | 'fallback',
   *   isFallback: boolean,
   *   name: string,
   *   root?: THREE.Group,
   *   clips?: THREE.AnimationClip[],
   *   clipBindings?: Record<string, any>,
   *   error?: string
   * }>}
   */
  static async loadCharacter(configUrl) {
    try {
      const res = await fetch(configUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching character config`);
      }
      const rawConfig = await res.json();
      const config = CharacterLoader.validateConfig(rawConfig);

      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(config.modelUrl);
      if (!gltf?.scene) {
        throw new Error('GLTF file does not contain a valid scene.');
      }

      const normalized = CharacterLoader.normalizeModel(gltf.scene, {
        targetHeight: config.targetHeight,
        facingOffsetYaw: config.facingOffsetYaw ?? 0,
      });

      /** @type {Record<string, THREE.AnimationClip>} */
      const separateClips = {};
      const sepMap = config.separateAnimations ?? {};
      for (const [state, animUrl] of Object.entries(sepMap)) {
        if (typeof animUrl !== 'string' || !animUrl) continue;
        try {
          const animGltf = await loader.loadAsync(animUrl);
          if (animGltf.animations?.length > 0) {
            separateClips[state] = animGltf.animations[0];
          }
        } catch (animErr) {
          console.warn(`[CharacterLoader] Optional animation "${state}" failed (${animUrl}):`, animErr);
        }
      }

      const embeddedClips = gltf.animations ?? [];
      const clipBindings = CharacterLoader.buildClipBindings(
        config,
        embeddedClips,
        separateClips
      );

      return {
        status: 'loaded',
        isFallback: false,
        name: config.name ?? 'GLB Character',
        root: normalized.root,
        clips: embeddedClips,
        clipBindings,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[CharacterLoader] Falling back to procedural character: ${message}`);
      return {
        status: 'fallback',
        isFallback: true,
        name: 'Procedural Fallback',
        error: message,
      };
    }
  }
}
