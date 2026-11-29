import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Player entity holding spatial state and a modular character rig.
 * Supports swapping in a normalized rigged GLTF/GLB human character via `setModel()`
 * while retaining the procedural rig as a resilient fallback.
 */
export class Player {
  constructor() {
    const { height, radius, spawn } = GAME_CONFIG.player;

    this.height = height;
    this.radius = radius;
    this.spawn = { ...spawn };

    this.position = new THREE.Vector3(this.spawn.x, this.spawn.y, this.spawn.z);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.yaw = this.spawn.yaw;
    this.grounded = true;
    this.isRunning = false;
    this.horizontalSpeed = 0;

    this.group = new THREE.Group();
    this.group.name = 'Player';
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    this.modelRoot = new THREE.Group();
    this.modelRoot.name = 'PlayerModelRoot';
    this.group.add(this.modelRoot);

    /** @type {Record<string, THREE.Object3D> | null} */
    this.rig = null;
    /** @type {THREE.AnimationClip[]} */
    this.clips = [];
    /** @type {Record<string, { clip: THREE.AnimationClip, speed: number, loop: boolean, referenceSpeed?: number }>} */
    this.clipBindings = {};

    this.modelStatus = 'procedural';
    this.isFallback = true;
    this.modelName = 'Procedural Humanoid';

    this._buildProceduralCharacter();
  }

  /**
   * Update active spawn point (e.g. when switching between maps).
   * @param {{ x: number, y: number, z: number, yaw?: number }} spawn
   */
  setSpawn(spawn) {
    this.spawn = {
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      yaw: spawn.yaw ?? GAME_CONFIG.player.spawn.yaw,
    };
  }

  /** Reset player back to configured active map spawn point. */
  reset() {
    this.position.set(this.spawn.x, this.spawn.y, this.spawn.z);
    this.velocity.set(0, 0, 0);
    this.yaw = this.spawn.yaw;
    this.grounded = true;
    this.isRunning = false;
    this.horizontalSpeed = 0;
    this.syncTransform();
  }

  /** Sync Three.js group transform with simulation state. */
  syncTransform() {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
  }

  /**
   * Replace the current character model inside `modelRoot` with a loaded GLTF/GLB model,
   * disposing any prior procedural or model geometries/materials cleanly.
   * @param {THREE.Object3D} sceneRoot
   * @param {THREE.AnimationClip[]} [clips]
   * @param {{ clipBindings?: Record<string, any>, status?: string, isFallback?: boolean, name?: string }} [meta]
   */
  setModel(sceneRoot, clips = [], meta = {}) {
    this.disposeModel();
    this.modelRoot.clear();
    this.rig = null;
    this.clips = clips;
    this.clipBindings = meta.clipBindings ?? {};
    this.modelStatus = meta.status ?? 'loaded';
    this.isFallback = meta.isFallback ?? false;
    this.modelName = meta.name ?? 'GLB Character';

    sceneRoot.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    this.modelRoot.add(sceneRoot);
  }

  /** Restore procedural fallback character if needed. */
  useProceduralFallback() {
    if (this.rig) {
      this.modelStatus = 'fallback';
      this.isFallback = true;
      this.modelName = 'Procedural Fallback';
      return;
    }
    this.disposeModel();
    this.modelRoot.clear();
    this.clips = [];
    this.clipBindings = {};
    this.modelStatus = 'fallback';
    this.isFallback = true;
    this.modelName = 'Procedural Fallback';
    this._buildProceduralCharacter();
  }

  /** Dispose geometries, materials, and textures owned by `modelRoot`. */
  disposeModel() {
    this.modelRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose();
          if ('normalMap' in mat && mat.normalMap instanceof THREE.Texture) mat.normalMap.dispose();
          if ('roughnessMap' in mat && mat.roughnessMap instanceof THREE.Texture) mat.roughnessMap.dispose();
          mat.dispose();
        }
      }
    });
  }

  dispose() {
    this.disposeModel();
    this.modelRoot.clear();
  }

  /**
   * Construct an articulated 1.80m stylized human character facing +Z (fallback rig).
   */
  _buildProceduralCharacter() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b59, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1d22, roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e6b5e, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xefefef, roughness: 0.7 });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x8f4e34, roughness: 0.82 });

    const hips = new THREE.Group();
    hips.position.y = 0.90;
    this.modelRoot.add(hips);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), pantsMat);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const torso = new THREE.Group();
    torso.position.y = 0.08;
    hips.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.24), shirtMat);
    chest.position.y = 0.24;
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.36, 0.12), packMat);
    backpack.position.set(0, 0.24, -0.17);
    backpack.castShadow = true;
    torso.add(backpack);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.50;
    torso.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8), skinMat);
    neck.position.y = 0.04;
    headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skinMat);
    head.position.y = 0.19;
    head.castShadow = true;
    headGroup.add(head);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.24), hairMat);
    hair.position.set(0, 0.28, -0.01);
    hair.castShadow = true;
    headGroup.add(hair);

    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.16, 0.06), hairMat);
    backHair.position.set(0, 0.20, -0.095);
    backHair.castShadow = true;
    headGroup.add(backHair);

    const eyesMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
    for (const ex of [-0.05, 0.05]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.025, 0.02), eyesMat);
      eye.position.set(ex, 0.20, 0.11);
      headGroup.add(eye);
    }

    const createArm = (sideSign) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideSign * 0.28, 0.43, 0);
      torso.add(shoulder);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.13), shirtMat);
      sleeve.position.y = -0.10;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const forearm = new THREE.Group();
      forearm.position.y = -0.22;
      shoulder.add(forearm);

      const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.26, 0.105), skinMat);
      armMesh.position.y = -0.13;
      armMesh.castShadow = true;
      forearm.add(armMesh);

      return { shoulder, forearm };
    };

    const leftArm = createArm(-1);
    const rightArm = createArm(1);

    const createLeg = (sideSign) => {
      const hip = new THREE.Group();
      hip.position.set(sideSign * 0.105, -0.04, 0);
      hips.add(hip);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.14), pantsMat);
      shin.position.y = -0.18;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.23), shoeMat);
      shoe.position.set(0, -0.40, 0.04);
      shoe.castShadow = true;
      knee.add(shoe);

      return { hip, knee };
    };

    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);

    this.rig = {
      hips,
      torso,
      head: headGroup,
      leftShoulder: leftArm.shoulder,
      leftForearm: leftArm.forearm,
      rightShoulder: rightArm.shoulder,
      rightForearm: rightArm.forearm,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
    };
  }
}
