import * as THREE from 'three';

/**
 * Generates neighborhood street furniture and landmarks using InstancedMesh
 * for repeated streetlights and utility poles, exact ground-elevation placement
 * for benches and signs, and player-only colliders for street props.
 */
export class EnvironmentSystem {
  /**
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'EnvironmentProps';
  }

  build(mapData) {
    this._buildStreetlights(mapData.roads);
    this._buildUtilityPoles(mapData.roads);
    // Build parks first so park walkways register support heights before benches are placed
    this._buildParks(mapData.parks ?? []);
    this._buildBenches(mapData.benches ?? []);
    this._buildRoadSigns(mapData.roadSigns ?? []);
    this._buildTeaStallProps();
    return this.group;
  }

  _getGroundY(x, z) {
    return this.physics ? this.physics.getGroundHeightAt(x, z, 0.15, 0.5) : 0;
  }

  _buildStreetlights(roads) {
    const poleMat = this.assets.getMaterial('streetlight-pole-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x454d55, roughness: 0.5, metalness: 0.6 });
    });
    const lampMat = this.assets.getMaterial('streetlight-lamp-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xfff8de,
        emissive: 0xffe4a0,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
    });

    const positions = [];
    for (const road of roads) {
      const isX = road.axis === 'x';
      const offset = road.width * 0.5 + 0.65;
      for (let t = road.start + 12; t <= road.end - 12; t += 26) {
        if (Math.abs(t) < 9 || Math.abs(t + 52) < 7 || Math.abs(t - 52) < 7) continue;
        const side = Math.floor(t / 26) % 2 === 0 ? 1 : -1;
        positions.push({
          x: isX ? t : road.position + side * offset,
          z: isX ? road.position + side * offset : t,
          rotY: isX ? (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : side > 0 ? Math.PI : 0,
        });
      }
    }

    if (positions.length === 0) return;

    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8);
    const armGeo = new THREE.BoxGeometry(1.3, 0.09, 0.09);
    const headGeo = new THREE.BoxGeometry(0.55, 0.14, 0.28);

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
    const heads = new THREE.InstancedMesh(headGeo, lampMat, positions.length);
    poles.castShadow = true;

    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      const c = Math.cos(p.rotY);
      const s = Math.sin(p.rotY);

      dummy.position.set(p.x, 3.1, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + 0.55 * c, 6.1, p.z - 0.55 * s);
      dummy.updateMatrix();
      arms.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + 1.1 * c, 6.02, p.z - 1.1 * s);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);

      if (this.physics) {
        this.physics.addStaticBox(
          `streetlight-${i}`,
          p.x - 0.14,
          0,
          p.z - 0.14,
          p.x + 0.14,
          6.2,
          p.z + 0.14,
          { blocksCamera: false }
        );
      }
    });

    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    this.group.add(poles, arms, heads);
  }

  _buildUtilityPoles(roads) {
    const poleMat = this.assets.getMaterial('utility-pole-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.9 });
    });

    const placements = [];
    const secondaryRoads = roads.filter((r) => !r.hasCenterLine);
    for (const road of secondaryRoads) {
      const isX = road.axis === 'x';
      const offset = -(road.width * 0.5 + (road.footpathWidth ?? 2.0) - 0.35);
      for (let t = road.start + 16; t <= road.end - 16; t += 34) {
        if (Math.abs(t) < 9 || Math.abs(t + 52) < 7 || Math.abs(t - 52) < 7) continue;
        placements.push({
          x: isX ? t : road.position + offset,
          z: isX ? road.position + offset : t,
          rotY: isX ? 0 : Math.PI * 0.5,
        });
      }
    }

    if (placements.length === 0) return;

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 7.6, 7);
    const crossGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, placements.length);
    const crosses = new THREE.InstancedMesh(crossGeo, poleMat, placements.length);
    poles.castShadow = true;

    const dummy = new THREE.Object3D();
    placements.forEach((p, i) => {
      dummy.position.set(p.x, 3.8, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 7.1, p.z);
      dummy.updateMatrix();
      crosses.setMatrixAt(i, dummy.matrix);

      if (this.physics) {
        this.physics.addStaticBox(
          `utility-pole-${i}`,
          p.x - 0.16,
          0,
          p.z - 0.16,
          p.x + 0.16,
          7.6,
          p.z + 0.16,
          { blocksCamera: false }
        );
      }
    });

    poles.instanceMatrix.needsUpdate = true;
    crosses.instanceMatrix.needsUpdate = true;
    this.group.add(poles, crosses);
  }

  _buildParks(parks) {
    const lawnMat = this.assets.getMaterial('park-lawn-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x4f8a42, roughness: 0.92 });
    });
    const pathMat = this.assets.getMaterial('park-path-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xc9beab, roughness: 0.88 });
    });
    const monumentMat = this.assets.getMaterial('park-monument-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xa44b39, roughness: 0.8 });
    });

    for (const park of parks) {
      const pg = new THREE.Group();
      pg.position.set(park.x, 0, park.z);

      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(park.width, 0.08, park.depth),
        lawnMat
      );
      lawn.position.y = 0.04;
      lawn.receiveShadow = true;
      pg.add(lawn);

      const pathWidth = 2.8;
      const pathX = new THREE.Mesh(new THREE.BoxGeometry(park.width, 0.11, pathWidth), pathMat);
      pathX.position.y = 0.055;
      pathX.receiveShadow = true;
      pg.add(pathX);

      // Split north/south walkway arms around pathX so cross-paths never z-fight
      const armLen = (park.depth - pathWidth) * 0.5;
      if (armLen > 0.2) {
        for (const zSign of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(pathWidth, 0.11, armLen), pathMat);
          arm.position.set(0, 0.055, zSign * (pathWidth * 0.5 + armLen * 0.5));
          arm.receiveShadow = true;
          pg.add(arm);
        }
      }

      const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.55, 16), monumentMat);
      planter.position.y = 0.275;
      planter.castShadow = true;
      planter.receiveShadow = true;
      pg.add(planter);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 2.1, 12), pathMat);
      pillar.position.y = 1.3;
      pillar.castShadow = true;
      pg.add(pillar);

      if (this.physics) {
        this.physics.addSupportBox(
          park.x - park.width * 0.5,
          0,
          park.z - park.depth * 0.5,
          park.x + park.width * 0.5,
          0.08,
          park.z + park.depth * 0.5
        );
        this.physics.addSupportBox(
          park.x - park.width * 0.5,
          0,
          park.z - pathWidth * 0.5,
          park.x + park.width * 0.5,
          0.11,
          park.z + pathWidth * 0.5
        );
        this.physics.addSupportBox(
          park.x - pathWidth * 0.5,
          0,
          park.z - park.depth * 0.5,
          park.x + pathWidth * 0.5,
          0.11,
          park.z + park.depth * 0.5
        );
        this.physics.addStaticBox(
          `${park.id}-monument`,
          park.x - 2.3,
          0,
          park.z - 2.3,
          park.x + 2.3,
          2.4,
          park.z + 2.3,
          { blocksCamera: true }
        );
      }

      this.group.add(pg);
    }
  }

  _buildBenches(benches) {
    const woodMat = this.assets.getMaterial('bench-wood-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x8c5630, roughness: 0.82 });
    });
    const ironMat = this.assets.getMaterial('bench-iron-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.5, metalness: 0.6 });
    });

    for (let i = 0; i < benches.length; i += 1) {
      const b = benches[i];
      const rotY = b.rotY ?? 0;
      const baseY = this._getGroundY(b.x, b.z);

      const g = new THREE.Group();
      g.position.set(b.x, baseY, b.z);
      g.rotation.y = rotY;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.52), woodMat);
      seat.position.y = 0.44;
      seat.castShadow = true;
      g.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.07), woodMat);
      back.position.set(0, 0.72, -0.22);
      back.rotation.x = -0.15;
      back.castShadow = true;
      g.add(back);

      for (const lx of [-0.68, 0.68]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.48), ironMat);
        leg.position.set(lx, 0.22, 0);
        g.add(leg);
      }

      this.group.add(g);

      if (this.physics) {
        // Compute world-aligned AABB extents for rotated bench footprint (1.7m x 0.56m)
        const c = Math.abs(Math.cos(rotY));
        const s = Math.abs(Math.sin(rotY));
        const halfX = 0.85 * c + 0.28 * s;
        const halfZ = 0.85 * s + 0.28 * c;
        this.physics.addStaticBox(
          `bench-${i}`,
          b.x - halfX,
          baseY,
          b.z - halfZ,
          b.x + halfX,
          baseY + 0.92,
          b.z + halfZ,
          { blocksCamera: false }
        );
      }
    }
  }

  _buildRoadSigns(signs) {
    const postMat = this.assets.getMaterial('sign-post-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.5, metalness: 0.5 });
    });

    for (let i = 0; i < signs.length; i += 1) {
      const s = signs[i];
      const baseY = this._getGroundY(s.x, s.z);

      const tex = this.assets.getCanvasTexture(
        `roadsign-${i}`,
        (ctx, canvas) => {
          ctx.fillStyle = '#0d5c3b';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 5;
          ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.font = 'bold 26px "Inter", sans-serif';
          ctx.fillText(s.label, canvas.width * 0.5, 44);
          ctx.font = '18px "Inter", sans-serif';
          ctx.fillStyle = '#d4f3e3';
          ctx.fillText(s.sub, canvas.width * 0.5, 84);
        },
        { width: 256, height: 112 }
      );

      const signMat = this.assets.getMaterial(`roadsign-mat-${i}`, () => {
        return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
      });

      const g = new THREE.Group();
      g.position.set(s.x, baseY, s.z);
      g.rotation.y = s.rotY ?? 0;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8), postMat);
      post.position.y = 1.35;
      post.castShadow = true;
      g.add(post);

      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.66, 0.06), signMat);
      board.position.y = 2.55;
      board.castShadow = true;
      g.add(board);

      this.group.add(g);

      if (this.physics) {
        this.physics.addStaticBox(
          `roadsign-${i}`,
          s.x - 0.1,
          baseY,
          s.z - 0.1,
          s.x + 0.1,
          baseY + 2.8,
          s.z + 0.1,
          { blocksCamera: false }
        );
      }
    }
  }

  _buildTeaStallProps() {
    const woodMat = this.assets.getMaterial('bench-wood-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x8c5630, roughness: 0.82 });
    });
    const spots = [
      { x: -16.5, z: -10.5 },
      { x: -20.5, z: -10.5 },
    ];
    spots.forEach((sp, i) => {
      const baseY = this._getGroundY(sp.x, sp.z);
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), woodMat);
      table.position.set(sp.x, baseY + 0.72, sp.z);
      table.castShadow = true;
      this.group.add(table);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.7, 8), woodMat);
      stem.position.set(sp.x, baseY + 0.35, sp.z);
      this.group.add(stem);

      if (this.physics) {
        this.physics.addStaticBox(
          `tea-table-${i}`,
          sp.x - 0.45,
          baseY,
          sp.z - 0.45,
          sp.x + 0.45,
          baseY + 0.75,
          sp.z + 0.45,
          { blocksCamera: false }
        );
      }
    });
  }
}
