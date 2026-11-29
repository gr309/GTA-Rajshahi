import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHOP_CATALOG, ShopfrontAtlas } from './ShopfrontAtlas.js';

/**
 * Generates L1 (lightweight background), L2 (detailed Rajshahi facades with parapets,
 * water tanks, chilekotha, balconies, AC units, shutters, awnings & Bengali signboards),
 * and L3 (custom GLB landmark override with civic fallback) buildings.
 */
export class GeoBuildingGenerator {
  /**
   * @param {import('../../core/AssetManager.js').AssetManager} assets
   * @param {import('../../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'GeoBuildings';
  }

  /**
   * Find the longest straight edge on the outer polygon ring for edge-aligned facade details.
   * Returns outward normal (nx, nz), midpoint, length, and Three.js Y rotation.
   * @param {Array<[number, number]>} outer CCW ring in XZ
   */
  static findPrimaryFacadeEdge(outer) {
    let bestLen = 0;
    let best = null;

    for (let i = 0; i < outer.length; i += 1) {
      const [ax, az] = outer[i];
      const [bx, bz] = outer[(i + 1) % outer.length];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len > bestLen) {
        bestLen = len;
        // For CCW outer ring in XZ, outward normal is (+dz, -dx) / len
        const nx = dz / (len || 1);
        const nz = -dx / (len || 1);
        best = {
          ax,
          az,
          bx,
          bz,
          midX: (ax + bx) * 0.5,
          midZ: (az + bz) * 0.5,
          nx,
          nz,
          len,
          rotY: Math.atan2(nx, nz),
        };
      }
    }
    return best;
  }

  /**
   * Build L1/L2/L3 buildings and register exact spatial polygon colliders.
   * @param {Array<object>} buildings
   * @param {Map<string, { root: THREE.Group, entry: object }>} [customLandmarks]
   */
  build(buildings, customLandmarks = new Map()) {
    /** @type {Map<string, { color: string, isBrick: boolean, geos: THREE.BufferGeometry[] }>} */
    const wallBuckets = new Map();
    const roofGeos = [];
    const parapetGeos = [];
    const signGeos = [];

    const tankStands = [];
    const waterTanks = [];
    const stairRooms = [];
    const balconies = [];
    const acUnits = [];
    const shutters = [];
    const awnings = [];

    for (const b of buildings) {
      if (!b.outer || b.outer.length < 3) continue;

      if (this.physics) {
        this.physics.addStaticPolygon(
          b.id,
          b.outer,
          b.holes ?? [],
          0,
          b.height,
          b.bounds,
          { blocksCamera: true }
        );
      }

      // L3 Custom GLB Landmark replacement if loaded
      const custom = customLandmarks.get(b.id);
      if (custom) {
        this.group.add(custom.root);
        continue;
      }

      const extruded = this._extrudeFootprint(b.outer, b.holes ?? [], b.height);
      if (!extruded) continue;

      const { wallGeo, roofGeo } = this._splitWallsAndRoof(extruded);
      extruded.dispose();

      if (roofGeo) roofGeos.push(roofGeo);
      if (wallGeo) {
        const key = `${b.wallColor ?? '#e7d8c1'}-${b.brickStyle ? 'brick' : 'plaster'}`;
        let bucket = wallBuckets.get(key);
        if (!bucket) {
          bucket = {
            color: b.wallColor ?? '#e7d8c1',
            isBrick: Boolean(b.brickStyle),
            geos: [],
          };
          wallBuckets.set(key, bucket);
        }
        bucket.geos.push(wallGeo);
      }

      const tier = b.detailTier ?? 'L1';
      if (tier === 'L2' || tier === 'L3') {
        this._collectL2Details(
          b,
          parapetGeos,
          tankStands,
          waterTanks,
          stairRooms,
          balconies,
          acUnits,
          shutters,
          awnings,
          signGeos
        );
      }
    }

    // Merge main walls by facade bucket
    for (const [key, bucket] of wallBuckets.entries()) {
      if (bucket.geos.length === 0) continue;
      const mergedWalls = mergeGeometries(bucket.geos, false);
      for (const g of bucket.geos) g.dispose();
      if (!mergedWalls) continue;

      const mesh = new THREE.Mesh(
        mergedWalls,
        this._getFacadeMaterial(key, bucket.color, bucket.isBrick)
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `GeoWalls_${key}`;
      this.group.add(mesh);
    }

    // Merge flat roof slabs
    if (roofGeos.length > 0) {
      const mergedRoofs = mergeGeometries(roofGeos, false);
      for (const g of roofGeos) g.dispose();
      if (mergedRoofs) {
        const roofMat = this.assets.getMaterial('geo-roof-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0x7c7870, roughness: 0.94 });
        });
        const roofMesh = new THREE.Mesh(mergedRoofs, roofMat);
        roofMesh.castShadow = true;
        roofMesh.receiveShadow = true;
        this.group.add(roofMesh);
      }
    }

    // Merge L2 rooftop parapets
    if (parapetGeos.length > 0) {
      const mergedParapets = mergeGeometries(parapetGeos, false);
      for (const g of parapetGeos) g.dispose();
      if (mergedParapets) {
        const parapetMat = this.assets.getMaterial('geo-parapet-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0xa86b54, roughness: 0.88 });
        });
        const parapetMesh = new THREE.Mesh(mergedParapets, parapetMat);
        parapetMesh.castShadow = true;
        parapetMesh.receiveShadow = true;
        this.group.add(parapetMesh);
      }
    }

    // Merge Bengali shop signboards mapped into 4x4 atlas (1 draw call)
    if (signGeos.length > 0) {
      const mergedSigns = mergeGeometries(signGeos, false);
      for (const g of signGeos) g.dispose();
      if (mergedSigns) {
        const signMesh = new THREE.Mesh(
          mergedSigns,
          ShopfrontAtlas.getSignAtlasMaterial(this.assets)
        );
        signMesh.castShadow = true;
        this.group.add(signMesh);
      }
    }

    // Instanced L2 architectural props
    this._emitInstancedBoxes(tankStands, 1.2, 0.65, 1.2, 0x9e978b, 'tank-stands', true);
    this._emitInstancedTanks(waterTanks);
    this._emitInstancedBoxes(stairRooms, 2.4, 2.0, 2.4, 0xc9bfb0, 'stair-rooms', true);
    this._emitInstancedBoxes(balconies, 2.4, 0.9, 0.75, 0xd4cbb8, 'balconies', true);
    this._emitInstancedBoxes(acUnits, 0.72, 0.48, 0.3, 0xe8ecee, 'ac-units', false);
    this._emitInstancedShutters(shutters);
    this._emitInstancedAwnings(awnings);

    return this.group;
  }

  _collectL2Details(
    b,
    parapetGeos,
    tankStands,
    waterTanks,
    stairRooms,
    balconies,
    acUnits,
    shutters,
    awnings,
    signGeos
  ) {
    const hash = Math.abs(Number(b.osmId) || 1);
    const roofY = b.height;

    // 1. Rooftop parapet along outer perimeter edges
    const outer = b.outer;
    for (let i = 0; i < outer.length; i += 1) {
      const [ax, az] = outer[i];
      const [bx, bz] = outer[(i + 1) % outer.length];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1.2) continue;

      const angle = Math.atan2(dx, dz);
      const nx = dz / len;
      const nz = -dx / len;
      const bar = new THREE.BoxGeometry(0.22, 0.58, len);
      bar.rotateY(angle);
      bar.translate(
        (ax + bx) * 0.5 - nx * 0.11,
        roofY + 0.29,
        (az + bz) * 0.5 - nz * 0.11
      );
      parapetGeos.push(bar);
    }

    // 2. Rooftop water tank + stand & staircase headhouse inside centroid
    const cx = b.centroid?.x ?? (b.bounds.minX + b.bounds.maxX) * 0.5;
    const cz = b.centroid?.z ?? (b.bounds.minZ + b.bounds.maxZ) * 0.5;
    if ((b.area ?? 0) >= 45) {
      tankStands.push({ x: cx - 1.1, y: roofY + 0.325, z: cz - 0.8, rotY: 0 });
      waterTanks.push({
        x: cx - 1.1,
        y: roofY + 1.22,
        z: cz - 0.8,
        colorHex: hash % 2 === 0 ? 0x1b4f72 : 0x212529,
      });
    }
    if ((b.floors ?? 2) >= 3 && (b.area ?? 0) >= 85) {
      stairRooms.push({ x: cx + 1.2, y: roofY + 1.0, z: cz + 0.8, rotY: 0 });
    }

    // 3. Edge-aligned facade details along primary edge
    const edge = GeoBuildingGenerator.findPrimaryFacadeEdge(outer);
    if (!edge || edge.len < 4.5) return;

    const floors = b.floors ?? 2;

    // Ground-floor Bangladeshi shopfront on commercial roads
    if (b.isCommercialFront && edge.len >= 5.0) {
      const shopIdx = hash % SHOP_CATALOG.length;
      const shop = SHOP_CATALOG[shopIdx];

      // Corrugated shutter flush outside wall
      shutters.push({
        x: edge.midX + edge.nx * 0.08,
        y: 1.22,
        z: edge.midZ + edge.nz * 0.08,
        rotY: edge.rotY,
      });

      // Sloped awning above shopfront
      awnings.push({
        x: edge.midX + edge.nx * 0.52,
        y: 2.55,
        z: edge.midZ + edge.nz * 0.52,
        rotY: edge.rotY,
        colorHex: new THREE.Color(shop.awning).getHex(),
      });

      // Bengali + English signboard mapped into 4x4 atlas
      const signW = Math.min(3.6, edge.len - 1.4);
      const signGeo = new THREE.BoxGeometry(signW, 0.78, 0.1);
      const uv = ShopfrontAtlas.getUvRect(shopIdx);
      const uvAttr = signGeo.getAttribute('uv');
      for (let k = 0; k < uvAttr.count; k += 1) {
        const u = uvAttr.getX(k);
        const v = uvAttr.getY(k);
        uvAttr.setXY(k, uv.u0 + u * (uv.u1 - uv.u0), uv.v0 + v * (uv.v1 - uv.v0));
      }
      signGeo.rotateY(edge.rotY);
      signGeo.translate(
        edge.midX + edge.nx * 0.14,
        3.06,
        edge.midZ + edge.nz * 0.14
      );
      signGeos.push(signGeo);
    }

    // Upper-floor balconies & AC units (inset >= 1.5m from irregular corners)
    if (floors >= 2 && edge.len >= 5.6) {
      const balconyFloor = floors >= 3 ? 2 : 1;
      balconies.push({
        x: edge.midX + edge.nx * 0.38,
        y: balconyFloor * 3.2 + 0.5,
        z: edge.midZ + edge.nz * 0.38,
        rotY: edge.rotY,
      });
    }

    if (floors >= 2 && edge.len >= 6.0 && hash % 2 === 0) {
      const tx = edge.nz; // tangent along edge
      const tz = -edge.nx;
      acUnits.push({
        x: edge.midX + tx * 1.8 + edge.nx * 0.16,
        y: 1 * 3.2 + 2.2,
        z: edge.midZ + tz * 1.8 + edge.nz * 0.16,
        rotY: edge.rotY,
      });
    }
  }

  _emitInstancedBoxes(items, w, h, d, colorHex, key, castShadow) {
    if (items.length === 0) return;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = this.assets.getMaterial(`geo-inst-${key}`, () => {
      return new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
    });
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY ?? 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
  }

  _emitInstancedTanks(tanks) {
    if (tanks.length === 0) return;
    const geo = new THREE.CylinderGeometry(0.5, 0.5, 1.15, 10);
    const mat = this.assets.getMaterial('water-tank-inst-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 });
    });
    const mesh = new THREE.InstancedMesh(geo, mat, tanks.length);
    mesh.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    tanks.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHex(t.colorHex);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  _emitInstancedShutters(items) {
    if (items.length === 0) return;
    const geo = new THREE.BoxGeometry(3.2, 2.28, 0.12);
    const mat = ShopfrontAtlas.getShutterMaterial(this.assets);
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);

    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
  }

  _emitInstancedAwnings(items) {
    if (items.length === 0) return;
    const geo = new THREE.BoxGeometry(3.5, 0.1, 1.05);
    const mat = this.assets.getMaterial('geo-awning-inst-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    });
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.rotateX(0.24);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHex(it.colorHex);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  _extrudeFootprint(outer, holes, height) {
    try {
      const shape = new THREE.Shape();
      shape.moveTo(outer[0][0], -outer[0][1]);
      for (let i = 1; i < outer.length; i += 1) {
        shape.lineTo(outer[i][0], -outer[i][1]);
      }
      shape.closePath();

      for (const hole of holes) {
        if (hole.length < 3) continue;
        const hPath = new THREE.Path();
        hPath.moveTo(hole[0][0], -hole[0][1]);
        for (let i = 1; i < hole.length; i += 1) {
          hPath.lineTo(hole[i][0], -hole[i][1]);
        }
        hPath.closePath();
        shape.holes.push(hPath);
      }

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
        steps: 1,
        curveSegments: 1,
      });
      geo.rotateX(-Math.PI / 2);
      return geo;
    } catch {
      return null;
    }
  }

  _splitWallsAndRoof(extruded) {
    const nonIdx = extruded.index ? extruded.toNonIndexed() : extruded;
    const pos = nonIdx.getAttribute('position');
    const norm = nonIdx.getAttribute('normal');

    const wallPos = [];
    const wallNorm = [];
    const wallUv = [];
    const roofPos = [];
    const roofNorm = [];
    const roofUv = [];

    for (let i = 0; i < pos.count; i += 3) {
      const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
      if (ny < -0.5) continue;

      const targetPos = ny > 0.5 ? roofPos : wallPos;
      const targetNorm = ny > 0.5 ? roofNorm : wallNorm;
      const targetUv = ny > 0.5 ? roofUv : wallUv;

      for (let v = 0; v < 3; v += 1) {
        const idx = i + v;
        const px = pos.getX(idx);
        const py = pos.getY(idx);
        const pz = pos.getZ(idx);

        targetPos.push(px, py, pz);
        targetNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));

        if (ny > 0.5) {
          targetUv.push(px * 0.1, pz * 0.1);
        } else {
          const nx = Math.abs(norm.getX(idx));
          const uCoord = nx > 0.5 ? pz : px;
          targetUv.push(uCoord * 0.16, py / 3.2);
        }
      }
    }

    if (nonIdx !== extruded) nonIdx.dispose();

    const makeGeo = (p, n, u) => {
      if (p.length === 0) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      return g;
    };

    return {
      wallGeo: makeGeo(wallPos, wallNorm, wallUv),
      roofGeo: makeGeo(roofPos, roofNorm, roofUv),
    };
  }

  _getFacadeMaterial(key, colorHex, isBrick) {
    return this.assets.getMaterial(`geo-facade-${key}`, () => {
      const tex = this.assets.getCanvasTexture(
        `geo-facade-tex-${key}`,
        (ctx, canvas) => {
          ctx.fillStyle = colorHex;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          if (isBrick) {
            ctx.strokeStyle = 'rgba(70, 28, 18, 0.25)';
            ctx.lineWidth = 2;
            for (let y = 0; y < canvas.height; y += 16) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(canvas.width, y);
              ctx.stroke();
            }
          }

          ctx.fillStyle = 'rgba(40, 35, 30, 0.18)';
          ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

          for (const wx of [34, 154]) {
            // Chajja sunshade overhang shadow
            ctx.fillStyle = 'rgba(20, 20, 20, 0.28)';
            ctx.fillRect(wx - 8, 42, 84, 14);

            // Recessed window pane
            ctx.fillStyle = '#263f54';
            ctx.fillRect(wx, 56, 68, 108);

            // Window frame & sill
            ctx.strokeStyle = 'rgba(240, 236, 228, 0.65)';
            ctx.lineWidth = 4;
            ctx.strokeRect(wx, 56, 68, 108);
            ctx.fillStyle = 'rgba(220, 214, 204, 0.7)';
            ctx.fillRect(wx - 4, 164, 76, 8);
          }
        },
        { width: 256, height: 256, repeatX: 1, repeatY: 1 }
      );
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;

      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isBrick ? 0.9 : 0.84,
        metalness: 0.03,
      });
    });
  }
}
