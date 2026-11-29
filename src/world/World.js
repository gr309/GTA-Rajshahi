import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';
import { MapLoader } from './MapLoader.js';
import { Terrain } from './Terrain.js';
import { RoadSystem } from './Road.js';
import { BuildingSystem } from './Building.js';
import { VegetationSystem } from './Vegetation.js';
import { EnvironmentSystem } from './Environment.js';
import { GeoMapLoader } from './geo/GeoMapLoader.js';
import { GeoRoadGenerator } from './geo/GeoRoadGenerator.js';
import { GeoBuildingGenerator } from './geo/GeoBuildingGenerator.js';
import { GeoEnvironmentGenerator } from './geo/GeoEnvironmentGenerator.js';
import { BuildingHeightEstimator } from './geo/BuildingHeightEstimator.js';
import { LandmarkLoader } from './geo/LandmarkLoader.js';

/**
 * Coordinates sky, natural daylight, fog, and supports building either
 * the fictional Padma Para map or real OpenStreetMap-derived Rajshahi maps.
 */
export class World {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../core/AssetManager.js').AssetManager} assets
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld | null} [physics]
   */
  constructor(scene, assets, physics = null) {
    this.scene = scene;
    this.assets = assets;
    this.physics = physics;

    this.root = new THREE.Group();
    this.root.name = 'WorldRoot';

    /** @type {THREE.DirectionalLight | null} */
    this.sunLight = null;
    /** @type {THREE.HemisphereLight | null} */
    this.hemiLight = null;
    /** @type {THREE.Mesh | null} */
    this.skyDome = null;
    /** @type {object | null} */
    this.mapData = null;

    this.activeMapId = GAME_CONFIG.defaultMap;
    this.mapName = 'Padma Para';
    this.attribution = null;
    this.loadDurationMs = 0;
    this.spawnPoint = { ...GAME_CONFIG.player.spawn };

    this._lightingInitialized = false;
    this._sunOffset = new THREE.Vector3(54, 78, 38);
  }

  /**
   * Load map configuration and construct world geometry and physics colliders.
   * @param {string} [mapId]
   */
  async build(mapId = GAME_CONFIG.defaultMap) {
    const startMs = performance.now();
    this.clearWorld();

    if (!this._lightingInitialized) {
      this._setupSkyAndFog();
      this._setupLighting();
      this._lightingInitialized = true;
    }

    const mapEntry =
      GAME_CONFIG.maps[mapId] ?? GAME_CONFIG.maps[GAME_CONFIG.defaultMap];
    this.activeMapId = mapEntry.id;

    if (mapEntry.kind === 'geo') {
      this.mapData = await GeoMapLoader.load(mapEntry.url);
    } else {
      this.mapData = await MapLoader.load(mapEntry.url);
    }

    const bounds = this.mapData.bounds ?? { width: 200, depth: 200 };
    if (this.physics) {
      this.physics.setPlayableBounds(bounds.width, bounds.depth);
    }

    const terrain = new Terrain(this.assets, {
      ...bounds,
      urbanMode: mapEntry.kind === 'geo',
    });
    this.root.add(terrain.build());

    if (mapEntry.kind === 'geo') {
      const overridesUrl = mapEntry.url.replace(/world\.json$/, 'visual-overrides.json');
      const overrides = await LandmarkLoader.loadOverrides(overridesUrl);
      const customLandmarks = await LandmarkLoader.loadCustomLandmarkModels(overrides.landmarks);

      this.mapData.buildings = BuildingHeightEstimator.enrichBuildings(
        this.mapData.buildings ?? [],
        this.mapData.roads ?? [],
        overrides
      );

      const roadGen = new GeoRoadGenerator(this.assets, this.physics);
      this.root.add(roadGen.build(this.mapData));

      const bldGen = new GeoBuildingGenerator(this.assets, this.physics);
      this.root.add(bldGen.build(this.mapData.buildings, customLandmarks, this.mapData.roads ?? []));

      const envGen = new GeoEnvironmentGenerator(this.assets, this.physics);
      this.root.add(envGen.build(this.mapData));

      this.spawnPoint = this.mapData.spawn ?? { x: 0, y: 0.05, z: 0, yaw: -Math.PI * 0.25 };
      this.attribution = this.mapData.attribution ?? mapEntry.attribution;
      this.mapName = this.mapData.name ?? 'Shaheb Bazar';
    } else {
      const roadSystem = new RoadSystem(this.assets, this.physics);
      this.root.add(roadSystem.build(this.mapData.roads));

      const buildingSystem = new BuildingSystem(this.assets, this.physics);
      this.root.add(buildingSystem.build(this.mapData.buildings));

      const vegetationSystem = new VegetationSystem(this.assets, this.physics);
      this.root.add(vegetationSystem.build(this.mapData.trees ?? []));

      const envSystem = new EnvironmentSystem(this.assets, this.physics);
      this.root.add(envSystem.build(this.mapData));

      this.spawnPoint = { ...GAME_CONFIG.player.spawn };
      this.attribution = null;
      this.mapName = this.mapData.name ?? 'Padma Para';
    }

    this.scene.add(this.root);
    this.loadDurationMs = performance.now() - startMs;
    return this.mapData;
  }

  /** Dispose world meshes and clear physics colliders when switching maps. */
  clearWorld() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
      }
    });
    this.root.clear();
    if (this.physics) {
      this.physics.clear();
    }
  }

  _setupSkyAndFog() {
    const { skyColor, fogColor, fogNear, fogFar } = GAME_CONFIG.world;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);

    const skyTex = this.assets.getCanvasTexture(
      'sky-gradient',
      (ctx, canvas) => {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0.0, '#3689cc');
        grad.addColorStop(0.42, '#7ec8f2');
        grad.addColorStop(0.54, '#d8eef9');
        grad.addColorStop(1.0, '#e8f2f5');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      },
      { width: 32, height: 256 }
    );

    const skyMat = this.assets.getMaterial('sky-dome-mat', () => {
      return new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
    });

    // Radius 520m stays cleanly inside camera.far (920m) when centered on camera
    const skyGeo = new THREE.SphereGeometry(520, 24, 16);
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.name = 'SkyDome';
    this.scene.add(this.skyDome);

    // Lightweight procedural Equirectangular Sky IBL for crisp PBR reflections on vehicles, glass & water
    const iblTex = this.assets.getCanvasTexture(
      'sky-ibl-equirect',
      (ctx, canvas) => {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0.0, '#4a9ad8');
        grad.addColorStop(0.45, '#a8dbf7');
        grad.addColorStop(0.5, '#e8f1f5');
        grad.addColorStop(0.55, '#a39988');
        grad.addColorStop(1.0, '#62594c');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      },
      { width: 64, height: 32, repeatX: 1, repeatY: 1 }
    );
    iblTex.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.environment = iblTex;
    this.scene.environmentIntensity = 0.45;
  }

  _setupLighting() {
    const {
      sunColor,
      sunIntensity,
      hemiSkyColor,
      hemiGroundColor,
      hemiIntensity,
    } = GAME_CONFIG.world;

    this.hemiLight = new THREE.HemisphereLight(
      hemiSkyColor,
      hemiGroundColor,
      hemiIntensity
    );
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(sunColor, sunIntensity);
    this.sunLight.position.copy(this._sunOffset);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 210;

    this.applyQuality(GAME_CONFIG.defaultQuality);

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  /**
   * Update directional shadow frustum & fog distance for active quality preset.
   * @param {string} qualityId
   */
  applyQuality(qualityId) {
    const preset =
      GAME_CONFIG.qualityPresets[qualityId] ??
      GAME_CONFIG.qualityPresets[GAME_CONFIG.defaultQuality];

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.far = preset.fogFar;
    }

    if (this.sunLight) {
      const d = preset.shadowDistance;
      this.sunLight.castShadow = preset.shadowsEnabled;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.updateProjectionMatrix();

      if (
        this.sunLight.shadow.mapSize.width !== preset.shadowMapSize ||
        this.sunLight.shadow.mapSize.height !== preset.shadowMapSize
      ) {
        this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
    }
  }

  /**
   * Center directional shadow box around the player and keep sky dome centered on camera.
   * @param {THREE.Vector3} focusPos
   * @param {THREE.Vector3 | null} [cameraPos]
   */
  updateShadowFocus(focusPos, cameraPos = null) {
    if (this.skyDome && cameraPos) {
      this.skyDome.position.copy(cameraPos);
    }
    if (!this.sunLight) return;
    const sx = Math.round(focusPos.x);
    const sz = Math.round(focusPos.z);
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.position.set(
      sx + this._sunOffset.x,
      this._sunOffset.y,
      sz + this._sunOffset.z
    );
  }
}
