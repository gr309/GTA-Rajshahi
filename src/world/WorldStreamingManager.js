import * as THREE from 'three';
import { STREAMING_CONFIG } from '../config/streaming.config.js';
import { WorldCoordinateSystem } from './WorldCoordinateSystem.js';
import { WorldChunk, CHUNK_STATES } from './WorldChunk.js';
import { ChunkLoader } from './ChunkLoader.js';
import { ChunkBuilder } from './ChunkBuilder.js';
import { ChunkResourceManager } from './ChunkResourceManager.js';

/**
 * Dynamic chunk streaming orchestrator:
 * - Tracks player position & velocity direction
 * - Loads current & adjacent chunks, prefetches ahead
 * - Unloads distant chunks with hysteresis & disposes resources
 * - Bounds main-thread chunk building per frame
 * - Supports failure simulation & retry recovery
 */
export class WorldStreamingManager {
  /**
   * @param {{
   *   scene: import('three').Scene,
   *   rootGroup: import('three').Group,
   *   assets: import('../core/AssetManager.js').AssetManager,
   *   physics: import('../physics/PhysicsWorld.js').PhysicsWorld | null,
   *   presetId?: string,
   * }} deps
   */
  constructor(deps) {
    this.scene = deps.scene;
    this.rootGroup = deps.rootGroup;
    this.assets = deps.assets;
    this.physics = deps.physics;

    this.resources = new ChunkResourceManager();
    this.coords = new WorldCoordinateSystem();
    this.manifest = null;
    this.roadIndex = null;
    this.landmarks = [];
    this.baseUrl = '';

    /** @type {Map<string, WorldChunk>} */
    this.chunks = new Map();
    /** @type {ChunkLoader | null} */
    this.loader = null;
    /** @type {ChunkBuilder | null} */
    this.builder = null;

    this.activeRadius = 1;
    this.prefetchRadius = 2;
    this.unloadRadius = 2;
    this.maxBuildsPerFrame = 1;
    this.hysteresisMeters = STREAMING_CONFIG.hysteresisMeters;
    this.applyPreset(deps.presetId ?? 'medium');

    this.currentChunkId = null;
    this._fetchQueue = [];
    this._buildQueue = [];
    this._debugGroup = null;
    this.showDebugBounds = false;

    this.lastChunkFetchMs = 0;
    this.lastChunkBuildMs = 0;
  }

  applyPreset(presetId = 'medium') {
    const p = STREAMING_CONFIG.presets[presetId] ?? STREAMING_CONFIG.presets.medium;
    this.activeRadius = p.activeRadius;
    this.prefetchRadius = p.prefetchRadius;
    this.unloadRadius = p.unloadRadius;
    this.maxBuildsPerFrame = p.maxBuildsPerFrame;
  }

  /**
   * Load manifest, landmarks, and global road-index, then synchronously stream initial chunks around spawn.
   * @param {string} baseUrl e.g. '/worlds/rajshahi'
   */
  async initWorld(baseUrl, customLandmarks = new Map(), overrides = { landmarks: [] }) {
    this.dispose();
    this.baseUrl = baseUrl.replace(/\/$/, '');

    const [manifestRes, roadIdxRes, lmRes] = await Promise.all([
      fetch(`${this.baseUrl}/manifest.json`),
      fetch(`${this.baseUrl}/navigation/road-index.json`),
      fetch(`${this.baseUrl}/landmarks.json`).catch(() => null),
    ]);
    if (!manifestRes.ok) throw new Error(`Failed to load world manifest: HTTP ${manifestRes.status}`);
    if (!roadIdxRes.ok) throw new Error(`Failed to load world road-index: HTTP ${roadIdxRes.status}`);

    this.manifest = await manifestRes.json();
    this.roadIndex = await roadIdxRes.json();
    if (lmRes?.ok) {
      const lmJson = await lmRes.json();
      this.landmarks = lmJson.landmarks ?? [];
    } else {
      this.landmarks = [];
    }

    this.coords = new WorldCoordinateSystem(
      this.manifest.origin?.lat ?? 24.365344,
      this.manifest.origin?.lon ?? 88.599947,
      this.manifest.chunkSize ?? STREAMING_CONFIG.chunkSize
    );

    for (const entry of this.manifest.chunks ?? []) {
      this.chunks.set(entry.id, new WorldChunk(entry));
    }

    this.loader = new ChunkLoader({
      baseUrl: this.baseUrl,
      maxConcurrent: STREAMING_CONFIG.maxConcurrentRequests,
    });
    this.builder = new ChunkBuilder({
      assets: this.assets,
      physics: this.physics,
      resourceManager: this.resources,
      customLandmarks,
      overrides,
    });

    const spawn = this.manifest.spawn ?? { x: 0, z: 0 };
    await this.ensureChunksAround(spawn.x, spawn.z, 1);
  }

