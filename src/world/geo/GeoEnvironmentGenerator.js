import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CollisionSystem } from '../../physics/CollisionSystem.js';

/**
 * Generates geographic parks (Bhubonmohon Park), Rajshahi urban ponds (Sonadighi),
 * OSM + procedural roadside trees, streetlights, utility poles & overhead wires,
 * benches, trash bins, tea stalls, planters, and road signs.
 */
export class GeoEnvironmentGenerator {
  /**
   * @param {import('../../core/AssetManager.js').AssetManager} assets
   * @param {import('../../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'GeoEnvironment';
  }

  /**
   * @param {object} worldData
   */
  build(worldData) {
    const parks = worldData.parks ?? [];
    const waterBodies = worldData.waterBodies ?? [];
    const buildings = worldData.buildings ?? [];
    const roads = worldData.roads ?? [];
    const osmTrees = worldData.trees ?? [];

    const trees = [...osmTrees];
    const benches = [];
    const bins = [];
    const planters = [];
    const teaStalls = [];

    this._buildParks(parks, trees, benches, planters);
    this._buildWaterBodies(waterBodies, buildings, roads, trees, benches);
    this._generateRoadsideDecorations(roads, buildings, waterBodies, trees, benches, bins, teaStalls);

    this._buildTrees(trees);
    this._buildStreetlightsAndUtilityWoles(roads, buildings, waterBodies);
    this._buildBenches(benches);
    this._buildBins(bins);
    this._buildPlanters(planters);
    this._buildTeaStalls(teaStalls);
    this._buildRoadSigns(worldData);
    return this.group;
  }

