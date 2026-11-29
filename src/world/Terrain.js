import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Builds the base neighborhood terrain and perimeter boundary walls
 * scaled dynamically to match any map dimension (e.g. 200m or 500m).
 */
export class Terrain {
  /**
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {{ width?: number, depth?: number }} [bounds]
   */
  constructor(assets, bounds = {}) {
    this.assets = assets;
    this.width = bounds.width ?? GAME_CONFIG.world.size;
    this.depth = bounds.depth ?? GAME_CONFIG.world.size;
    this.urbanMode = Boolean(bounds.urbanMode);
    this.group = new THREE.Group();
    this.group.name = 'Terrain';
  }

  /** Build ground plane, textured urban paved base (or grass), and perimeter curb. */
  build() {
    const repeatX = Math.max(12, Math.round(this.width / 7));
    const repeatY = Math.max(12, Math.round(this.depth / 7));

    const texKey = this.urbanMode
      ? `terrain-urban-${repeatX}x${repeatY}`
      : `terrain-grass-${repeatX}x${repeatY}`;

    const groundTex = this.assets.getCanvasTexture(
      texKey,
      (ctx, canvas) => {
        if (this.urbanMode) {
          // Weathered Rajshahi concrete/earth/brick-aggregate urban ground base
          ctx.fillStyle = '#7e776c';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          for (let i = 0; i < 2400; i += 1) {
            const x = (i * 83 + 11) % canvas.width;
            const y = (i * 139 + 29) % canvas.height;
            ctx.fillStyle =
              i % 3 === 0
                ? 'rgba(145, 136, 122, 0.25)'
                : i % 3 === 1
                  ? 'rgba(98, 92, 82, 0.24)'
                  : 'rgba(132, 102, 84, 0.16)';
            ctx.fillRect(x, y, 4, 3);
          }

          // Subtle concrete paver expansion joints
          ctx.strokeStyle = 'rgba(56, 52, 46, 0.14)';
          ctx.lineWidth = 1;
          for (let g = 0; g <= canvas.width; g += 64) {
            ctx.beginPath();
            ctx.moveTo(g, 0);
            ctx.lineTo(g, canvas.height);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, g);
            ctx.lineTo(canvas.width, g);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#5c7a49';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          for (let i = 0; i < 2200; i += 1) {
            const x = (i * 79 + 17) % canvas.width;
            const y = (i * 151 + 43) % canvas.height;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(108, 142, 76, 0.22)' : 'rgba(68, 96, 52, 0.22)';
            ctx.fillRect(x, y, 3, 2);
          }
        }
      },
      { width: 256, height: 256, repeatX, repeatY }
    );

    const groundMat = this.assets.getMaterial(
      `terrain-ground-mat-${this.urbanMode ? 'urban' : 'grass'}-${repeatX}x${repeatY}`,
      () => {
        return new THREE.MeshStandardMaterial({
          map: groundTex,
          roughness: 0.94,
          metalness: 0.02,
        });
      }
    );

    const groundGeo = new THREE.PlaneGeometry(this.width, this.depth);
    groundGeo.rotateX(-Math.PI / 2);

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    ground.name = 'GroundPlane';
    this.group.add(ground);

    const maxDim = Math.max(this.width, this.depth);
    const apronMat = this.assets.getMaterial(
      `terrain-apron-mat-${this.urbanMode ? 'urban' : 'grass'}`,
      () => {
        return new THREE.MeshStandardMaterial({
          color: this.urbanMode ? 0x867f73 : 0x6b8255,
          roughness: 1.0,
          metalness: 0.0,
        });
      }
    );
    const apronGeo = new THREE.RingGeometry(maxDim * 0.707, maxDim * 1.6, 4);
    apronGeo.rotateX(-Math.PI / 2);
    apronGeo.rotateY(Math.PI / 4);
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.y = -0.05;
    apron.receiveShadow = false;
    this.group.add(apron);

    this._buildBoundaryMarkers();
    return this.group;
  }

  /**
   * Create low perimeter boundary walls at +-halfWidth / +-halfDepth.
   */
  _buildBoundaryMarkers() {
    const halfW = this.width * 0.5;
    const halfD = this.depth * 0.5;
    const wallHeight = 0.85;
    const wallThickness = 0.45;

    const wallMat = this.assets.getMaterial('boundary-wall-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0xb7ab98,
        roughness: 0.88,
      });
    });

    const capMat = this.assets.getMaterial('boundary-cap-mat', () => {
      return new THREE.MeshStandardMaterial({
        color: 0x8f4e3d,
        roughness: 0.82,
      });
    });

    const sides = [
      { x: 0, z: -halfD, w: this.width, d: wallThickness },
      { x: 0, z: halfD, w: this.width, d: wallThickness },
      { x: -halfW, z: 0, w: wallThickness, d: this.depth },
      { x: halfW, z: 0, w: wallThickness, d: this.depth },
    ];

    for (const side of sides) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(side.w, wallHeight, side.d),
        wallMat
      );
      wall.position.set(side.x, wallHeight * 0.5, side.z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(side.w + 0.08, 0.1, side.d + 0.08),
        capMat
      );
      cap.position.set(side.x, wallHeight + 0.05, side.z);
      this.group.add(cap);
    }
  }
}
