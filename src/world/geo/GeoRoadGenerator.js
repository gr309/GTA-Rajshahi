import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CollisionSystem } from '../../physics/CollisionSystem.js';

/**
 * Generates Three.js road ribbons, intersection junctions, parallel dashed lane markings,
 * zebra crosswalks, curbs, and footpaths from processed OpenStreetMap road polylines.
 */
export class GeoRoadGenerator {
  /**
   * @param {import('../../core/AssetManager.js').AssetManager} assets
   * @param {import('../../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'GeoRoads';
  }

  /**
   * Build road surfaces, intersections, markings, crosswalks, and footpaths.
   * @param {object} worldData
   */
  build(worldData) {
    const roads = worldData.roads ?? [];
    const intersections = worldData.intersections ?? [];
    const buildings = worldData.buildings ?? [];

    const roadGeos = [];
    const footwayGeos = [];
    const curbGeos = [];
    const dashTransforms = [];
    const zebraTransforms = [];

    for (const road of roads) {
      if (!road.points || road.points.length < 2) continue;

      if (road.isFootway) {
        const geo = this._buildRibbonGeometry(road.points, road.width, 0.07);
        if (geo) footwayGeos.push(geo);
        continue;
      }

      const yLevel = 0.022 + (road.priority ?? 1) * 0.004;
      const geo = this._buildRibbonGeometry(road.points, road.width, yLevel);
      if (geo) roadGeos.push(geo);

      if ((road.priority ?? 1) >= 3 && !road.oneway) {
        this._collectCenterDashes(road.points, yLevel + 0.01, intersections, dashTransforms);
      }

      if ((road.priority ?? 1) >= 4) {
        this._collectRoadsideFootpaths(road, roads, intersections, buildings, footwayGeos, curbGeos);
        this._collectCrosswalks(road, roads, intersections, yLevel + 0.014, zebraTransforms);
      }
    }

    if (roadGeos.length > 0) {
      const mergedRoads = mergeGeometries(roadGeos, false);
      for (const g of roadGeos) g.dispose();
      if (mergedRoads) {
        const mesh = new THREE.Mesh(mergedRoads, this._getAsphaltMaterial());
        mesh.receiveShadow = true;
        mesh.name = 'GeoAsphaltRoads';
        this.group.add(mesh);
      }
    }

    const padGeos = [];
    for (const inter of intersections) {
      const pad = new THREE.CircleGeometry(inter.radius, 14);
      pad.rotateX(-Math.PI / 2);
      pad.translate(inter.x, 0.048, inter.z);
      padGeos.push(pad);
    }
    if (padGeos.length > 0) {
      const mergedPads = mergeGeometries(padGeos, false);
      for (const g of padGeos) g.dispose();
      if (mergedPads) {
        const mesh = new THREE.Mesh(mergedPads, this._getAsphaltMaterial());
        mesh.receiveShadow = true;
        mesh.name = 'GeoIntersections';
        this.group.add(mesh);
      }
    }

    if (footwayGeos.length > 0) {
      const mergedFootways = mergeGeometries(footwayGeos, false);
      for (const g of footwayGeos) g.dispose();
      if (mergedFootways) {
        const mesh = new THREE.Mesh(mergedFootways, this._getFootpathMaterial());
        mesh.receiveShadow = true;
        mesh.name = 'GeoFootpaths';
        this.group.add(mesh);
      }
    }

    if (curbGeos.length > 0) {
      const mergedCurbs = mergeGeometries(curbGeos, false);
      for (const g of curbGeos) g.dispose();
      if (mergedCurbs) {
        const curbMat = this.assets.getMaterial('geo-curb-mat', () => {
          return new THREE.MeshStandardMaterial({ color: 0x8e897e, roughness: 0.9 });
        });
        const mesh = new THREE.Mesh(mergedCurbs, curbMat);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }

    // Parallel centerline dashes (aligned along +Z, rotated by atan2(dx, dz))
    if (dashTransforms.length > 0) {
      const dashGeo = new THREE.PlaneGeometry(0.16, 2.4);
      dashGeo.rotateX(-Math.PI / 2);
      const dashes = new THREE.InstancedMesh(
        dashGeo,
        this._getMarkingMaterial(),
        dashTransforms.length
      );
      const dummy = new THREE.Object3D();
      dashTransforms.forEach((d, i) => {
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, d.rotY, 0);
        dummy.updateMatrix();
        dashes.setMatrixAt(i, dummy.matrix);
      });
      dashes.instanceMatrix.needsUpdate = true;
      this.group.add(dashes);
    }

    // Zebra crosswalk stripes at major intersections
    if (zebraTransforms.length > 0) {
      const zebraGeo = new THREE.PlaneGeometry(0.4, 1.45);
      zebraGeo.rotateX(-Math.PI / 2);
      const zebras = new THREE.InstancedMesh(
        zebraGeo,
        this._getMarkingMaterial(),
        zebraTransforms.length
      );
      const dummy = new THREE.Object3D();
      zebraTransforms.forEach((z, i) => {
        dummy.position.set(z.x, z.y, z.z);
        dummy.rotation.set(0, z.rotY, 0);
        dummy.updateMatrix();
        zebras.setMatrixAt(i, dummy.matrix);
      });
      zebras.instanceMatrix.needsUpdate = true;
      this.group.add(zebras);
    }

    return this.group;
  }