  _polygonToGroundGeo(outer, holes, y) {
    try {
      const shape = new THREE.Shape();
      shape.moveTo(outer[0][0], -outer[0][1]);
      for (let i = 1; i < outer.length; i += 1) {
        shape.lineTo(outer[i][0], -outer[i][1]);
      }
      shape.closePath();

      for (const h of holes ?? []) {
        if (h.length < 3) continue;
        const hp = new THREE.Path();
        hp.moveTo(h[0][0], -h[0][1]);
        for (let i = 1; i < h.length; i += 1) hp.lineTo(h[i][0], -h[i][1]);
        hp.closePath();
        shape.holes.push(hp);
      }

      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, y, 0);
      return geo;
    } catch {
      return null;
    }
  }

  _buildParks(parks, outTrees, outBenches, outPlanters) {
    const lawnGeos = [];
    const pathGeos = [];

    for (const p of parks) {
      if (!p.outer || p.outer.length < 3) continue;
      const lawn = this._polygonToGroundGeo(p.outer, p.holes, 0.04);
      if (lawn) lawnGeos.push(lawn);

      const b = p.bounds;
      const cx = p.centroid?.x ?? (b.minX + b.maxX) * 0.5;
      const cz = p.centroid?.z ?? (b.minZ + b.maxZ) * 0.5;
      const spanW = Math.max(8, (b.maxX - b.minX) * 0.78);
      const spanD = Math.max(8, (b.maxZ - b.minZ) * 0.78);

      // Cross walkways inside Bhubonmohon Park (split arm avoids center overlap)
      const pathX = new THREE.PlaneGeometry(spanW, 2.4);
      pathX.rotateX(-Math.PI / 2);
      pathX.translate(cx, 0.065, cz);
      pathGeos.push(pathX);

      const armLen = (spanD - 2.4) * 0.5;
      if (armLen > 1) {
        for (const zSign of [-1, 1]) {
          const arm = new THREE.PlaneGeometry(2.4, armLen);
          arm.rotateX(-Math.PI / 2);
          arm.translate(cx, 0.065, cz + zSign * (1.2 + armLen * 0.5));
          pathGeos.push(arm);
        }
      }

      // Central civic monument / planter
      outPlanters.push({ x: cx, z: cz, scale: 2.2 });

      // Park benches facing walkway
      outBenches.push(
        { x: cx - 5.5, z: cz - 1.8, rotY: 0 },
        { x: cx + 5.5, z: cz + 1.8, rotY: Math.PI },
        { x: cx - 1.8, z: cz + 6.5, rotY: Math.PI * 0.5 },
        { x: cx + 1.8, z: cz - 6.5, rotY: -Math.PI * 0.5 }
      );

      // Shade trees inside park corners
      const offsets = [
        [-spanW * 0.3, -spanD * 0.3],
        [spanW * 0.3, -spanD * 0.3],
        [-spanW * 0.3, spanD * 0.3],
        [spanW * 0.3, spanD * 0.3],
        [0, -spanD * 0.36],
        [0, spanD * 0.36],
      ];
      for (const [ox, oz] of offsets) {
        const tx = cx + ox;
        const tz = cz + oz;
        if (CollisionSystem.pointInPolygon(tx, tz, p)) {
          outTrees.push({ x: tx, z: tz, scale: 1.15, variant: 'banyan', source: 'procedural' });
        }
      }
    }

    if (lawnGeos.length > 0) {
      const merged = mergeGeometries(lawnGeos, false);
      for (const g of lawnGeos) g.dispose();
      if (merged) {
        const mat = this.assets.getMaterial('geo-park-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0x4b8940, roughness: 0.92 });
        });
        const mesh = new THREE.Mesh(merged, mat);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }

    if (pathGeos.length > 0) {
      const merged = mergeGeometries(pathGeos, false);
      for (const g of pathGeos) g.dispose();
      if (merged) {
        const mat = this.assets.getMaterial('geo-park-path-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0xcabfae, roughness: 0.88 });
        });
        const mesh = new THREE.Mesh(merged, mat);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  _buildWaterBodies(waterBodies, buildings, roads, outTrees, outBenches) {
    const waterGeos = [];
    const rimGeos = [];

    for (const w of waterBodies) {
      if (!w.outer || w.outer.length < 3) continue;
      const g = this._polygonToGroundGeo(w.outer, w.holes, 0.05);
      if (g) waterGeos.push(g);

      // Stone/concrete shoreline embankment rim along verified water perimeter
      for (let i = 0; i < w.outer.length; i += 1) {
        const [ax, az] = w.outer[i];
        const [bx, bz] = w.outer[(i + 1) % w.outer.length];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 1.0) continue;

        const rim = new THREE.BoxGeometry(1.1, 0.24, len + 0.3);
        rim.rotateY(Math.atan2(dx, dz));
        rim.translate((ax + bx) * 0.5, 0.12, (az + bz) * 0.5);
        rimGeos.push(rim);
      }

      // Lakeside tree/bench near clear eastern/southern edge
      const gx = w.bounds.maxX + 2.2;
      const gz = (w.bounds.minZ + w.bounds.maxZ) * 0.5;
      if (this._isSpotClear(gx, gz, buildings, waterBodies, roads, 1.5)) {
        outBenches.push({ x: gx, z: gz, rotY: -Math.PI * 0.5 });
        outTrees.push({ x: gx + 1.0, z: gz + 6.0, scale: 1.15, variant: 'mango', source: 'procedural' });
      }

      if (this.physics) {
        this.physics.addStaticPolygon(
          w.id,
          w.outer,
          w.holes ?? [],
          0,
          1.4,
          w.bounds,
          { blocksCamera: false }
        );
      }
    }

    if (rimGeos.length > 0) {
      const mergedRim = mergeGeometries(rimGeos, false);
      for (const g of rimGeos) g.dispose();
      if (mergedRim) {
        const rimMat = this.assets.getMaterial('geo-water-rim-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0x9b9284, roughness: 0.9 });
        });
        const rimMesh = new THREE.Mesh(mergedRim, rimMat);
        rimMesh.castShadow = true;
        rimMesh.receiveShadow = true;
        this.group.add(rimMesh);
      }
    }

    if (waterGeos.length > 0) {
      const merged = mergeGeometries(waterGeos, false);
      for (const g of waterGeos) g.dispose();
      if (merged) {
        const waterTex = this.assets.getCanvasTexture(
          'geo-water-ripple',
          (ctx, canvas) => {
            ctx.fillStyle = '#247396';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            for (let i = 0; i < 360; i += 1) {
              const x = (i * 71) % canvas.width;
              const y = (i * 113) % canvas.height;
              ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 210, 235, 0.16)' : 'rgba(18, 70, 96, 0.18)';
              ctx.fillRect(x, y, 22, 3);
            }
          },
          { width: 256, height: 256, repeatX: 6, repeatY: 6 }
        );
        const mat = this.assets.getMaterial('geo-water-mat', () => {
          return new THREE.MeshStandardMaterial({
            map: waterTex,
            roughness: 0.16,
            metalness: 0.14,
          });
        });
        const mesh = new THREE.Mesh(merged, mat);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  _isSpotClear(x, z, buildings, waterBodies, roads, margin = 1.4) {
    for (let i = 0; i < buildings.length; i += 1) {
      const b = buildings[i];
      if (
        x >= b.bounds.minX - margin &&
        x <= b.bounds.maxX + margin &&
        z >= b.bounds.minZ - margin &&
        z <= b.bounds.maxZ + margin &&
        CollisionSystem.pointInPolygon(x, z, b)
      ) {
        return false;
      }
    }
    for (let i = 0; i < waterBodies.length; i += 1) {
      const w = waterBodies[i];
      if (
        x >= w.bounds.minX - margin &&
        x <= w.bounds.maxX + margin &&
        z >= w.bounds.minZ - margin &&
        z <= w.bounds.maxZ + margin &&
        CollisionSystem.pointInPolygon(x, z, w)
      ) {
        return false;
      }
    }
    for (let i = 0; i < roads.length; i += 1) {
      const r = roads[i];
      const half = r.width * 0.5 + 0.5;
      for (let k = 0; k < r.points.length - 1; k += 1) {
        const [ax, az] = r.points[k];
        const [bx, bz] = r.points[k + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
        if (Math.hypot(x - (ax + t * dx), z - (az + t * dz)) < half) {
          return false;
        }
      }
    }
    return true;
  }

  _generateRoadsideDecorations(roads, buildings, waterBodies, outTrees, outBenches, outBins, outTeaStalls) {
    for (const road of roads) {
      if ((road.priority ?? 1) < 3) continue;
      const treeOff = road.width * 0.5 + 1.8;
      const propOff = road.width * 0.5 + 1.05;

      for (let i = 0; i < road.points.length - 1; i += 1) {
        const [ax, az] = road.points[i];
        const [bx, bz] = road.points[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 22) continue;

        const nx = -dz / len;
        const nz = dx / len;
        const ux = dx / len;
        const uz = dz / len;
        const rotY = Math.atan2(nx, nz);

        for (let d = 14; d < len - 10; d += 28) {
          const side = Math.floor(d / 28) % 2 === 0 ? 1 : -1;
          const tx = ax + ux * d + nx * treeOff * side;
          const tz = az + uz * d + nz * treeOff * side;

          if (this._isSpotClear(tx, tz, buildings, waterBodies, roads, 1.8)) {
            outTrees.push({
              x: tx,
              z: tz,
              scale: 0.95 + ((Math.abs(Math.round(tx + tz)) % 3) * 0.1),
              variant: Math.abs(Math.round(tx)) % 2 === 0 ? 'mango' : 'neem',
              source: 'procedural',
            });
          }

          // Trash bins & occasional street benches / tea stalls along trunk/secondary avenues
          if ((road.priority ?? 1) >= 4) {
            const px = ax + ux * (d + 5) + nx * propOff * -side;
            const pz = az + uz * (d + 5) + nz * propOff * -side;
            if (this._isSpotClear(px, pz, buildings, waterBodies, roads, 0.7)) {
              if (Math.abs(Math.round(px)) % 3 === 0) {
                outBenches.push({ x: px, z: pz, rotY: rotY + (side > 0 ? 0 : Math.PI) });
              } else {
                outBins.push({ x: px, z: pz });
              }
            }

            if (d === 14 && outTeaStalls.length < 8) {
              const sx = ax + ux * 18 + nx * (road.width * 0.5 + 2.1);
              const sz = az + uz * 18 + nz * (road.width * 0.5 + 2.1);
              if (this._isSpotClear(sx, sz, buildings, waterBodies, roads, 1.6)) {
                outTeaStalls.push({ x: sx, z: sz, rotY });
              }
            }
          }
        }
      }
    }
  }

  _buildTrees(trees) {
    if (trees.length === 0) return;

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7);
    const trunkMat = this.assets.getMaterial('tree-trunk-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.95 });
    });
    const crownGeo = new THREE.IcosahedronGeometry(1.75, 1);
    const foliageMat = this.assets.getMaterial('tree-foliage-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        flatShading: true,
      });
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
    const crowns = new THREE.InstancedMesh(crownGeo, foliageMat, trees.length);
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = { mango: 0x3b7d3c, neem: 0x4b8a42, banyan: 0x2d6934 };

    trees.forEach((t, i) => {
      const s = t.scale ?? 1.0;
      const yaw = (i * 1.618) % (Math.PI * 2);

      dummy.position.set(t.x, 1.4 * s, t.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.45 * s, t.z);
      dummy.scale.set(s, s * 0.95, s);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      color.setHex(palette[t.variant] ?? palette.mango);
      crowns.setColorAt(i, color);

      if (this.physics) {
        const r = 0.28 * s;
        this.physics.addStaticBox(
          `geo-tree-${i}`,
          t.x - r,
          0,
          t.z - r,
          t.x + r,
          3.2 * s,
          t.z + r,
          { blocksCamera: false }
        );
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.group.add(trunks, crowns);
  }

  _buildStreetlightsAndUtilityWoles(roads, buildings, waterBodies) {
    const lights = [];
    const poles = [];
    const wireGeos = [];

    for (const road of roads) {
      if ((road.priority ?? 1) < 3) continue;
      const offset = road.width * 0.5 + 0.65;
      let prevPole = null;

      for (let i = 0; i < road.points.length - 1; i += 1) {
        const [ax, az] = road.points[i];
        const [bx, bz] = road.points[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 16) continue;

        const nx = -dz / len;
        const nz = dx / len;
        const ux = dx / len;
        const uz = dz / len;
        const rotY = Math.atan2(-nx, nz);

        for (let d = 10; d < len - 8; d += 30) {
          const sx = ax + ux * d + nx * offset;
          const sz = az + uz * d + nz * offset;
          if (this._isSpotClear(sx, sz, buildings, waterBodies, roads, 0.5)) {
            lights.push({ x: sx, z: sz, rotY });
          }

          // Electric utility pole on opposite side + overhead wire span
          const px = ax + ux * (d + 4) - nx * (offset + 0.25);
          const pz = az + uz * (d + 4) - nz * (offset + 0.25);
          if (this._isSpotClear(px, pz, buildings, waterBodies, roads, 0.5)) {
            poles.push({ x: px, z: pz, rotY });
            if (prevPole) {
              const wdx = px - prevPole.x;
              const wdz = pz - prevPole.z;
              const wLen = Math.hypot(wdx, wdz);
              if (wLen > 5 && wLen < 42) {
                const wire = new THREE.BoxGeometry(0.03, 0.03, wLen);
                wire.rotateY(Math.atan2(wdx, wdz));
                wire.translate((px + prevPole.x) * 0.5, 6.85, (pz + prevPole.z) * 0.5);
                wireGeos.push(wire);
              }
            }
            prevPole = { x: px, z: pz };
          }
        }
      }
    }

    if (lights.length > 0) {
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

      const poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat, lights.length);
      const headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), lampMat, lights.length);
      poleMesh.castShadow = true;

      const dummy = new THREE.Object3D();
      lights.forEach((p, i) => {
        dummy.position.set(p.x, 3.1, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.updateMatrix();
        poleMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 6.15, p.z);
        dummy.updateMatrix();
        headMesh.setMatrixAt(i, dummy.matrix);

        if (this.physics) {
          this.physics.addStaticBox(
            `geo-sl-${i}`,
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
      poleMesh.instanceMatrix.needsUpdate = true;
      headMesh.instanceMatrix.needsUpdate = true;
      this.group.add(poleMesh, headMesh);
    }

    if (poles.length > 0) {
      const utMat = this.assets.getMaterial('utility-pole-mat', () => {
        return new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.9 });
      });
      const utPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.15, 7.4, 7), utMat, poles.length);
      const utCross = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), utMat, poles.length);
      utPoles.castShadow = true;

      const dummy = new THREE.Object3D();
      poles.forEach((p, i) => {
        dummy.position.set(p.x, 3.7, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.updateMatrix();
        utPoles.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 6.9, p.z);
        dummy.updateMatrix();
        utCross.setMatrixAt(i, dummy.matrix);

        if (this.physics) {
          this.physics.addStaticBox(
            `geo-ut-${i}`,
            p.x - 0.16,
            0,
            p.z - 0.16,
            p.x + 0.16,
            7.4,
            p.z + 0.16,
            { blocksCamera: false }
          );
        }
      });
      utPoles.instanceMatrix.needsUpdate = true;
      utCross.instanceMatrix.needsUpdate = true;
      this.group.add(utPoles, utCross);
    }

    if (wireGeos.length > 0) {
      const mergedWires = mergeGeometries(wireGeos, false);
      for (const g of wireGeos) g.dispose();
      if (mergedWires) {
        const wireMat = this.assets.getMaterial('geo-wire-mat', () => {
          return new THREE.MeshBasicMaterial({ color: 0x202428 });
        });
        this.group.add(new THREE.Mesh(mergedWires, wireMat));
      }
    }
  }

  _buildBenches(benches) {
    if (benches.length === 0) return;
    const woodMat = this.assets.getMaterial('bench-wood-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x8c5630, roughness: 0.82 });
    });
    const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.45, 0.5), woodMat, benches.length);
    seats.castShadow = true;
    const dummy = new THREE.Object3D();

    benches.forEach((b, i) => {
      dummy.position.set(b.x, 0.25, b.z);
      dummy.rotation.set(0, b.rotY ?? 0, 0);
      dummy.updateMatrix();
      seats.setMatrixAt(i, dummy.matrix);

      if (this.physics) {
        const c = Math.abs(Math.cos(b.rotY ?? 0));
        const s = Math.abs(Math.sin(b.rotY ?? 0));
        const hx = 0.8 * c + 0.25 * s;
        const hz = 0.8 * s + 0.25 * c;
        this.physics.addStaticBox(
          `geo-bench-${i}`,
          b.x - hx,
          0,
          b.z - hz,
          b.x + hx,
          0.7,
          b.z + hz,
          { blocksCamera: false }
        );
      }
    });
    seats.instanceMatrix.needsUpdate = true;
    this.group.add(seats);
  }

  _buildBins(bins) {
    if (bins.length === 0) return;
    const binMat = this.assets.getMaterial('geo-bin-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x1c7c54, roughness: 0.65 });
    });
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.2, 0.78, 8), binMat, bins.length);
    mesh.castShadow = true;
    const dummy = new THREE.Object3D();
    bins.forEach((b, i) => {
      dummy.position.set(b.x, 0.39, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
  }

  _buildPlanters(planters) {
    if (planters.length === 0) return;
    const mat = this.assets.getMaterial('park-monument-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xa44b39, roughness: 0.8 });
    });
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.0, 1.15, 0.6, 12), mat, planters.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    planters.forEach((p, i) => {
      const s = p.scale ?? 1.0;
      dummy.position.set(p.x, 0.3, p.z);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (this.physics) {
        this.physics.addStaticBox(
          `geo-planter-${i}`,
          p.x - s,
          0,
          p.z - s,
          p.x + s,
          0.9,
          p.z + s,
          { blocksCamera: false }
        );
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.group.add(mesh);
  }

  _buildTeaStalls(stalls) {
    if (stalls.length === 0) return;
    const stallMat = this.assets.getMaterial('geo-teastall-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x7d4c2c, roughness: 0.85 });
    });
    const roofMat = this.assets.getMaterial('geo-teastall-roof-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0xc94c38, roughness: 0.72 });
    });

    const counters = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, 1.05, 1.1), stallMat, stalls.length);
    const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.14, 1.6), roofMat, stalls.length);
    counters.castShadow = true;
    roofs.castShadow = true;

    const dummy = new THREE.Object3D();
    stalls.forEach((st, i) => {
      dummy.position.set(st.x, 0.525, st.z);
      dummy.rotation.set(0, st.rotY, 0);
      dummy.updateMatrix();
      counters.setMatrixAt(i, dummy.matrix);

      dummy.position.set(st.x, 2.25, st.z);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);

      if (this.physics) {
        this.physics.addStaticBox(
          `geo-teastall-${i}`,
          st.x - 1.1,
          0,
          st.z - 1.1,
          st.x + 1.1,
          2.3,
          st.z + 1.1,
          { blocksCamera: false }
        );
      }
    });
    counters.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    this.group.add(counters, roofs);
  }

  _buildRoadSigns(worldData) {
    const signs = [
      { x: 6.5, z: -6.5, rotY: -2.35, label: 'ZERO POINT', sub: 'Shaheb Bazar' },
      { x: -75.0, z: -85.0, rotY: 0.35, label: 'BHUBONMOHON PARK', sub: 'Rajshahi' },
    ];
    const buildings = worldData.buildings ?? [];
    const waterBodies = worldData.waterBodies ?? [];
    const roads = worldData.roads ?? [];
    const postMat = this.assets.getMaterial('sign-post-mat', () => {
      return new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.5, metalness: 0.5 });
    });

    signs.forEach((s, i) => {
      if (!this._isSpotClear(s.x, s.z, buildings, waterBodies, roads, 0.5)) return;
      const tex = this.assets.getCanvasTexture(
        `geo-roadsign-${i}`,
        (ctx, canvas) => {
          ctx.fillStyle = '#0d5c3b';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 5;
          ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.font = 'bold 22px "Inter", sans-serif';
          ctx.fillText(s.label, canvas.width * 0.5, 44);
          ctx.font = '16px "Inter", sans-serif';
          ctx.fillStyle = '#d4f3e3';
          ctx.fillText(s.sub, canvas.width * 0.5, 82);
        },
        { width: 256, height: 112 }
      );
      const signMat = this.assets.getMaterial(`geo-roadsign-mat-${i}`, () => {
        return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
      });

      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);
      g.rotation.y = s.rotY;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8), postMat);
      post.position.y = 1.35;
      post.castShadow = true;
      g.add(post);

      const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.66, 0.06), signMat);
      board.position.y = 2.55;
      board.castShadow = true;
      g.add(board);

      this.group.add(g);
    });
  }
}
