import * as THREE from 'three';

/**
 * Manages procedural textures, cached materials, shared geometries,
 * and clean GPU resource disposal across cached and scene-owned meshes.
 */
export class AssetManager {
  constructor() {
    /** @type {Map<string, THREE.Texture>} */
    this._textures = new Map();
    /** @type {Map<string, THREE.Material>} */
    this._materials = new Map();
    /** @type {Map<string, THREE.BufferGeometry>} */
    this._geometries = new Map();
  }

  /**
   * Retrieve or build a cached procedural CanvasTexture.
   * @param {string} key
   * @param {(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void} drawFn
   * @param {{ width?: number, height?: number, repeatX?: number, repeatY?: number, srgb?: boolean }} [opts]
   * @returns {THREE.CanvasTexture}
   */
  getCanvasTexture(key, drawFn, opts = {}) {
    if (this._textures.has(key)) {
      return /** @type {THREE.CanvasTexture} */ (this._textures.get(key));
    }

    if (typeof document === 'undefined') {
      const tex = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
      tex.needsUpdate = true;
      this._textures.set(key, tex);
      return /** @type {any} */ (tex);
    }

    const width = opts.width ?? 256;
    const height = opts.height ?? 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawFn(ctx, canvas);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    if (opts.repeatX || opts.repeatY) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
    } else {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
    }
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    this._textures.set(key, texture);
    return texture;
  }

  /**
   * Cache a shared material by key.
   * @template {THREE.Material} T
   * @param {string} key
   * @param {() => T} factory
   * @returns {T}
   */
  getMaterial(key, factory) {
    if (this._materials.has(key)) {
      return /** @type {T} */ (this._materials.get(key));
    }
    const mat = factory();
    this._materials.set(key, mat);
    return mat;
  }

  /**
   * Cache a shared geometry by key.
   * @template {THREE.BufferGeometry} T
   * @param {string} key
   * @param {() => T} factory
   * @returns {T}
   */
  getGeometry(key, factory) {
    if (this._geometries.has(key)) {
      return /** @type {T} */ (this._geometries.get(key));
    }
    const geo = factory();
    this._geometries.set(key, geo);
    return geo;
  }

  /**
   * Traverse an Object3D hierarchy (such as the scene) and dispose
   * any geometries, materials, or textures not yet disposed.
   * @param {THREE.Object3D} root
   */
  disposeSceneResources(root) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if ('map' in mat && mat.map instanceof THREE.Texture) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    });
  }

  /** Dispose all cached textures, materials, and geometries. */
  dispose() {
    for (const tex of this._textures.values()) tex.dispose();
    for (const mat of this._materials.values()) mat.dispose();
    for (const geo of this._geometries.values()) geo.dispose();
    this._textures.clear();
    this._materials.clear();
    this._geometries.clear();
  }
}
