import * as THREE from 'three';

const FLOOR_HEIGHT = 3.2;

const FACING_ROTATION = {
  south: 0,
  east: Math.PI * 0.5,
  north: Math.PI,
  west: -Math.PI * 0.5,
};

/**
 * Generates Rajshahi-inspired concrete/brick buildings with flat roofs,
 * parapets, water tanks, chajja window sunshades, ground-floor shops,
 * Bengali/English signboards, and static physics colliders.
 * Repeated windows, sunshades, and rooftop water tanks are batched via InstancedMesh.
 */
export class BuildingSystem {
  /**
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'Buildings';

    /** @type {Array<{ x: number, y: number, z: number, rotY: number }>} */
    this._windowInstances = [];
    /** @type {Array<{ x: number, y: number, z: number, rotY: number }>} */
    this._chajjaInstances = [];
    /** @type {Array<{ x: number, y: number, z: number }>} */
    this._tankStandInstances = [];
    /** @type {Array<{ x: number, y: number, z: number, colorHex: number }>} */
    this._tankInstances = [];
  }

  /**
   * Build all buildings from map specification.
   * @param {Array<object>} buildings
   */
  build(buildings) {
    for (const spec of buildings) {
      const building = this._createBuilding(spec);
      this.group.add(building);

      if (this.physics) {
        const height = spec.floors * FLOOR_HEIGHT;
        const halfW = spec.width * 0.5;
        const halfD = spec.depth * 0.5;
        this.physics.addStaticBox(
          spec.id,
          spec.x - halfW,
          0,
          spec.z - halfD,
          spec.x + halfW,
          height + 0.8,
          spec.z + halfD,
          { blocksCamera: true }
        );
      }
    }

    this._flushInstancedDetails();
    return this.group;
  }

  _createBuilding(spec) {
    const root = new THREE.Group();
    root.name = `Building_${spec.id}`;
    root.position.set(spec.x, 0, spec.z);

    const rotY = FACING_ROTATION[spec.facing] ?? 0;
    const rotated = Math.abs(Math.sin(rotY)) > 0.5;
    const localW = rotated ? spec.depth : spec.width;
    const localD = rotated ? spec.width : spec.depth;

    const facadeRoot = new THREE.Group();
    facadeRoot.rotation.y = rotY;
    root.add(facadeRoot);

    const totalHeight = spec.floors * FLOOR_HEIGHT;
    const wallMat = this._getWallMaterial(spec.wallColor, Boolean(spec.brickStyle));
    const trimMat = this._getColorMaterial(`trim-${spec.trimColor}`, spec.trimColor, 0.82);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(localW + 0.25, 0.24, localD + 0.25),
      this._getColorMaterial('plinth-concrete', '#8d887e', 0.92)
    );
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;
    facadeRoot.add(plinth);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(localW, totalHeight, localD),
      wallMat
    );
    body.position.y = totalHeight * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    facadeRoot.add(body);

    this._addRoofDetails(facadeRoot, spec.x, spec.z, rotY, localW, localD, totalHeight, trimMat, spec.id);

    const hasShop = Boolean(spec.shop);
    const startFloor = hasShop ? 1 : 0;
    this._collectWindows(spec.x, spec.z, rotY, localW, localD, spec.floors, startFloor, !hasShop);
    this._addFloorBands(facadeRoot, localW, localD, spec.floors, startFloor, trimMat);

    if (spec.shop) {
      this._addShopFront(facadeRoot, localW, localD, spec.shop, spec.id);
    } else {
      this._addResidentialEntrance(facadeRoot, localW, localD, trimMat);
    }

    return root;
  }

  _getWallMaterial(colorHex, isBrick) {
    const key = `wall-${colorHex}-${isBrick ? 'brick' : 'plaster'}`;
    return this.assets.getMaterial(key, () => {
      const tex = this.assets.getCanvasTexture(
        `tex-${key}`,
        (ctx, canvas) => {
          ctx.fillStyle = colorHex;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          if (isBrick) {
            ctx.strokeStyle = 'rgba(70, 30, 20, 0.28)';
            ctx.lineWidth = 2;
            const rowH = 16;
            const colW = 36;
            for (let y = 0; y < canvas.height; y += rowH) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(canvas.width, y);
              ctx.stroke();
              const offset = ((y / rowH) % 2) * (colW * 0.5);
              for (let x = offset; x < canvas.width; x += colW) {
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x, y + rowH);
                ctx.stroke();
              }
            }
          } else {
            for (let i = 0; i < 280; i += 1) {
              const px = (i * 61) % canvas.width;
              const py = (i * 113) % canvas.height;
              ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,50,40,0.06)';
              ctx.fillRect(px, py, 6, 4);
            }
          }
        },
        { width: 256, height: 256, repeatX: 2, repeatY: 2 }
      );

      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isBrick ? 0.92 : 0.86,
        metalness: 0.02,
      });
    });
  }

  _getColorMaterial(key, colorHex, roughness = 0.85, metalness = 0.05) {
    return this.assets.getMaterial(key, () => {
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness,
        metalness,
      });
    });
  }

  _addRoofDetails(parent, bx, bz, rotY, w, d, roofY, trimMat, id) {
    const parapetH = 0.72;
    const parapetT = 0.24;

    const bars = [
      { x: 0, z: d * 0.5 - parapetT * 0.5, bw: w, bd: parapetT },
      { x: 0, z: -d * 0.5 + parapetT * 0.5, bw: w, bd: parapetT },
      { x: -w * 0.5 + parapetT * 0.5, z: 0, bw: parapetT, bd: d - parapetT * 2 },
      { x: w * 0.5 - parapetT * 0.5, z: 0, bw: parapetT, bd: d - parapetT * 2 },
    ];

    for (const bar of bars) {
      const pMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bar.bw, parapetH, bar.bd),
        trimMat
      );
      pMesh.position.set(bar.x, roofY + parapetH * 0.5, bar.z);
      pMesh.castShadow = true;
      pMesh.receiveShadow = true;
      parent.add(pMesh);
    }

    const roofSlab = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.5, d - 0.5),
      this._getColorMaterial('roof-slab', '#7a7770', 0.95)
    );
    roofSlab.rotation.x = -Math.PI / 2;
    roofSlab.position.y = roofY + 0.02;
    roofSlab.receiveShadow = true;
    parent.add(roofSlab);

    // Queue instanced rooftop tank stand + tank in world space
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const lx = -w * 0.25;
    const lz = -d * 0.22;
    const wx = bx + lx * cosR + lz * sinR;
    const wz = bz - lx * sinR + lz * cosR;

    this._tankStandInstances.push({ x: wx, y: roofY + 0.375, z: wz });
    const tankColorHex = id.charCodeAt(id.length - 1) % 2 === 0 ? 0x1b4f72 : 0x212529;
    this._tankInstances.push({ x: wx, y: roofY + 1.375, z: wz, colorHex: tankColorHex });

    const stairRoom = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.1, 2.8),
      trimMat
    );
    stairRoom.position.set(w * 0.24, roofY + 1.05, -d * 0.18);
    stairRoom.castShadow = true;
    stairRoom.receiveShadow = true;
    parent.add(stairRoom);
  }

  _collectWindows(bx, bz, rotY, w, d, floors, startFloor, hasFrontDoor) {
    const frontCols = Math.max(2, Math.floor((w - 2.4) / 3.0));
    const sideCols = Math.max(2, Math.floor((d - 2.4) / 3.2));
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    const pushWorld = (lx, ly, lz, lRotY, list) => {
      const wx = bx + lx * cosR + lz * sinR;
      const wz = bz - lx * sinR + lz * cosR;
      list.push({ x: wx, y: ly, z: wz, rotY: rotY + lRotY });
    };

    for (let floor = startFloor; floor < floors; floor += 1) {
      const y = floor * FLOOR_HEIGHT + 1.65;

      for (let c = 0; c < frontCols; c += 1) {
        const x = frontCols === 1 ? 0 : -((frontCols - 1) * 0.5) * 2.8 + c * 2.8;
        for (const zSign of [1, -1]) {
          // Guard ground-floor residential front entrance against overlapping windows
          if (hasFrontDoor && floor === 0 && zSign === 1 && Math.abs(x) < 1.55) {
            continue;
          }
          pushWorld(x, y, zSign * (d * 0.5 + 0.03), 0, this._windowInstances);
          pushWorld(x, y + 0.72, zSign * (d * 0.5 + 0.22), 0, this._chajjaInstances);
        }
      }

      for (let c = 0; c < sideCols; c += 1) {
        const z = sideCols === 1 ? 0 : -((sideCols - 1) * 0.5) * 2.9 + c * 2.9;
        for (const xSign of [1, -1]) {
          pushWorld(xSign * (w * 0.5 + 0.03), y, z, Math.PI * 0.5, this._windowInstances);
          pushWorld(xSign * (w * 0.5 + 0.22), y + 0.72, z, Math.PI * 0.5, this._chajjaInstances);
        }
      }
    }
  }

  _addFloorBands(parent, w, d, floors, startFloor, trimMat) {
    for (let floor = startFloor; floor < floors; floor += 1) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.14, 0.16, d + 0.14),
        trimMat
      );
      band.position.y = (floor + 1) * FLOOR_HEIGHT;
      parent.add(band);
    }
  }

  _flushInstancedDetails() {
    const dummy = new THREE.Object3D();

    if (this._windowInstances.length > 0) {
      const winGeo = this.assets.getGeometry('win-pane', () => new THREE.BoxGeometry(1.25, 1.35, 0.12));
      const glassMat = this._getColorMaterial('window-glass', '#2d4b63', 0.22, 0.35);
      const winMesh = new THREE.InstancedMesh(winGeo, glassMat, this._windowInstances.length);
      this._windowInstances.forEach((w, i) => {
        dummy.position.set(w.x, w.y, w.z);
        dummy.rotation.set(0, w.rotY, 0);
        dummy.updateMatrix();
        winMesh.setMatrixAt(i, dummy.matrix);
      });
      winMesh.instanceMatrix.needsUpdate = true;
      this.group.add(winMesh);
    }

    if (this._chajjaInstances.length > 0) {
      const chajjaGeo = this.assets.getGeometry('win-chajja', () => new THREE.BoxGeometry(1.55, 0.12, 0.48));
      const chajjaMat = this._getColorMaterial('window-chajja', '#d6cfc2', 0.88);
      const chajjaMesh = new THREE.InstancedMesh(chajjaGeo, chajjaMat, this._chajjaInstances.length);
      this._chajjaInstances.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.rotY, 0);
        dummy.updateMatrix();
        chajjaMesh.setMatrixAt(i, dummy.matrix);
      });
      chajjaMesh.instanceMatrix.needsUpdate = true;
      this.group.add(chajjaMesh);
    }

    if (this._tankStandInstances.length > 0) {
      const standGeo = this.assets.getGeometry('rooftop-stand-geo', () => new THREE.BoxGeometry(1.3, 0.75, 1.3));
      const standMat = this._getColorMaterial('tank-stand', '#9e978b', 0.9);
      const stands = new THREE.InstancedMesh(standGeo, standMat, this._tankStandInstances.length);
      stands.castShadow = true;
      this._tankStandInstances.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        stands.setMatrixAt(i, dummy.matrix);
      });
      stands.instanceMatrix.needsUpdate = true;
      this.group.add(stands);
    }

    if (this._tankInstances.length > 0) {
      const tankGeo = this.assets.getGeometry('rooftop-tank-geo', () => new THREE.CylinderGeometry(0.55, 0.55, 1.25, 12));
      const tankMat = this._getColorMaterial('water-tank-inst-mat', '#ffffff', 0.45, 0.1);
      const tanks = new THREE.InstancedMesh(tankGeo, tankMat, this._tankInstances.length);
      tanks.castShadow = true;
      const color = new THREE.Color();
      this._tankInstances.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        tanks.setMatrixAt(i, dummy.matrix);
        color.setHex(t.colorHex);
        tanks.setColorAt(i, color);
      });
      tanks.instanceMatrix.needsUpdate = true;
      if (tanks.instanceColor) tanks.instanceColor.needsUpdate = true;
      this.group.add(tanks);
    }
  }

  _addShopFront(parent, w, d, shop, id) {
    const frontZ = d * 0.5;
    const shopWidth = Math.min(w - 1.6, 8.6);

    const shutterTex = this.assets.getCanvasTexture(
      'shop-shutter',
      (ctx, canvas) => {
        ctx.fillStyle = '#607385';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let y = 0; y < canvas.height; y += 8) {
          ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.2)';
          ctx.fillRect(0, y, canvas.width, 4);
        }
      },
      { width: 128, height: 128, repeatX: 2, repeatY: 1 }
    );

    const shutterMat = this.assets.getMaterial('shop-shutter-mat', () => {
      return new THREE.MeshStandardMaterial({
        map: shutterTex,
        roughness: 0.65,
        metalness: 0.35,
      });
    });

    const openDoorMat = this._getColorMaterial('shop-interior', '#26221e', 0.95);
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(shopWidth * 0.42, 2.35, 0.15),
      openDoorMat
    );
    doorMesh.position.set(-shopWidth * 0.22, 1.25, frontZ + 0.02);
    parent.add(doorMesh);

    const shutterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(shopWidth * 0.46, 2.35, 0.15),
      shutterMat
    );
    shutterMesh.position.set(shopWidth * 0.24, 1.25, frontZ + 0.03);
    parent.add(shutterMesh);

    const awningMat = this._getColorMaterial(`awning-${shop.awningColor}`, shop.awningColor, 0.78);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(shopWidth + 0.4, 0.12, 1.25),
      awningMat
    );
    awning.position.set(0, 2.65, frontZ + 0.55);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    parent.add(awning);

    const signTex = this.assets.getCanvasTexture(
      `sign-${id}`,
      (ctx, canvas) => {
        ctx.fillStyle = shop.signBg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = shop.signText;
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

        ctx.fillStyle = shop.signText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 42px "Noto Sans Bengali", "SolaimanLipi", "Kalpurush", sans-serif';
        ctx.fillText(shop.titleBn, canvas.width * 0.5, canvas.height * 0.38);

        ctx.font = 'bold 26px "Inter", "Segoe UI", sans-serif';
        ctx.fillText(shop.titleEn, canvas.width * 0.5, canvas.height * 0.74);
      },
      { width: 512, height: 144 }
    );

    const signMat = this.assets.getMaterial(`sign-mat-${id}`, () => {
      return new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.45,
        metalness: 0.05,
      });
    });

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(shopWidth, 6.2), 1.05, 0.16),
      signMat
    );
    // Offset cleanly outside floor-band molding (+0.07) to eliminate back-face overlap
    signBoard.position.set(0, 3.22, frontZ + 0.17);
    signBoard.castShadow = true;
    parent.add(signBoard);
  }

  _addResidentialEntrance(parent, _w, d, trimMat) {
    const frontZ = d * 0.5;
    const doorMat = this._getColorMaterial('res-door', '#5a3a28', 0.75);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.35, 0.16), doorMat);
    door.position.set(0, 1.25, frontZ + 0.04);
    parent.add(door);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.1), trimMat);
    canopy.position.set(0, 2.65, frontZ + 0.55);
    canopy.castShadow = true;
    parent.add(canopy);
  }
}
