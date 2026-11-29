import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';
import { AssetManager } from './AssetManager.js';
import { Renderer } from './Renderer.js';
import { GameLoop } from './GameLoop.js';
import { InputManager } from '../input/InputManager.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { World } from '../world/World.js';
import { Player } from '../player/Player.js';
import { CharacterLoader } from '../player/CharacterLoader.js';
import { PlayerController } from '../player/PlayerController.js';
import { PlayerAnimation } from '../player/PlayerAnimation.js';
import { PlayerStateManager } from '../player/PlayerStateManager.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { VehicleCamera } from '../camera/VehicleCamera.js';
import { VehicleManager } from '../vehicles/VehicleManager.js';
import { VehicleInteraction } from '../vehicles/VehicleInteraction.js';
import { VehicleController } from '../vehicles/VehicleController.js';
import { VehicleAudio } from '../vehicles/VehicleAudio.js';
import { HUD } from '../ui/HUD.js';
import { PauseMenu } from '../ui/PauseMenu.js';

/**
 * Top-level game coordinator managing simulation state (loading, menu, playing, paused),
 * subsystems, multi-map switching, character asset loading, and browser lifecycle.
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.uiRoot = document.getElementById('ui-root') ?? document.body;

    this.scene = new THREE.Scene();
    this.assets = new AssetManager();
    this.renderer = new Renderer(canvas);
    this.input = new InputManager(canvas);
    this.physics = new PhysicsWorld();
    this.world = new World(this.scene, this.assets, this.physics);

    const { fov, near, far } = GAME_CONFIG.camera;
    this.camera = new THREE.PerspectiveCamera(
      fov,
      window.innerWidth / Math.max(window.innerHeight, 1),
      near,
      far
    );

    this.player = new Player();
    this.playerState = new PlayerStateManager();
    this.playerController = new PlayerController(this.player, this.input, this.physics);
    this.playerController.onResetRequested = () => this.resetPlayer();
    this.playerAnimation = new PlayerAnimation(this.player);
    this.thirdPersonCamera = new ThirdPersonCamera(this.camera, this.physics);

    this.vehicleManager = new VehicleManager(this.scene, this.assets, this.physics);
    this.vehicleInteraction = new VehicleInteraction();
    this.vehicleController = new VehicleController(this.input);
    this.vehicleCamera = new VehicleCamera(this.camera, this.physics);
    this.vehicleAudio = new VehicleAudio();
    this._seatScratch = new THREE.Vector3();
    this._nearbyVehicle = null;

    this.vehicleController.onRecoverRequested = () => {
      if (this.playerState.currentVehicle) {
        this.vehicleManager.recoverVehicle(this.playerState.currentVehicle);
      }
    };
    this.vehicleController.onCameraCycleRequested = () => {
      this.vehicleCamera.cycleMode();
    };
    this.vehicleController.onHornTriggered = () => {
      if (this.playerState.currentVehicle) {
        this.vehicleAudio.playHorn(this.playerState.currentVehicle);
      }
    };

    this.state = 'loading'; // 'loading' | 'menu' | 'playing' | 'paused'
    this._wasPointerLocked = false;
    this._menuOrbitAngle = 0;

    const params = new URLSearchParams(window.location.search);
    const paramMap = params.get('map');
    this.activeMapId =
      paramMap && GAME_CONFIG.maps[paramMap] ? paramMap : GAME_CONFIG.defaultMap;

    const initialDevStats = Boolean(import.meta.env.DEV);
    this.hud = new HUD(this.uiRoot, { showDevStats: initialDevStats });
    this.pauseMenu = new PauseMenu(this.uiRoot, {
      onStart: () => this.startGame(),
      onResume: () => this.resumeGame(),
      onResetPlayer: () => {
        this.resetPlayer();
        this.resumeGame();
      },
      onQualityChange: (q) => this.setQuality(q),
      onMapChange: (mapId) => this.switchMap(mapId),
      onToggleDevStats: (enabled) => this.hud.setDevStatsVisible(enabled),
      initialQuality: this.renderer.qualityId,
      initialMap: this.activeMapId,
      initialDevStats,
    });

    this.loop = new GameLoop(
      (dt, elapsed) => this._update(dt, elapsed),
      () => this._render()
    );

    this._onResize = this._onResize.bind(this);
    this._onCanvasClick = this._onCanvasClick.bind(this);
  }

  /** Initialize scene, map data, rigged character asset, camera, and show Start Screen. */
  async init() {
    this.pauseMenu.showLoading();
    this.hud.setVisible(false);

    const [, charResult] = await Promise.all([
      this.world.build(this.activeMapId),
      CharacterLoader.loadCharacter(GAME_CONFIG.characterConfigUrl),
      this.vehicleManager.loadAllConfigs(),
    ]);

    if (charResult.status === 'loaded' && charResult.root) {
      this.player.setModel(charResult.root, charResult.clips ?? [], {
        clipBindings: charResult.clipBindings,
        status: 'loaded',
        isFallback: false,
        name: charResult.name,
      });
    } else {
      this.player.useProceduralFallback();
    }

    this.playerAnimation.initMixerFromPlayer();
    this.scene.add(this.player.group);
    await this._syncAfterWorldBuild();

    this.input.onPauseRequested = () => {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    };

    this.input.onPointerLockChange = (locked) => {
      this.hud.setPointerLocked(locked);
      if (!locked && this._wasPointerLocked && this.state === 'playing') {
        this.pauseGame();
      }
      this._wasPointerLocked = locked;
    };

    window.addEventListener('resize', this._onResize);
    this.canvas.addEventListener('click', this._onCanvasClick);

    this.state = 'menu';
    this.pauseMenu.showStartScreen(this.world.mapName);
    this.loop.start();
  }

  async _syncAfterWorldBuild() {
    this.playerState.reset(this.player);
    this.player.group.visible = true;
    this.vehicleAudio.silence();
    this._nearbyVehicle = null;

    this.player.setSpawn(this.world.spawnPoint);
    this.player.reset();
    this.playerAnimation.reset();
    await this.vehicleManager.spawnForMap(this.world.mapData, this.world.spawnPoint);

    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.world.updateShadowFocus(this.player.position, this.camera.position);

    const buildingsCount = this.world.mapData?.buildings?.length ?? 0;
    const roadsCount = this.world.mapData?.roads?.length ?? 0;
    this.hud.setMapInfo({
      mapName: this.world.mapName,
      attribution: this.world.attribution,
      mapData: this.world.mapData,
      buildingsCount,
      roadsCount,
      loadMs: this.world.loadDurationMs,
    });
    this.pauseMenu.setMapMeta(this.world.mapName, this.world.attribution);
  }

  /**
   * Switch between real-world Rajshahi maps and the fictional Padma Para test map,
   * cleanly disposing previous world geometry and resetting spawn.
   * @param {string} mapId
   */
  async switchMap(mapId) {
    if (!GAME_CONFIG.maps[mapId] || mapId === this.activeMapId) return;
    const prevState = this.state;
    this.activeMapId = mapId;
    this.state = 'loading';
    this.loop.setPaused(true);
    this.pauseMenu.showLoading(`Loading ${GAME_CONFIG.maps[mapId].label}...`);

    await this.world.build(mapId);
    await this._syncAfterWorldBuild();

    if (prevState === 'menu') {
      this.state = 'menu';
      this.loop.setPaused(false);
      this.pauseMenu.showStartScreen(this.world.mapName);
    } else {
      this.state = 'paused';
      this.pauseMenu.showPauseScreen();
    }
  }

  /** Transition from Start Screen into active gameplay. */
  startGame() {
    this.state = 'playing';
    this.pauseMenu.hide();
    this.hud.setVisible(true);
    this.hud.setPointerLocked(this.input.isPointerLocked);
    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.world.updateShadowFocus(this.player.position, this.camera.position);
    this.loop.setPaused(false);
    this.input.requestPointerLock();
  }

  /** Pause gameplay and show Pause Menu. */
  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.vehicleAudio.silence();
    this.hud.vehicleHud.hideAll();
    this.input.clear();
    this.input.exitPointerLock();
    this.loop.setPaused(true);
    this.hud.setVisible(false);
    this.pauseMenu.showPauseScreen();
  }

  /** Resume gameplay from Pause Menu. */
  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.pauseMenu.hide();
    this.hud.setVisible(true);
    this.hud.setPointerLocked(this.input.isPointerLocked);
    this.loop.setPaused(false);
    this.input.requestPointerLock();
  }

  /** @param {string} qualityId */
  setQuality(qualityId) {
    this.renderer.applyQuality(qualityId);
    this.world.applyQuality(qualityId);
  }

  /** Reset player, animation state, vehicle occupancy, and camera back to active map spawn point. */
  resetPlayer() {
    this.playerState.reset(this.player);
    this.player.group.visible = true;
    this.vehicleAudio.silence();
    this.player.reset();
    this.playerAnimation.reset();
    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.world.updateShadowFocus(this.player.position, this.camera.position);
  }

  _onCanvasClick() {
    if (this.state === 'playing') {
      this.input.requestPointerLock();
    }
  }

  _update(dt, _elapsed) {
    if (this.state === 'menu') {
      this._menuOrbitAngle += dt * 0.14;
      const radius = 34;
      this.camera.position.set(
        this.player.position.x + Math.cos(this._menuOrbitAngle) * radius,
        14.0,
        this.player.position.z + Math.sin(this._menuOrbitAngle) * radius
      );
      this.camera.lookAt(this.player.position.x, 2.5, this.player.position.z);
      return;
    }

    if (this.state !== 'playing') return;

    this._handleVehicleToggle();

    let focusPos = this.player.position;

    if (this.playerState.isOnFoot) {
      this.player.group.visible = true;
      this.playerController.update(dt, this.thirdPersonCamera.yaw);
      this.vehicleManager.resolvePlayerCollisions(this.player);
      this.player.syncTransform();

      this.playerAnimation.setDrivingMode(false);
      this.playerAnimation.update(dt);
      this.vehicleManager.update(dt, null, null);
      this.thirdPersonCamera.update(dt, this.player.position, this.input);
      this.vehicleAudio.update(null, false);

      this._nearbyVehicle =
        this.vehicleInteraction.findNearestInteractable(
          this.player,
          this.vehicleManager.vehicles
        )?.vehicle ?? null;
    } else {
      this._nearbyVehicle = null;
      const activeVehicle = this.playerState.currentVehicle;
      const driverInput = this.playerState.isDriving
        ? this.vehicleController.sampleInput()
        : null;

      this.vehicleManager.update(dt, activeVehicle, driverInput);
      this.playerState.update(dt, this.player, this._seatScratch);

      if (this.playerState.isOnFoot) {
        this.player.group.visible = true;
        this.input.clearPendingPresses();
        this.playerAnimation.setDrivingMode(false);
        this.playerAnimation.update(dt);
        this.thirdPersonCamera.yaw = this.player.yaw + Math.PI;
        this.vehicleAudio.update(null, false);
        this.thirdPersonCamera.update(dt, this.player.position, this.input);
      } else if (activeVehicle) {
        this.playerAnimation.setDrivingMode(true);
        this.playerAnimation.update(dt);
        this.vehicleCamera.update(dt, activeVehicle, this.input);
        this.player.group.visible = this.vehicleCamera.modeName !== 'Driver';
        this.vehicleAudio.update(activeVehicle, true);
        focusPos = activeVehicle.position;
      }
    }

    this.world.updateShadowFocus(focusPos, this.camera.position);

    this.hud.update({
      dt,
      fps: this.loop.fps,
      frameTimeMs: this.loop.frameTimeMs,
      player: this.player,
      animation: this.playerAnimation,
      stats: this.renderer.getStats(),
      isDriving: this.playerState.isDriving || this.playerState.isTransitioning,
      activeVehicle: this.playerState.currentVehicle,
      nearbyVehicle: this._nearbyVehicle,
      vehicleCameraMode: this.vehicleCamera.modeName,
      vehicles: this.vehicleManager.vehicles,
    });
  }

  _handleVehicleToggle() {
    if (!this.input.consumeKeyPress('KeyF')) return;

    if (this.playerState.isOnFoot && this._nearbyVehicle) {
      this.input.clearPendingPresses();
      this.playerState.beginEnter(this._nearbyVehicle, this.player);
      this.playerAnimation.setDrivingMode(true);
      this.vehicleCamera.reset(this._nearbyVehicle);
      return;
    }

    if (this.playerState.isDriving && this.playerState.currentVehicle) {
      const exitCheck = this.vehicleInteraction.findSafeExitPose(
        this.playerState.currentVehicle,
        this.physics,
        this.vehicleManager.vehicles,
        this.player.radius,
        this.player.height
      );
      if (exitCheck.ok && exitCheck.pose) {
        this.input.clearPendingPresses();
        this.playerState.beginExit(exitCheck.pose, this.player);
      } else if (exitCheck.reason) {
        this.hud.vehicleHud.showToast(exitCheck.reason);
      }
    }
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.resize();
  }

  dispose() {
    this.loop.stop();
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('click', this._onCanvasClick);
    this.input.dispose();
    this.hud.dispose();
    this.pauseMenu.dispose();
    this.vehicleManager.dispose();
    this.vehicleAudio.dispose();
    this.playerAnimation.dispose();
    this.player.dispose();
    this.world.clearWorld();
    this.assets.disposeSceneResources(this.scene);
    this.assets.dispose();
    this.renderer.dispose();
  }
}
