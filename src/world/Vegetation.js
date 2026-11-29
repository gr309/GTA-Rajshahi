import * as THREE from 'three';

/**
 * Generates instanced roadside & park trees (mango, neem, banyan variants)
 * and low shrubs for high frame-rate rendering.
 */
export class VegetationSystem {
  /**
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'Vegetation';
  }

  /**
   * @param {Array<{ x: number, z: number, scale?: number, variant?: string }>} trees
   */
  build(trees) {
    if (!trees || trees.length === 0) return this.group;

    const count = trees.length;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7);
    const trunkMat = this.assets.getMaterial('tree-trunk-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.95 });
    });

    const crownMainGeo = new THREE.IcosahedronGeometry(1.75, 1);
    const crownTopGeo = new THREE.IcosahedronGeometry(1.25, 1);
    const foliageMat = this.assets.getMaterial('tree-foliage-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        flatShading: true,
      });
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crownsMain = new THREE.InstancedMesh(crownMainGeo, foliageMat, count);
    const crownsTop = new THREE.InstancedMesh(crownTopGeo, foliageMat, count);

    trunks.castShadow = true;
    trunks.receiveShadow = true;
    crownsMain.castShadow = true;
    crownsMain.receiveShadow = true;
    crownsTop.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const palette = {
      mango: 0x3b7d3c,
      neem: 0x4b8a42,
      banyan: 0x2e6b34,
    };

    trees.forEach((tree, i) => {
      const s = tree.scale ?? 1.0;
      const yaw = (i * 1.618) % (Math.PI * 2);

      // Trunk
      dummy.position.set(tree.x, 1.4 * s, tree.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Lower canopy
      const widthScale = tree.variant === 'banyan' ? 1.32 : 1.0;
      dummy.position.set(tree.x, 3.35 * s, tree.z);
      dummy.rotation.set(0.1, yaw, 0.05);
      dummy.scale.set(s * widthScale, s * 0.9, s * widthScale);
      dummy.updateMatrix();
      crownsMain.setMatrixAt(i, dummy.matrix);

      // Upper canopy tuft
      dummy.position.set(tree.x + 0.2 * s, 4.45 * s, tree.z - 0.15 * s);
      dummy.rotation.set(-0.08, yaw + 0.8, 0.06);
      dummy.scale.set(s * 0.95, s * 0.85, s * 0.95);
      dummy.updateMatrix();
      crownsTop.setMatrixAt(i, dummy.matrix);

      const baseHex = palette[tree.variant ?? 'mango'] ?? palette.mango;
      color.setHex(baseHex);
      crownsMain.setColorAt(i, color);
      color.offsetHSL(0.01, 0.02, 0.04);
      crownsTop.setColorAt(i, color);

      // Register compact trunk collider (blocks player, not camera)
      if (this.physics) {
        const r = 0.28 * s;
        this.physics.addStaticBox(
          `tree-${i}`,
          tree.x - r,
          0,
          tree.z - r,
          tree.x + r,
          3.2 * s,
          tree.z + r,
          { blocksCamera: false }
        );
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    crownsMain.instanceMatrix.needsUpdate = true;
    crownsTop.instanceMatrix.needsUpdate = true;
    if (crownsMain.instanceColor) crownsMain.instanceColor.needsUpdate = true;
    if (crownsTop.instanceColor) crownsTop.instanceColor.needsUpdate = true;

    this.group.add(trunks, crownsMain, crownsTop);
    return this.group;
  }
}