  _buildRibbonGeometry(points, width, y) {
    if (points.length < 2) return null;
    const halfW = width * 0.5;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    let cumDist = 0;

    for (let i = 0; i < points.length; i += 1) {
      const [px, pz] = points[i];
      if (i > 0) {
        cumDist += Math.hypot(px - points[i - 1][0], pz - points[i - 1][1]);
      }

      let nx = 0;
      let nz = 0;

      if (i === 0) {
        const dx = points[1][0] - px;
        const dz = points[1][1] - pz;
        const len = Math.hypot(dx, dz) || 1;
        nx = -dz / len;
        nz = dx / len;
      } else if (i === points.length - 1) {
        const dx = px - points[i - 1][0];
        const dz = pz - points[i - 1][1];
        const len = Math.hypot(dx, dz) || 1;
        nx = -dz / len;
        nz = dx / len;
      } else {
        const dx1 = px - points[i - 1][0];
        const dz1 = pz - points[i - 1][1];
        const len1 = Math.hypot(dx1, dz1) || 1;
        const n1x = -dz1 / len1;
        const n1z = dx1 / len1;

        const dx2 = points[i + 1][0] - px;
        const dz2 = points[i + 1][1] - pz;
        const len2 = Math.hypot(dx2, dz2) || 1;
        const n2x = -dz2 / len2;
        const n2z = dx2 / len2;

        const avgX = n1x + n2x;
        const avgZ = n1z + n2z;
        const avgLen = Math.hypot(avgX, avgZ);
        if (avgLen > 0.2) {
          nx = avgX / avgLen;
          nz = avgZ / avgLen;
        } else {
          nx = n1x;
          nz = n1z;
        }
      }

      positions.push(px - nx * halfW, y, pz - nz * halfW);
      positions.push(px + nx * halfW, y, pz + nz * halfW);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, cumDist * 0.15, 1, cumDist * 0.15);

      if (i > 0) {
        const v0 = (i - 1) * 2;
        const v1 = v0 + 1;
        const v2 = v0 + 2;
        const v3 = v0 + 3;
        indices.push(v0, v1, v2, v1, v3, v2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  _collectCenterDashes(points, y, intersections, out) {
    const step = 5.4;
    for (let i = 0; i < points.length - 1; i += 1) {
      const [ax, az] = points[i];
      const [bx, bz] = points[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 6) continue;

      const rotY = Math.atan2(dx, dz);
      const ux = dx / segLen;
      const uz = dz / segLen;

      for (let d = 3.2; d <= segLen - 3.2; d += step) {
        const cx = ax + ux * d;
        const cz = az + uz * d;

        let nearInter = false;
        for (let k = 0; k < intersections.length; k += 1) {
          const inter = intersections[k];
          if (Math.hypot(cx - inter.x, cz - inter.z) < inter.radius + 1.5) {
            nearInter = true;
            break;
          }
        }
        if (!nearInter) {
          out.push({ x: cx, y, z: cz, rotY });
        }
      }
    }
  }

  _isSpotBlockedByOtherRoadOrInter(x, z, selfRoadId, allRoads, intersections, extraPad = 0.6) {
    for (let rIdx = 0; rIdx < allRoads.length; rIdx += 1) {
      const other = allRoads[rIdx];
      if (other.id === selfRoadId || other.isFootway) continue;
      const halfOther = other.width * 0.5 + extraPad;
      for (let k = 0; k < other.points.length - 1; k += 1) {
        const [ox1, oz1] = other.points[k];
        const [ox2, oz2] = other.points[k + 1];
        const odx = ox2 - ox1;
        const odz = oz2 - oz1;
        const oLenSq = odx * odx + odz * odz || 1;
        const t = Math.max(0, Math.min(1, ((x - ox1) * odx + (z - oz1) * odz) / oLenSq));
        if (Math.hypot(x - (ox1 + t * odx), z - (oz1 + t * odz)) < halfOther) {
          return true;
        }
      }
    }
    for (let k = 0; k < intersections.length; k += 1) {
      if (Math.hypot(x - intersections[k].x, z - intersections[k].z) < intersections[k].radius + 2.0) {
        return true;
      }
    }
    return false;
  }

  _collectCrosswalks(road, allRoads, intersections, y, out) {
    const pts = road.points;
    const span = Math.max(4.0, Math.min(8.0, road.width - 1.6));
    const stripes = Math.max(4, Math.floor(span / 1.0));
    const step = span / stripes;

    for (let i = 0; i < pts.length - 1; i += 1) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 16) continue;

      const ux = dx / len;
      const uz = dz / len;
      const nx = -uz;
      const nz = ux;
      const rotY = Math.atan2(dx, dz);

      for (const endIdx of [0, 1]) {
        const ex = endIdx === 0 ? ax : bx;
        const ez = endIdx === 0 ? az : bz;
        let matchedInter = null;
        for (const inter of intersections) {
          if (Math.hypot(ex - inter.x, ez - inter.z) < 1.5 && inter.radius >= 3.8) {
            matchedInter = inter;
            break;
          }
        }
        if (!matchedInter) continue;

        const dirSign = endIdx === 0 ? 1 : -1;
        const offsetDist = Math.max(matchedInter.radius + 1.6, road.width * 0.5 + 1.6);
        if (offsetDist >= len * 0.42) continue;

        const cx = ex + ux * dirSign * offsetDist;
        const cz = ez + uz * dirSign * offsetDist;

        // Skip crosswalk stripe if its center lands inside an adjacent parallel carriageway
        let overlapsOther = false;
        for (let rIdx = 0; rIdx < allRoads.length; rIdx += 1) {
          const other = allRoads[rIdx];
          if (other.id === road.id || other.isFootway) continue;
          const halfOther = other.width * 0.5 + 0.4;
          for (let k = 0; k < other.points.length - 1; k += 1) {
            const [ox1, oz1] = other.points[k];
            const [ox2, oz2] = other.points[k + 1];
            const odx = ox2 - ox1;
            const odz = oz2 - oz1;
            const oLenSq = odx * odx + odz * odz || 1;
            const t = Math.max(0, Math.min(1, ((cx - ox1) * odx + (cz - oz1) * odz) / oLenSq));
            if (Math.hypot(cx - (ox1 + t * odx), cz - (oz1 + t * odz)) < halfOther) {
              overlapsOther = true;
              break;
            }
          }
          if (overlapsOther) break;
        }
        if (overlapsOther) continue;

        for (let s = 0; s < stripes; s += 1) {
          const off = -span * 0.5 + step * 0.5 + s * step;
          out.push({ x: cx + nx * off, y, z: cz + nz * off, rotY });
        }
      }
    }
  }

  _collectRoadsideFootpaths(road, allRoads, intersections, buildings, outGeos, outCurbs) {
    const points = road.points;
    const roadWidth = road.width;
    const fpWidth = 1.6;
    const sideOffset = roadWidth * 0.5 + fpWidth * 0.5;
    const curbOffset = roadWidth * 0.5 + 0.1;

    for (let i = 0; i < points.length - 1; i += 1) {
      const [ax, az] = points[i];
      const [bx, bz] = points[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 12) continue;

      const nx = -dz / len;
      const nz = dx / len;
      const ux = dx / len;
      const uz = dz / len;
      const trim = Math.min(6.0, len * 0.25);

      for (const side of [-1, 1]) {
        const p1x = ax + ux * trim + nx * sideOffset * side;
        const p1z = az + uz * trim + nz * sideOffset * side;
        const p2x = bx - ux * trim + nx * sideOffset * side;
        const p2z = bz - uz * trim + nz * sideOffset * side;

        let blocked = false;
        for (const sT of [0.15, 0.5, 0.85]) {
          const fx = p1x + (p2x - p1x) * sT;
          const fz = p1z + (p2z - p1z) * sT;

          for (let bIdx = 0; bIdx < buildings.length; bIdx += 1) {
            const b = buildings[bIdx];
            if (
              fx >= b.bounds.minX - 0.9 &&
              fx <= b.bounds.maxX + 0.9 &&
              fz >= b.bounds.minZ - 0.9 &&
              fz <= b.bounds.maxZ + 0.9 &&
              CollisionSystem.pointInPolygon(fx, fz, b)
            ) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;

          if (this._isSpotBlockedByOtherRoadOrInter(fx, fz, road.id, allRoads, intersections, 0.9)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        const geo = this._buildRibbonGeometry([[p1x, p1z], [p2x, p2z]], fpWidth, 0.085);
        if (geo) outGeos.push(geo);

        const c1 = [ax + ux * trim + nx * curbOffset * side, az + uz * trim + nz * curbOffset * side];
        const c2 = [bx - ux * trim + nx * curbOffset * side, bz - uz * trim + nz * curbOffset * side];
        const curbGeo = this._buildRibbonGeometry([c1, c2], 0.18, 0.095);
        if (curbGeo) outCurbs.push(curbGeo);
      }
    }
  }

  _getAsphaltMaterial() {
    const tex = this.assets.getCanvasTexture(
      'geo-road-asphalt-v2',
      (ctx, canvas) => {
        ctx.fillStyle = '#33363c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Subtle longitudinal tire wear bands
        ctx.fillStyle = 'rgba(20, 22, 26, 0.18)';
        ctx.fillRect(36, 0, 52, canvas.height);
        ctx.fillRect(168, 0, 52, canvas.height);

        // Bitumen aggregate speckle
        for (let i = 0; i < 2400; i += 1) {
          const x = (i * 53 + 7) % canvas.width;
          const y = (i * 97 + 13) % canvas.height;
          const shade = 44 + (i % 32);
          ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 4})`;
          ctx.fillRect(x, y, 2, 2);
        }
      },
      { width: 256, height: 256, repeatX: 2, repeatY: 2 }
    );

    const roughTex = this.assets.getCanvasTexture(
      'geo-road-asphalt-rough',
      (ctx, canvas) => {
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#b4b4b4';
        ctx.fillRect(36, 0, 52, canvas.height);
        ctx.fillRect(168, 0, 52, canvas.height);
      },
      { width: 128, height: 128, repeatX: 2, repeatY: 2 }
    );

    return this.assets.getMaterial('geo-road-asphalt-mat', () => {
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughnessMap: roughTex,
        bumpMap: tex,
        bumpScale: 0.02,
        roughness: 0.92,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    });
  }

  _getFootpathMaterial() {
    const tex = this.assets.getCanvasTexture(
      'geo-footpath-tile',
      (ctx, canvas) => {
        ctx.fillStyle = '#bab4a7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(70, 66, 60, 0.24)';
        ctx.lineWidth = 2;
        for (let i = 0; i <= canvas.width; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, canvas.height);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(canvas.width, i);
          ctx.stroke();
        }
      },
      { width: 256, height: 256, repeatX: 2, repeatY: 2 }
    );

    return this.assets.getMaterial('geo-footpath-mat', () => {
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
      });
    });
  }

  _getMarkingMaterial() {
    return this.assets.getMaterial('road-marking-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xf4f1e6,
        roughness: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
    });
  }
}
