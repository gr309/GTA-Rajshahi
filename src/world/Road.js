import * as THREE from 'three';

const FOOTPATH_HEIGHT = 0.14;
const ROAD_Y = 0.025;
const MARKING_Y = 0.038;

/**
 * Generates asphalt roads, instanced lane markings, intersection crosswalks,
 * corner sidewalk aprons, and split raised concrete footpaths.
 */
export class RoadSystem {
  /**
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} physics
   */
  constructor(assets, physics = null) {
    this.assets = assets;
    this.physics = physics;
    this.group = new THREE.Group();
    this.group.name = 'RoadsAndFootpaths';

    /** @type {Array<{ x: number, y: number, z: number, rotY: number }>} */
    this._dashTransforms = [];
    /** @type {Array<{ x: number, y: number, z: number, rotY: number }>} */
    this._zebraTransforms = [];
  }

  /**
   * Build all roads, intersections, crosswalks, and footpaths.
   * @param {Array<object>} roads
   */
  build(roads) {
    const asphaltMat = this._getAsphaltMaterial();
    const markingMat = this._getMarkingMaterial();
    const footpathMat = this._getFootpathMaterial();
    const curbMat = this._getCurbMaterial();

    const xRoads = roads.filter((r) => r.axis === 'x');
    const zRoads = roads.filter((r) => r.axis === 'z');

    for (const road of roads) {
      this._buildRoadSurface(road, asphaltMat);
      this._buildRoadMarkings(road, xRoads, zRoads, markingMat);
      this._buildFootpaths(road, xRoads, zRoads, footpathMat, curbMat);
    }

    this._buildIntersections(xRoads, zRoads, asphaltMat, footpathMat, curbMat);
    this._flushInstancedMarkings(markingMat);
    return this.group;
  }

  _getAsphaltMaterial() {
    const tex = this.assets.getCanvasTexture(
      'road-asphalt',
      (ctx, canvas) => {
        ctx.fillStyle = '#33363b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < 1600; i += 1) {
          const x = (i * 53) % canvas.width;
          const y = (i * 97) % canvas.height;
          const shade = 44 + (i % 24);
          ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
          ctx.fillRect(x, y, 2, 2);
        }
      },
      { width: 256, height: 256, repeatX: 16, repeatY: 4 }
    );

