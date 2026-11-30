/**
 * Tracks chunk-owned Three.js geometries, materials, static colliders, and shared ref-counted assets.
 */
export class ChunkResourceManager {
  constructor() {
    /** @type {Map<string, { refs: number, resource: any }>} */
    this.sharedResources = new Map();
    /** @type {Set<string>} */
    this.activeChunkIds = new Set();
    this.totalGeometriesDisposed = 0;
    this.totalMaterialsDisposed = 0;
  }

  acquireShared(key, factory) {
    let entry = this.sharedResources.get(key);
    if (!entry) {
      entry = { refs: 0, resource: factory() };
      this.sharedResources.set(key, entry);
    }
    entry.refs += 1;
    return entry.resource;
  }

  releaseShared(key) {
    const entry = this.sharedResources.get(key);
    if (!entry) return;
    entry.refs -= 1;
    if (entry.refs <= 0) {
      entry.resource?.dispose?.();
      this.sharedResources.delete(key);
    }
  }

  registerChunk(chunk) {
    this.activeChunkIds.add(chunk.id);
  }

  /**
   * Dispose all Three.js meshes/geometries/materials owned by `chunk` and remove its colliders.
   * Shared materials/textures tracked in `sharedResources` are never disposed here.
   */
  disposeChunk(chunk, parentGroup, physics = null) {
    this.activeChunkIds.delete(chunk.id);
    if (physics?.removeCollidersByOwner) {
      physics.removeCollidersByOwner(chunk.id);
    }
    if (chunk.group) {
      parentGroup?.remove(chunk.group);
      chunk.group.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
          this.totalGeometriesDisposed += 1;
        }
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const m of mats) {
          if (m && !m.userData?.sharedResource && typeof m.dispose === 'function') {
            m.dispose();
            this.totalMaterialsDisposed += 1;
          }
        }
      });
      chunk.group = null;
    }
    chunk.data = null;
    chunk.colliderCount = 0;
  }

  disposeAllShared() {
    for (const entry of this.sharedResources.values()) {
      entry.resource?.dispose?.();
    }
    this.sharedResources.clear();
    this.activeChunkIds.clear();
  }

  getStats() {
    return {
      activeChunks: this.activeChunkIds.size,
      sharedRefs: this.sharedResources.size,
      geometriesDisposed: this.totalGeometriesDisposed,
      materialsDisposed: this.totalMaterialsDisposed,
    };
  }
}