  /**
   * Synchronously fetch and build all chunks within `radius` around (x, z) — used on initial load or save load.
   */
  async ensureChunksAround(x, z, radius = this.activeRadius) {
    const { cx, cz } = this.coords.worldToChunk(x, z);
    this.currentChunkId = WorldCoordinateSystem.chunkId(cx, cz);

    const targets = [];
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const id = WorldCoordinateSystem.chunkId(cx + dx, cz + dz);
        const c = this.chunks.get(id);
        if (c) targets.push(c);
      }
    }

    await Promise.all(
      targets.map(async (c) => {
        if (c.state === CHUNK_STATES.UNLOADED || c.state === CHUNK_STATES.ERROR) {
          await this.loader.loadChunkData(c).catch(() => null);
        }
        if (c.state === CHUNK_STATES.READY && c.data) {
          const grp = this.builder.buildChunk(c);
          if (grp) this.rootGroup.add(grp);
          this.lastChunkFetchMs = c.fetchMs;
          this.lastChunkBuildMs = c.buildMs;
        }
        c.lastActiveAt = Date.now();
      })
    );
    this._refreshDebugVisuals();
  }

  /**
   * Per-frame streaming update: queue nearby/ahead chunks, pump fetches, build up to budget, unload distant chunks.
   */
  update(playerPos, velocity = { x: 0, z: 0 }) {
    if (!this.manifest || !this.loader || !this.builder) return;
    const { cx, cz } = this.coords.worldToChunk(playerPos.x, playerPos.z);
    this.currentChunkId = WorldCoordinateSystem.chunkId(cx, cz);

    const speed = Math.hypot(velocity.x ?? 0, velocity.z ?? 0);
    const aheadDx = speed > 2 ? Math.sign(velocity.x) : 0;
    const aheadDz = speed > 2 ? Math.sign(velocity.z) : 0;

    // 1. Identify desired chunks within prefetchRadius, prioritized by distance & forward heading
    const desired = [];
    const reqRadius = Math.max(this.activeRadius, this.prefetchRadius);
    for (let dx = -reqRadius; dx <= reqRadius; dx++) {
      for (let dz = -reqRadius; dz <= reqRadius; dz++) {
        const id = WorldCoordinateSystem.chunkId(cx + dx, cz + dz);
        const chunk = this.chunks.get(id);
        if (!chunk) continue;
        chunk.lastActiveAt = Date.now();
        const dist = Math.hypot(dx, dz);
        const forwardBias = dx * aheadDx + dz * aheadDz > 0 ? -0.4 : 0;
        if (chunk.state === CHUNK_STATES.UNLOADED) {
          desired.push({ chunk, priority: dist + forwardBias });
        } else if (chunk.state === CHUNK_STATES.READY && !this._buildQueue.includes(chunk)) {
          this._buildQueue.push(chunk);
        }
      }
    }
    desired.sort((a, b) => a.priority - b.priority);

    // 2. Pump async fetches up to maxConcurrent
    for (const item of desired) {
      if (this.loader.inFlightCount >= this.loader.maxConcurrent) break;
      const c = item.chunk;
      c.state = CHUNK_STATES.QUEUED;
      this.loader
        .loadChunkData(c)
        .then((data) => {
          if (data && c.state === CHUNK_STATES.READY && !this._buildQueue.includes(c)) {
            this.lastChunkFetchMs = c.fetchMs;
            this._buildQueue.push(c);
          }
        })
        .catch(() => {});
    }

    // 3. Build up to maxBuildsPerFrame chunks synchronously (nearest first)
    this._buildQueue.sort((a, b) => {
      const da = Math.hypot(a.cx - cx, a.cz - cz);
      const db = Math.hypot(b.cx - cx, b.cz - cz);
      return da - db;
    });
    let built = 0;
    while (this._buildQueue.length > 0 && built < this.maxBuildsPerFrame) {
      const c = this._buildQueue.shift();
      if (!c || c.state !== CHUNK_STATES.READY || !c.data) continue;
      const grp = this.builder.buildChunk(c);
      if (grp) this.rootGroup.add(grp);
      this.lastChunkBuildMs = c.buildMs;
      built += 1;
    }

    // 4. Unload distant chunks beyond unloadRadius + hysteresis (never unload current chunk!)
    const chunkSize = this.coords.chunkSize;
    const maxDistMeters = (this.unloadRadius + 0.5) * chunkSize + this.hysteresisMeters;
    for (const c of this.chunks.values()) {
      if (c.id === this.currentChunkId) continue;
      const wb = c.worldBounds;
      const distMeters = Math.hypot(playerPos.x - wb.centerX, playerPos.z - wb.centerZ);
      if (distMeters > maxDistMeters && (c.state === CHUNK_STATES.ACTIVE || c.state === CHUNK_STATES.READY || c.state === CHUNK_STATES.FETCHING)) {
        this.loader.abortChunk(c.id);
        this.resources.disposeChunk(c, this.rootGroup, this.physics);
        c.state = CHUNK_STATES.UNLOADED;
      }
    }

    if (built > 0) this._refreshDebugVisuals();
  }

  /** Retry a failed chunk (Scenario H recovery). */
  async retryChunk(chunkId) {
    const c = this.chunks.get(chunkId);
    if (!c) return false;
    this.loader?.simulatedFailures.delete(chunkId);
    c.state = CHUNK_STATES.UNLOADED;
    c.error = null;
    await this.loader.loadChunkData(c);
    if (c.state === CHUNK_STATES.READY && c.data) {
      const grp = this.builder.buildChunk(c);
      if (grp) this.rootGroup.add(grp);
      this._refreshDebugVisuals();
      return true;
    }
    return false;
  }

  isPositionChunkReady(x, z) {
    if (!this.manifest) return true;
    const { cx, cz } = this.coords.worldToChunk(x, z);
    const id = WorldCoordinateSystem.chunkId(cx, cz);
    const c = this.chunks.get(id);
    if (!c) return true; // outside chunk grid
    return c.state === CHUNK_STATES.ACTIVE;
  }

  setDebugBoundsVisible(visible) {
    this.showDebugBounds = Boolean(visible);
    this._refreshDebugVisuals();
  }

  _refreshDebugVisuals() {
    if (this._debugGroup) {
      this.rootGroup.remove(this._debugGroup);
      this._debugGroup.traverse((o) => o.geometry?.dispose?.());
      this._debugGroup = null;
    }
    if (!this.showDebugBounds || !this.manifest) return;

    const grp = new THREE.Group();
    grp.name = 'ChunkBoundaryDebug';
    const matActive = new THREE.LineBasicMaterial({ color: 0x10b981 });
    const matError = new THREE.LineBasicMaterial({ color: 0xef4444 });
    const matUnloaded = new THREE.LineBasicMaterial({ color: 0x64748b });

    for (const c of this.chunks.values()) {
      const wb = c.worldBounds;
      const pts = [
        new THREE.Vector3(wb.minX, 0.35, wb.minZ),
        new THREE.Vector3(wb.maxX, 0.35, wb.minZ),
        new THREE.Vector3(wb.maxX, 0.35, wb.maxZ),
        new THREE.Vector3(wb.minX, 0.35, wb.maxZ),
        new THREE.Vector3(wb.minX, 0.35, wb.minZ),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = c.state === CHUNK_STATES.ACTIVE ? matActive : c.state === CHUNK_STATES.ERROR ? matError : matUnloaded;
      grp.add(new THREE.Line(geo, mat));
    }
    this._debugGroup = grp;
    this.rootGroup.add(grp);
  }

  getDebugStats() {
    let active = 0;
    let prefetched = 0;
    let errored = 0;
    let colliders = 0;
    for (const c of this.chunks.values()) {
      if (c.state === CHUNK_STATES.ACTIVE) {
        active += 1;
        colliders += c.colliderCount;
      } else if (c.state === CHUNK_STATES.READY || c.state === CHUNK_STATES.FETCHING || c.state === CHUNK_STATES.QUEUED) {
        prefetched += 1;
      } else if (c.state === CHUNK_STATES.ERROR) {
        errored += 1;
      }
    }
    return {
      currentChunkId: this.currentChunkId ?? '-',
      activeChunks: active,
      prefetchedChunks: prefetched,
      erroredChunks: errored,
      queueLength: (this.loader?.inFlightCount ?? 0) + this._buildQueue.length,
      chunkColliders: colliders,
      fetchMs: Number(this.lastChunkFetchMs.toFixed(1)),
      buildMs: Number(this.lastChunkBuildMs.toFixed(1)),
      resources: this.resources.getStats(),
    };
  }

  dispose() {
    this.loader?.abortAll();
    if (this._debugGroup) {
      this.rootGroup.remove(this._debugGroup);
      this._debugGroup = null;
    }
    for (const c of this.chunks.values()) {
      this.resources.disposeChunk(c, this.rootGroup, this.physics);
    }
    this.chunks.clear();
    this.resources.disposeAllShared();
    this._buildQueue = [];
    this.manifest = null;
    this.roadIndex = null;
    this.currentChunkId = null;
  }
}
