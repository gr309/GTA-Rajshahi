import * as THREE from 'three';
import { GeoRoadGenerator } from './geo/GeoRoadGenerator.js';
import { GeoBuildingGenerator } from './geo/GeoBuildingGenerator.js';
import { GeoEnvironmentGenerator } from './geo/GeoEnvironmentGenerator.js';
import { BuildingHeightEstimator } from './geo/BuildingHeightEstimator.js';
import { CHUNK_STATES } from './WorldChunk.js';

/**
 * Builds Three.js scene group and static physics colliders for a single 250x250m chunk.
 */
export class ChunkBuilder {
  /**
   * @param {{
   *   assets: import('../core/AssetManager.js').AssetManager,
   *   physics: import('../physics/PhysicsWorld.js').PhysicsWorld | null,
   *   resourceManager: import('./ChunkResourceManager.js').ChunkResourceManager,
   *   customLandmarks?: Map<string, any>,
   *   overrides?: any,
   * }} deps
   */
  constructor(deps) {
    this.assets = deps.assets;
    this.physics = deps.physics;
    this.resources = deps.resourceManager;
    this.customLandmarks = deps.customLandmarks ?? new Map();
    this.overrides = deps.overrides ?? { landmarks: [] };
  }

  /**
   * Construct 3D geometry & colliders for `chunk`, tagging all colliders with `chunk.id`.
   * @param {import('./WorldChunk.js').WorldChunk} chunk
   */
  buildChunk(chunk) {
    if (!chunk.data) return null;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    chunk.state = CHUNK_STATES.PROCESSING;

    const group = new THREE.Group();
    group.name = `WorldChunk_${chunk.id}`;
    const wb = chunk.worldBounds;

    // 1. Continuous flat ground tile covering exact [minX..maxX] x [minZ..maxZ]
    const groundGeo = new THREE.PlaneGeometry(wb.width, wb.depth);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = this.resources.acquireShared('chunk-ground-mat', () => {
      const m = new THREE.MeshStandardMaterial({
        color: 0x9aa29d,
        roughness: 0.94,
        metalness: 0.02,
      });
      m.userData.sharedResource = true;
      return m;
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.set(wb.centerX, -0.02, wb.centerZ);
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    const prevOwner = this.physics ? this.physics.activeOwnerId : null;
    const beforeColliders = this.physics
      ? this.physics.staticColliders.length + this.physics.polygonColliders.length
      : 0;
    if (this.physics) this.physics.activeOwnerId = chunk.id;

    try {
      const chunkWorldData = {
        bounds: wb,
        roads: chunk.data.roads ?? [],
        intersections: chunk.data.intersections ?? [],
        parks: chunk.data.parks ?? [],
        waterBodies: chunk.data.water ?? [],
        trees: chunk.data.trees ?? [],
        buildings: BuildingHeightEstimator.enrichBuildings(
          chunk.data.buildings ?? [],
          chunk.data.roads ?? [],
          this.overrides
        ),
      };

      const roadGen = new GeoRoadGenerator(this.assets, this.physics);
      group.add(roadGen.build(chunkWorldData));

      const bldGen = new GeoBuildingGenerator(this.assets, this.physics);
      group.add(bldGen.build(chunkWorldData.buildings, this.customLandmarks, chunkWorldData.roads));

      const envGen = new GeoEnvironmentGenerator(this.assets, this.physics);
      group.add(envGen.build(chunkWorldData));
    } finally {
      if (this.physics) this.physics.activeOwnerId = prevOwner;
    }

    const afterColliders = this.physics
      ? this.physics.staticColliders.length + this.physics.polygonColliders.length
      : 0;
    chunk.colliderCount = Math.max(0, afterColliders - beforeColliders);
    chunk.group = group;
    chunk.buildMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    chunk.state = CHUNK_STATES.ACTIVE;
    this.resources.registerChunk(chunk);
    return group;
  }
}