    return this.assets.getMaterial('road-asphalt-mat', () => {
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.9,
        metalness: 0.02,
      });
    });
  }

  _getMarkingMaterial() {
    return this.assets.getMaterial('road-marking-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xf4f1e6,
        roughness: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    });
  }

  _getFootpathMaterial() {
    const tex = this.assets.getCanvasTexture(
      'footpath-tile',
      (ctx, canvas) => {
        ctx.fillStyle = '#b9b4a8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(70, 66, 60, 0.28)';
        ctx.lineWidth = 2;
        const step = 64;
        for (let x = 0; x <= canvas.width; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        for (let y = 0; y <= canvas.height; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }
      },
      { width: 256, height: 256, repeatX: 12, repeatY: 2 }
    );

    return this.assets.getMaterial('footpath-mat', () => {
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
      });
    });
  }

  _getCurbMaterial() {
    return this.assets.getMaterial('curb-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0x918d82,
        roughness: 0.9,
      });
    });
  }

  _buildRoadSurface(road, asphaltMat) {
    const length = road.end - road.start;
    const center = (road.start + road.end) * 0.5;
    const isX = road.axis === 'x';

    const geo = new THREE.BoxGeometry(
      isX ? length : road.width,
      0.04,
      isX ? road.width : length
    );
    const mesh = new THREE.Mesh(geo, asphaltMat);
    mesh.position.set(
      isX ? center : road.position,
      ROAD_Y - 0.02,
      isX ? road.position : center
    );
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _splitSegments(start, end, cuts) {
    let intervals = [[start, end]];
    for (const cut of cuts) {
      const cMin = cut.pos - cut.halfSpan;
      const cMax = cut.pos + cut.halfSpan;
      const next = [];
      for (const [a, b] of intervals) {
        if (cMax <= a || cMin >= b) {
          next.push([a, b]);
        } else {
          if (cMin > a) next.push([a, cMin]);
          if (cMax < b) next.push([cMax, b]);
        }
      }
      intervals = next;
    }
    return intervals.filter(([a, b]) => b - a > 0.5);
  }

  _buildRoadMarkings(road, xRoads, zRoads, markingMat) {
    const isX = road.axis === 'x';
    const crossRoads = isX ? zRoads : xRoads;
    const cuts = crossRoads
      .filter((cr) => road.position >= cr.start && road.position <= cr.end)
      .map((cr) => ({ pos: cr.position, halfSpan: cr.width * 0.5 + 3.2 }));

    const segments = this._splitSegments(road.start, road.end, cuts);
    const dashLen = 2.6;
    const dashGap = 2.4;
    const dashStep = dashLen + dashGap;

    for (const [segStart, segEnd] of segments) {
      const len = segEnd - segStart;
      const mid = (segStart + segEnd) * 0.5;

      const edgeOffset = road.width * 0.5 - 0.35;
      for (const side of [-1, 1]) {
        const edgeGeo = new THREE.PlaneGeometry(isX ? len : 0.12, isX ? 0.12 : len);
        edgeGeo.rotateX(-Math.PI / 2);
        const edge = new THREE.Mesh(edgeGeo, markingMat);
        edge.position.set(
          isX ? mid : road.position + side * edgeOffset,
          MARKING_Y,
          isX ? road.position + side * edgeOffset : mid
        );
        edge.receiveShadow = true;
        this.group.add(edge);
      }

      if (!road.hasCenterLine) continue;

      for (let d = segStart + 1.5; d + dashLen <= segEnd - 1.0; d += dashStep) {
        const p = d + dashLen * 0.5;
        this._dashTransforms.push({
          x: isX ? p : road.position,
          y: MARKING_Y + 0.002,
          z: isX ? road.position : p,
          rotY: isX ? 0 : Math.PI * 0.5,
        });
      }
    }
  }

  _buildFootpaths(road, xRoads, zRoads, footpathMat, curbMat) {
    const fpWidth = road.footpathWidth ?? 2.2;
    const isX = road.axis === 'x';
    const crossRoads = isX ? zRoads : xRoads;
    // Split footpaths cleanly outside perpendicular road + its footpaths
    const cuts = crossRoads
      .filter((cr) => road.position >= cr.start && road.position <= cr.end)
      .map((cr) => ({ pos: cr.position, halfSpan: cr.width * 0.5 + (cr.footpathWidth ?? 2.2) }));

    const segments = this._splitSegments(road.start, road.end, cuts);
    const offset = road.width * 0.5 + fpWidth * 0.5;
    const curbOffset = road.width * 0.5 + 0.1;

    for (const [segStart, segEnd] of segments) {
      const len = segEnd - segStart;
      const mid = (segStart + segEnd) * 0.5;

      for (const side of [-1, 1]) {
        const cx = isX ? mid : road.position + side * offset;
        const cz = isX ? road.position + side * offset : mid;
        const w = isX ? len : fpWidth;
        const d = isX ? fpWidth : len;

        const fpMesh = new THREE.Mesh(
          new THREE.BoxGeometry(w, FOOTPATH_HEIGHT, d),
          footpathMat
        );
        fpMesh.position.set(cx, FOOTPATH_HEIGHT * 0.5, cz);
        fpMesh.receiveShadow = true;
        this.group.add(fpMesh);

        const curbMesh = new THREE.Mesh(
          new THREE.BoxGeometry(isX ? len : 0.18, FOOTPATH_HEIGHT + 0.02, isX ? 0.18 : len),
          curbMat
        );
        curbMesh.position.set(
          isX ? mid : road.position + side * curbOffset,
          (FOOTPATH_HEIGHT + 0.02) * 0.5,
          isX ? road.position + side * curbOffset : mid
        );
        curbMesh.receiveShadow = true;
        this.group.add(curbMesh);

        if (this.physics) {
          this.physics.addSupportBox(
            cx - w * 0.5,
            0,
            cz - d * 0.5,
            cx + w * 0.5,
            FOOTPATH_HEIGHT,
            cz + d * 0.5
          );
        }
      }
    }
  }

  _buildIntersections(xRoads, zRoads, asphaltMat, footpathMat, curbMat) {
    for (const xr of xRoads) {
      for (const zr of zRoads) {
        if (
          zr.position < xr.start ||
          zr.position > xr.end ||
          xr.position < zr.start ||
          xr.position > zr.end
        ) {
          continue;
        }

        const ix = zr.position;
        const iz = xr.position;

        const padGeo = new THREE.PlaneGeometry(zr.width, xr.width);
        padGeo.rotateX(-Math.PI / 2);
        const pad = new THREE.Mesh(padGeo, asphaltMat);
        pad.position.set(ix, ROAD_Y + 0.004, iz);
        pad.receiveShadow = true;
        this.group.add(pad);

        // Corner sidewalk aprons connecting the two perpendicular footpaths
        const fpX = zr.footpathWidth ?? 2.2;
        const fpZ = xr.footpathWidth ?? 2.2;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cx = ix + sx * (zr.width * 0.5 + fpX * 0.5);
            const cz = iz + sz * (xr.width * 0.5 + fpZ * 0.5);

            const corner = new THREE.Mesh(
              new THREE.BoxGeometry(fpX, FOOTPATH_HEIGHT, fpZ),
              footpathMat
            );
            corner.position.set(cx, FOOTPATH_HEIGHT * 0.5, cz);
            corner.receiveShadow = true;
            this.group.add(corner);

            // Corner curb trim (offset curbB so it abuts curbA without corner overlap)
            const curbA = new THREE.Mesh(
              new THREE.BoxGeometry(fpX, FOOTPATH_HEIGHT + 0.02, 0.18),
              curbMat
            );
            curbA.position.set(cx, (FOOTPATH_HEIGHT + 0.02) * 0.5, iz + sz * (xr.width * 0.5 + 0.1));
            this.group.add(curbA);

            const curbBLen = Math.max(0.2, fpZ - 0.18);
            const curbB = new THREE.Mesh(
              new THREE.BoxGeometry(0.18, FOOTPATH_HEIGHT + 0.02, curbBLen),
              curbMat
            );
            curbB.position.set(
              ix + sx * (zr.width * 0.5 + 0.1),
              (FOOTPATH_HEIGHT + 0.02) * 0.5,
              cz + sz * 0.09
            );
            this.group.add(curbB);

            if (this.physics) {
              this.physics.addSupportBox(
                cx - fpX * 0.5,
                0,
                cz - fpZ * 0.5,
                cx + fpX * 0.5,
                FOOTPATH_HEIGHT,
                cz + fpZ * 0.5
              );
            }
          }
        }

        // Zebra crosswalks on all 4 approaches
        this._queueCrosswalk(ix, iz - xr.width * 0.5 - 1.35, zr.width - 1.2, 'x');
        this._queueCrosswalk(ix, iz + xr.width * 0.5 + 1.35, zr.width - 1.2, 'x');
        this._queueCrosswalk(ix - zr.width * 0.5 - 1.35, iz, xr.width - 1.2, 'z');
        this._queueCrosswalk(ix + zr.width * 0.5 + 1.35, iz, xr.width - 1.2, 'z');
      }
    }
  }

  _queueCrosswalk(cx, cz, span, acrossAxis) {
    const count = Math.max(4, Math.floor(span / 1.05));
    const step = span / count;
    const startOffset = -span * 0.5 + step * 0.5;

    for (let i = 0; i < count; i += 1) {
      const offset = startOffset + i * step;
      this._zebraTransforms.push({
        x: acrossAxis === 'x' ? cx + offset : cx,
        y: MARKING_Y + 0.005,
        z: acrossAxis === 'x' ? cz : cz + offset,
        rotY: acrossAxis === 'x' ? 0 : Math.PI * 0.5,
      });
    }
  }

  _flushInstancedMarkings(markingMat) {
    const dummy = new THREE.Object3D();

    if (this._dashTransforms.length > 0) {
      const dashGeo = new THREE.PlaneGeometry(2.6, 0.16);
      dashGeo.rotateX(-Math.PI / 2);
      const dashes = new THREE.InstancedMesh(dashGeo, markingMat, this._dashTransforms.length);
      this._dashTransforms.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.updateMatrix();
        dashes.setMatrixAt(i, dummy.matrix);
      });
      dashes.instanceMatrix.needsUpdate = true;
      this.group.add(dashes);
    }

    if (this._zebraTransforms.length > 0) {
      const zebraGeo = new THREE.PlaneGeometry(0.45, 2.0);
      zebraGeo.rotateX(-Math.PI / 2);
      const zebras = new THREE.InstancedMesh(zebraGeo, markingMat, this._zebraTransforms.length);
      this._zebraTransforms.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.updateMatrix();
        zebras.setMatrixAt(i, dummy.matrix);
      });
      zebras.instanceMatrix.needsUpdate = true;
      this.group.add(zebras);
    }
  }
}
