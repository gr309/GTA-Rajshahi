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
import { PopulationManager } from '../simulation/PopulationManager.js';
import { GameplayEvents } from '../gameplay/GameplayEvents.js';
import { GameState } from '../gameplay/GameState.js';
import { ProgressionManager } from '../gameplay/ProgressionManager.js';
import { EconomyManager } from '../economy/EconomyManager.js';
import { InventoryManager } from '../inventory/InventoryManager.js';
import { InteractionManager } from '../interactions/InteractionManager.js';
import { WaypointManager } from '../navigation/WaypointManager.js';
import { ShopManager } from '../shops/ShopManager.js';
import { JobManager } from '../jobs/JobManager.js';
import { NotificationManager } from '../ui/NotificationManager.js';
import { JobPanel } from '../ui/JobPanel.js';
import { ShopPanel } from '../ui/ShopPanel.js';
import { InventoryPanel } from '../ui/InventoryPanel.js';
import { DialogueRegistry } from '../dialogue/DialogueRegistry.js';
import { DialogueManager } from '../dialogue/DialogueManager.js';
import { StoryCharacterManager } from '../npc/StoryCharacterManager.js';
import { MissionRegistry } from '../missions/MissionRegistry.js';
import { MissionManager } from '../missions/MissionManager.js';
import { CampaignManager } from '../campaign/CampaignManager.js';
import { DialoguePanel } from '../ui/DialoguePanel.js';
import { MissionJournal } from '../ui/MissionJournal.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { WantedManager } from '../law/WantedManager.js';
import { CrimeManager } from '../law/CrimeManager.js';
import { WitnessManager } from '../law/WitnessManager.js';
import { ArrestManager } from '../police/ArrestManager.js';
import { PoliceManager } from '../police/PoliceManager.js';
import { ArrestPanel } from '../ui/ArrestPanel.js';
import { COMBAT_CONFIG } from '../config/combat.config.js';
import { HealthComponent } from '../health/HealthComponent.js';
import { StaminaManager } from '../health/StaminaManager.js';
import { DamageManager } from '../health/DamageManager.js';
import { EquipmentManager } from '../combat/EquipmentManager.js';
import { CombatManager } from '../combat/CombatManager.js';
import { HostileNPCController } from '../npc/HostileNPCController.js';
import { VehicleRepairManager } from '../vehicles/VehicleRepairManager.js';
import { MedicalServiceManager } from '../services/MedicalServiceManager.js';
import { PlayerLifecycle } from '../gameplay/PlayerLifecycle.js';
import { RespawnManager } from '../gameplay/RespawnManager.js';
import { DefeatPanel } from '../ui/DefeatPanel.js';
import { APP_STATES } from '../app/ApplicationState.js';
import { Application } from '../app/Application.js';
import { SessionManager } from '../app/SessionManager.js';
import { SettingsManager } from '../settings/SettingsManager.js';
import { applyGraphicsSettings } from '../settings/GraphicsSettings.js';
import { SaveManager } from '../persistence/SaveManager.js';
import { AutosaveManager } from '../persistence/AutosaveManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { AmbientAudio } from '../audio/AmbientAudio.js';
import { MusicController } from '../audio/MusicController.js';
import { TutorialManager } from '../tutorial/TutorialManager.js';
import { MainMenu } from '../ui/MainMenu.js';
import { LoadingScreen } from '../ui/LoadingScreen.js';
import { SaveLoadPanel } from '../ui/SaveLoadPanel.js';
import { SettingsPanel } from '../ui/SettingsPanel.js';
import { ControlsPanel } from '../ui/ControlsPanel.js';
import { WorldMapPanel } from '../ui/WorldMapPanel.js';
import { SimulationLODManager } from '../world/SimulationLODManager.js';
import { PointOfInterestRegistry } from '../geography/PointOfInterestRegistry.js';
import { TimeOfDayManager } from '../world/TimeOfDayManager.js';
import { WeatherManager } from '../world/WeatherManager.js';
import { GarageManager } from '../vehicles/GarageManager.js';
import { GaragePanel } from '../ui/GaragePanel.js';
import { LandmarkDiscoveryManager } from '../gameplay/LandmarkDiscoveryManager.js';
import { AchievementManager } from '../gameplay/AchievementManager.js';
import { ProgressPanel } from '../ui/ProgressPanel.js';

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
    this.events = new GameplayEvents();
    this.settingsManager = new SettingsManager(this.events);
    const gfxSettings = this.settingsManager.settings.graphics;
    this.renderer = new Renderer(canvas, gfxSettings.preset === 'custom' ? 'high' : gfxSettings.preset);
    this.input = new InputManager(canvas, this.settingsManager.settings.controls);
    this.input.mouseSensitivity = this.settingsManager.settings.gameplay.cameraSensitivity;
    this.input.invertY = this.settingsManager.settings.gameplay.invertY;
    this.physics = new PhysicsWorld();
    this.world = new World(this.scene, this.assets, this.physics);
    this.simulationLOD = new SimulationLODManager(gfxSettings.preset === 'custom' ? 'medium' : gfxSettings.preset);
    this.poiRegistry = new PointOfInterestRegistry();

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
    this.audioManager = new AudioManager(this.events, this.settingsManager);
    this.ambientAudio = new AmbientAudio(this.audioManager);
    this.musicController = new MusicController(this.audioManager);
    this.vehicleAudio = new VehicleAudio(this.audioManager);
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

    this.population = new PopulationManager(this.scene, this.physics);

    // V0.8 Gameplay, Economy, Jobs, Shops, Interactions & Waypoints
    this.gameState = new GameState();
    this.progression = new ProgressionManager(this.gameState, this.events);
    this.economy = new EconomyManager(this.gameState, this.events);
    this.inventory = new InventoryManager(this.gameState, this.events);
    this.interactions = new InteractionManager(this.scene);
    this.waypointManager = new WaypointManager(null, this.gameState, this.events, this.scene);
    this.shopManager = new ShopManager(this.economy, this.inventory, this.interactions, this.events);
    this.timeOfDay = new TimeOfDayManager(this.gameState, this.events);
    this.weather = new WeatherManager(this.gameState, this.events, this.scene);
    this.shopManager.getCurrentHour = () => this.timeOfDay.hour;
    this.garageManager = new GarageManager({
      gameState: this.gameState,
      economy: this.economy,
      vehicleManager: this.vehicleManager,
      interactions: this.interactions,
      events: this.events,
    });
    this.landmarkDiscovery = new LandmarkDiscoveryManager({
      gameState: this.gameState,
      economy: this.economy,
      progression: this.progression,
      events: this.events,
    });
    this.achievementManager = new AchievementManager({
      gameState: this.gameState,
      progression: this.progression,
      events: this.events,
    });
    this.jobManager = new JobManager({
      scene: this.scene,
      gameState: this.gameState,
      economy: this.economy,
      inventory: this.inventory,
      interactions: this.interactions,
      waypointManager: this.waypointManager,
      events: this.events,
    });
    this.notifications = new NotificationManager(this.uiRoot, this.events);

    const onPanelClose = () => {
      this.input.clearPendingPresses();
      if (this.state === 'playing') {
        this.input.requestPointerLock();
      }
    };
    this.jobPanel = new JobPanel(this.uiRoot, {
      jobManager: this.jobManager,
      gameState: this.gameState,
      waypointManager: this.waypointManager,
      getContext: () => this._getGameplayContext(),
      onClose: onPanelClose,
    });
    this.shopPanel = new ShopPanel(this.uiRoot, {
      shopManager: this.shopManager,
      economy: this.economy,
      getActiveVehicle: () => this.playerState.currentVehicle,
      vehicleManager: this.vehicleManager,
      onNotify: (msg, kind) => this.notifications.show(msg, kind),
      onClose: onPanelClose,
    });
    this.inventoryPanel = new InventoryPanel(this.uiRoot, {
      inventory: this.inventory,
      gameState: this.gameState,
      onNotify: (msg, kind) => this.notifications.show(msg, kind),
      onClose: onPanelClose,
    });

    // V0.11 Health, Stamina, Damage, Combat, Vehicle Condition & Respawn
    this.playerHealth = new HealthComponent({
      entityId: 'player',
      maxHealth: COMBAT_CONFIG.health.playerMax,
      events: this.events,
      isPlayer: true,
    });
    this.stamina = new StaminaManager(this.gameState, this.events);
    this.damageManager = new DamageManager(this.gameState, this.events);
    this.equipmentManager = new EquipmentManager(this.gameState, this.events);
    this.repairManager = new VehicleRepairManager(this.economy, this.gameState, this.events);
    this.medicalService = new MedicalServiceManager({
      economy: this.economy,
      inventory: this.inventory,
      interactions: this.interactions,
      gameState: this.gameState,
      events: this.events,
      playerHealth: this.playerHealth,
      stamina: this.stamina,
    });
    this.playerLifecycle = new PlayerLifecycle(this.playerHealth, this.gameState, this.events);
    this.shopPanel.deps.repairManager = this.repairManager;
    this.shopPanel.deps.garageManager = this.garageManager;
    this.inventoryPanel.deps.medicalService = this.medicalService;
    this.playerController.stamina = this.stamina;
    this.playerController.onLandingImpact = (spd) => {
      this.damageManager.applyFallDamage(this.playerHealth, spd);
    };
    this.vehicleManager.vehiclePhysics.onCollisionImpact = (veh, spd) => {
      if (spd < COMBAT_CONFIG.damage.vehicleImpactMinSpeedMs) return;
      const dmg = Math.round((spd - COMBAT_CONFIG.damage.vehicleImpactMinSpeedMs) * COMBAT_CONFIG.damage.vehicleImpactScale);
      const applied = veh.condition?.applyDamage(dmg) ?? 0;
      if (applied > 0) {
        this.events.emit(GAMEPLAY_EVENTS.VEHICLE_DAMAGED, { vehicleId: veh.id, damage: applied, condition: veh.condition.currentCondition });
        if (veh.condition.isDisabled) {
          this.events.emit(GAMEPLAY_EVENTS.VEHICLE_DISABLED, { vehicleId: veh.id });
        }
        if (veh.driver === this.player) {
          this.crimeManager.reportOffence('VEHICLE_COLLISION', veh.position, { speedMs: spd });
        }
      }
    };

    this.shopManager.onOpenShopRequested = (shop) => {
      this._openGameplayPanel(this.shopPanel, shop);
    };
    this.jobManager.onOpenJobBoardRequested = () => {
      this._openGameplayPanel(this.jobPanel);
    };

    // V0.9 Story Missions, Dialogues, Story Characters & Campaign
    this.dialogueRegistry = new DialogueRegistry();
    this.dialogueManager = new DialogueManager(this.dialogueRegistry, this.events);
    this.storyCharacters = new StoryCharacterManager(this.scene, this.interactions, this.events);
    this.missionRegistry = new MissionRegistry();
    this.campaignManager = new CampaignManager(this.gameState, this.events, this.progression);
    this.missionManager = new MissionManager({
      registry: this.missionRegistry,
      gameState: this.gameState,
      events: this.events,
      economy: this.economy,
      progression: this.progression,
      inventory: this.inventory,
      interactions: this.interactions,
      waypointManager: this.waypointManager,
      storyCharacters: this.storyCharacters,
      dialogueManager: this.dialogueManager,
    });

    this.storyCharacters.onInteractCharacter = (charId) => {
      this.missionManager.handleNpcInteraction(charId, this._getGameplayContext());
    };

    this.dialoguePanel = new DialoguePanel(this.uiRoot, {
      dialogueManager: this.dialogueManager,
      onOpen: () => {
        this.input.clear();
        this.input.exitPointerLock();
      },
      onClose: onPanelClose,
    });
    this.missionJournal = new MissionJournal(this.uiRoot, {
      missionManager: this.missionManager,
      campaignManager: this.campaignManager,
      getContext: () => this._getGameplayContext(),
      onClose: onPanelClose,
    });

    // V0.10 Fictional Law Enforcement, Wanted Levels & Arrest
    this.wantedManager = new WantedManager(this.gameState, this.events);
    this.crimeManager = new CrimeManager(this.gameState, this.events, this.wantedManager);
    this.witnessManager = new WitnessManager(this.crimeManager, this.events, this.physics);
    this.arrestManager = new ArrestManager({
      gameState: this.gameState,
      events: this.events,
      economy: this.economy,
      wanted: this.wantedManager,
    });
    this.policeManager = new PoliceManager({
      scene: this.scene,
      physics: this.physics,
      wanted: this.wantedManager,
      crime: this.crimeManager,
      witness: this.witnessManager,
      arrest: this.arrestManager,
      interactions: this.interactions,
      events: this.events,
    });
    this.arrestPanel = new ArrestPanel(this.uiRoot, {
      onContinue: () => {
        this._releasePlayerFromArrest();
      },
    });
    this.arrestManager.onPlayerArrested = (summary) => {
      this._closeActiveGameplayPanel();
      this.input.clear();
      this.input.exitPointerLock();
      const stationName = this.policeManager.station?.name ?? 'Fictional Civic Post';
      this.arrestPanel.open(summary, stationName);
    };

    this.combatManager = new CombatManager({
      scene: this.scene,
      physics: this.physics,
      events: this.events,
      damageManager: this.damageManager,
      staminaManager: this.stamina,
      equipmentManager: this.equipmentManager,
      crimeManager: this.crimeManager,
    });
    this.hostiles = new HostileNPCController({
      scene: this.scene,
      events: this.events,
      damageManager: this.damageManager,
    });
    this.respawnManager = new RespawnManager({
      gameState: this.gameState,
      events: this.events,
      economy: this.economy,
      playerHealth: this.playerHealth,
      stamina: this.stamina,
      lifecycle: this.playerLifecycle,
      wantedManager: this.wantedManager,
      waypointManager: this.waypointManager,
    });
    this.defeatPanel = new DefeatPanel(this.uiRoot, {
      onRespawn: () => this._respawnPlayerAtClinic(),
    });
    this.playerLifecycle.onDefeated = (info) => {
      this._closeActiveGameplayPanel();
      this.input.clear();
      this.input.exitPointerLock();
      this.defeatPanel.open(info, this.medicalService.clinic?.name);
    };

    this.state = 'loading'; // legacy alias synced with this.application.state
    this._wasPointerLocked = false;
    this._menuOrbitAngle = 0;

    const params = new URLSearchParams(window.location.search);
    const paramMap = params.get('map');
    this.activeMapId =
      paramMap && GAME_CONFIG.maps[paramMap] ? paramMap : GAME_CONFIG.defaultMap;

    const initialDevStats = this.settingsManager.settings.graphics.showDevStats || Boolean(import.meta.env.DEV);
    this.hud = new HUD(this.uiRoot, { showDevStats: initialDevStats });

    this._saveIndicatorEl = document.createElement('div');
    this._saveIndicatorEl.className = 'autosave-indicator';
    this._saveIndicatorEl.style.display = 'none';
    this.uiRoot.appendChild(this._saveIndicatorEl);

    this.saveManager = new SaveManager({ events: this.events });
    this.autosaveManager = new AutosaveManager({
      saveManager: this.saveManager,
      settingsManager: this.settingsManager,
      events: this.events,
      getGame: () => this,
      onIndicator: (st, msg) => {
        this._saveIndicatorEl.textContent = msg || 'Saving...';
        this._saveIndicatorEl.style.display = 'block';
        this._saveIndicatorEl.dataset.state = st;
        if (st !== 'saving') {
          setTimeout(() => { this._saveIndicatorEl.style.display = 'none'; }, 2200);
        }
      },
    });
    this.tutorialManager = new TutorialManager({
      gameState: this.gameState,
      settingsManager: this.settingsManager,
      events: this.events,
      onShowHint: (text) => this.notifications.show(text, 'info'),
    });

    this.application = new Application({
      onStateChange: (next) => {
        if (next === APP_STATES.MAIN_MENU) this.state = 'menu';
        else if (next === APP_STATES.PLAYING) this.state = 'playing';
        else if (next === APP_STATES.PAUSED) this.state = 'paused';
        else if (next === APP_STATES.DEFEATED) this.state = 'defeated';
        else this.state = 'loading';
      },
      onVisibilityHidden: () => {
        this.input.clear();
        this.audioManager.setInactiveMuted(true);
        if (this.application.isPlaying()) {
          this.pauseGame();
        }
      },
      onVisibilityRestored: () => {
        this.audioManager.setInactiveMuted(false);
        this.loop.setPaused(this.application.state === APP_STATES.PAUSED);
      },
    });
    this.sessionManager = new SessionManager(this);

    this.loadingScreen = new LoadingScreen(this.uiRoot);
    this.saveLoadPanel = new SaveLoadPanel(this.uiRoot, {
      saveManager: this.saveManager,
      onSaveSlot: async (slotId, label) => {
        const res = await this.saveManager.saveGame(this, slotId, label);
        if (!res.ok) this.notifications.show(res.error || 'Save failed', 'danger');
        else this.mainMenu.setHasSave(true);
      },
      onLoadSlot: async (slotId) => {
        await this.sessionManager.loadFromSlot(slotId);
      },
      onImportSuccess: async () => {
        const hasSave = await this.saveManager.hasValidContinueSave();
        this.mainMenu.setHasSave(hasSave);
      },
      onClose: () => {
        if (this.application.isPlaying()) onPanelClose();
      },
    });
    this.settingsPanel = new SettingsPanel(this.uiRoot, {
      settingsManager: this.settingsManager,
      onApplyGraphics: (gfx) => {
        applyGraphicsSettings(gfx, {
          renderer: this.renderer,
          world: this.world,
          population: this.population,
          camera: this.camera,
          hud: this.hud,
          loop: this.loop,
        });
      },
      onApplyAudio: (audio) => {
        this.audioManager.applySettings(audio);
      },
      onApplyGameplay: (gp) => {
        this.input.mouseSensitivity = gp.cameraSensitivity;
        this.input.invertY = gp.invertY;
        if (this.application.isPlaying()) {
          this.hud.setVisible(gp.hudVisible);
          if (this.hud.minimap?.el) {
            this.hud.minimap.el.style.display = gp.minimapVisible ? 'block' : 'none';
          }
        }
      },
      onClose: () => {
        if (this.application.isPlaying()) onPanelClose();
      },
    });
    this.controlsPanel = new ControlsPanel(this.uiRoot, {
      settingsManager: this.settingsManager,
      onBindingsChanged: (bindings) => {
        this.input.setBindings(bindings);
      },
      onClose: () => {
        if (this.application.isPlaying()) onPanelClose();
      },
    });
    this.worldMapPanel = new WorldMapPanel(this.uiRoot, {
      waypointManager: this.waypointManager,
      getSnapshot: () => this._getWorldMapSnapshot(),
      onNotify: (msg, kind) => this.notifications.show(msg, kind),
      onClose: onPanelClose,
    });
    this.garagePanel = new GaragePanel(this.uiRoot, {
      garageManager: this.garageManager,
      economy: this.economy,
      getActiveVehicle: () => this.playerState.currentVehicle,
      onNotify: (msg, kind) => this.notifications.show(msg, kind),
      onClose: onPanelClose,
    });
    this.garageManager.onOpenGarageRequested = (garage) => {
      this._openGameplayPanel(this.garagePanel, garage);
    };
    this.progressPanel = new ProgressPanel(this.uiRoot, {
      gameState: this.gameState,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      landmarkDiscovery: this.landmarkDiscovery,
      onClose: onPanelClose,
    });
    this.mainMenu = new MainMenu(this.uiRoot, {
      version: '1.0.0-alpha',
      initialMap: this.activeMapId,
      onContinue: async () => {
        this.audioManager.unlock();
        const slotId = await this.saveManager.getMostRecentSlotId();
        if (slotId) await this.sessionManager.loadFromSlot(slotId);
      },
      onNewGame: async (mapId) => {
        this.audioManager.unlock();
        await this.sessionManager.startNewGame(mapId);
      },
      onOpenLoad: () => {
        this.audioManager.unlock();
        this.saveLoadPanel.open('load');
      },
      onOpenSettings: () => {
        this.audioManager.unlock();
        this.settingsPanel.open('graphics');
      },
      onOpenControls: () => {
        this.audioManager.unlock();
        this.controlsPanel.open();
      },
    });

    this.pauseMenu = new PauseMenu(this.uiRoot, {
      onStart: () => this.startGame(),
      onResume: () => this.resumeGame(),
      onResetPlayer: () => {
        this.resetPlayer();
        this.resumeGame();
      },
      onSaveGame: () => this.saveLoadPanel.open('save'),
      onLoadGame: () => this.saveLoadPanel.open('load'),
      onOpenMap: () => {
        this.pauseMenu.hide();
        this.worldMapPanel.open();
      },
      onOpenProgress: () => {
        this.pauseMenu.hide();
        this.progressPanel.open();
      },
      onOpenSettings: () => this.settingsPanel.open('graphics'),
      onOpenControls: () => this.controlsPanel.open(),
      onRestartSession: () => this.sessionManager.restartSession(),
      onReturnToMenu: () => this.sessionManager.returnToMainMenu(),
      onQualityChange: (q) => {
        this.settingsManager.applyGraphicsPreset(q);
        this.setQuality(q);
      },
      onMapChange: (mapId) => this.switchMap(mapId),
      onToggleDevStats: (enabled) => {
        this.settingsManager.updateSection('graphics', { showDevStats: enabled });
        this.hud.setDevStatsVisible(enabled);
      },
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

  /** Initialize shared assets, mission/dialogue registries, settings, and open Main Menu. */
  async init() {
    this.loadingScreen.show('Initializing Project Padma...', 20, 'Loading character & gameplay configs');
    this.hud.setVisible(false);
    this.application.bindBrowserEvents();

    const [charResult] = await Promise.all([
      CharacterLoader.loadCharacter(GAME_CONFIG.characterConfigUrl),
      this.vehicleManager.loadAllConfigs(),
      this.campaignManager.loadChapterFromUrl().catch(() => {}),
      this.storyCharacters.loadFromUrl().catch(() => {}),
      this.dialogueRegistry.loadFromUrl().catch(() => {}),
      this.missionRegistry.loadFromUrl().catch(() => {}),
      this.missionRegistry.loadFromUrl('/gameplay/missions/police-side-missions.json').catch(() => {}),
      this.missionRegistry.loadFromUrl('/gameplay/missions/combat-side-missions.json').catch(() => {}),
    ]);
    this.missionManager.syncFromRegistry();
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

    this.input.onPauseRequested = () => {
      if (this.saveLoadPanel.isOpen) { this.saveLoadPanel.close(); return; }
      if (this.settingsPanel.isOpen) { this.settingsPanel.close(); return; }
      if (this.controlsPanel.isOpen) { this.controlsPanel.close(); return; }
      if (this.worldMapPanel.isOpen) { this.worldMapPanel.close(); return; }
      if (this._closeActiveGameplayPanel()) return;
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

    applyGraphicsSettings(this.settingsManager.settings.graphics, {
      renderer: this.renderer,
      world: this.world,
      population: this.population,
      camera: this.camera,
      hud: this.hud,
      loop: this.loop,
    });

    const hasSave = await this.saveManager.hasValidContinueSave();
    this.mainMenu.setHasSave(hasSave);
    this.loadingScreen.hide();
    this.application.transitionTo(APP_STATES.MAIN_MENU);
    this.musicController.setMode('menu');
    this.mainMenu.show();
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
    this.progression.resetTracking();
    this.shopManager.buildForMap(this.population.pedGraph, this.population.roadGraph);
    this.jobManager.buildForMap({
      roadGraph: this.population.roadGraph,
      pedGraph: this.population.pedGraph,
      routePlanner: this.population._routePlanner,
    });
    this.storyCharacters.buildForMap(this.population.pedGraph);
    this.missionManager.buildForMap({
      roadGraph: this.population.roadGraph,
      pedGraph: this.population.pedGraph,
      routePlanner: this.population._routePlanner,
    });
    this.policeManager.buildForMap(this.activeMapId, {
      roadGraph: this.population.roadGraph,
      pedGraph: this.population.pedGraph,
      routePlanner: this.population._routePlanner,
    });
    this.medicalService.buildForMap(this.activeMapId, this.population.pedGraph);
    this.garageManager.buildForMap(this.activeMapId, this.population.roadGraph);
    this.hostiles.clear();
    this.poiRegistry.setVerifiedLandmarks(this.world.mapData?.landmarks ?? []);
    this.landmarkDiscovery.setLandmarks(this.world.mapData?.landmarks ?? []);
    this.poiRegistry.setFictionalServices(
      [...this.interactions.interactables.values()].map((i) => ({ id: i.id, name: i.name, type: i.type, x: i.position.x, z: i.position.z }))
    );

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
    this.application.transitionTo(APP_STATES.LOADING);
    this.loop.setPaused(true);
    this.loadingScreen.show(`Loading ${GAME_CONFIG.maps[mapId].label}...`, null, 'Rebuilding world & navigation');

    await this.world.build(mapId);
    await this.population.build(this.world.mapData, this.world.spawnPoint);
    await this._syncAfterWorldBuild();
    this.loadingScreen.hide();

    if (prevState === 'menu') {
      this.application.transitionTo(APP_STATES.MAIN_MENU);
      this.loop.setPaused(false);
      this.mainMenu.show();
    } else {
      this.application.transitionTo(APP_STATES.PAUSED);
      this.pauseMenu.showPauseScreen();
      this.autosaveManager.scheduleAutosave('map_switch');
    }
  }

  /** Transition into active gameplay after loading a new or saved session. */
  _enterPlayingState() {
    this.application.transitionTo(APP_STATES.PLAYING);
    this.loadingScreen.hide();
    this.mainMenu.hide();
    this.pauseMenu.hide();
    const gp = this.settingsManager.settings.gameplay;
    this.hud.setVisible(gp.hudVisible);
    if (this.hud.minimap?.el) {
      this.hud.minimap.el.style.display = gp.minimapVisible ? 'block' : 'none';
    }
    this.hud.setPointerLocked(this.input.isPointerLocked);
    applyGraphicsSettings(this.settingsManager.settings.graphics, {
      renderer: this.renderer,
      world: this.world,
      population: this.population,
      camera: this.camera,
      hud: this.hud,
      loop: this.loop,
    });
    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.world.updateShadowFocus(this.player.position, this.camera.position);
    this.ambientAudio.start();
    this.musicController.setMode('exploration');
    this.audioManager.resume();
    this.loop.setPaused(false);
    this.input.requestPointerLock();
  }

  /** Transition from Start Screen into active gameplay. */
  startGame() {
    this._enterPlayingState();
  }

  /** Pause gameplay and show Pause Menu. */
  pauseGame() {
    if (this.state !== 'playing') return;
    this._closeActiveGameplayPanel();
    this.application.transitionTo(APP_STATES.PAUSED);
    this.vehicleAudio.silence();
    this.audioManager.pause();
    this.hud.vehicleHud.hideAll();
    this.input.clear();
    this.input.exitPointerLock();
    this.loop.setPaused(true);
    this.hud.setVisible(false);
    this.pauseMenu.showPauseScreen();
    this.events.emit(GAMEPLAY_EVENTS.GAME_PAUSED, {});
  }

  /** Resume gameplay from Pause Menu. */
  resumeGame() {
    if (this.state !== 'paused') return;
    this.application.transitionTo(APP_STATES.PLAYING);
    this.pauseMenu.hide();
    this.hud.setVisible(this.settingsManager.settings.gameplay.hudVisible);
    this.hud.setPointerLocked(this.input.isPointerLocked);
    this.audioManager.resume();
    this.loop.setPaused(false);
    this.input.requestPointerLock();
    this.events.emit(GAMEPLAY_EVENTS.GAME_RESUMED, {});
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
      this.musicController.update(dt, true);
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

    this.gameState.playTimeSeconds += dt;
    this.timeOfDay.update(dt);
    this.weather.update(dt, this.player.position);
    this.world.applyEnvironmentState(this.timeOfDay.getLightingState(), this.weather.currentWeather);
    this.vehicleManager.vehiclePhysics.weatherGripScale = this.weather.currentWeather.roadGripScale;
    this.autosaveManager.update(dt, true);
    this.tutorialManager.update(dt);
    const musicMode = this.wantedManager.wantedLevel > 0
      ? 'pursuit'
      : (this.missionManager.activeMission ? 'mission' : 'exploration');
    this.musicController.setMode(musicMode);
    this.musicController.update(dt, true);
    this.ambientAudio.update(true, false, this.population.traffic?.vehicles?.length ?? 0);

    this._handleGameplayShortcuts();

    if (this._isGameplayModalOpen()) {
      // Keep world/simulation gently ticking or idle without accepting movement/driving inputs
      this.input.clearPendingPresses();
      return;
    }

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
    const activeVel = this.playerState.isDriving && this.playerState.currentVehicle
      ? this.playerState.currentVehicle.velocity
      : this.player.velocity;
    this.world.updateStreaming(focusPos, activeVel);
    if (!this.world.isPositionChunkReady(focusPos.x, focusPos.z)) {
      this.player.velocity.set(0, 0, 0);
      if (this.playerState.currentVehicle?.velocity) {
        this.playerState.currentVehicle.velocity.set(0, 0, 0);
      }
    }

    // Update autonomous traffic and pedestrian simulation
    const playerEntity = { position: this.player.position };
    this.population.update(
      dt,
      { position: focusPos },
      this.vehicleManager.vehicles,
      playerEntity
    );

    // Update V0.8 & V0.9 gameplay systems (progression, waypoints, jobs, missions, interactions)
    const gameplayCtx = this._getGameplayContext(focusPos);
    this.progression.trackPosition(focusPos);
    this.landmarkDiscovery.update(dt, focusPos);
    this.achievementManager.checkDistance();
    this.waypointManager.update(dt, focusPos, Boolean(gameplayCtx.activeVehicle));
    this.jobManager.update(dt, gameplayCtx);
    this.missionManager.update(dt, gameplayCtx);
    this.playerHealth.update(dt);
    this.damageManager.update(dt);
    this.combatManager.update(dt);
    this.hostiles.update(dt, focusPos, this.playerHealth, this.combatManager.isAimingOrBlocking);

    if (this.playerState.isOnFoot && this.playerHealth.isAlive) {
      this.combatManager.isAimingOrBlocking = this.input.isActionDown('aim');
      if (this.input.consumeActionPress('attack')) {
        const fwd = {
          x: Math.sin(this.player.yaw),
          z: Math.cos(this.player.yaw),
        };
        this.combatManager.performPlayerAttack(this.player.position, fwd, this.hostiles.entities);
      }
    } else {
      this.combatManager.isAimingOrBlocking = false;
    }

    const playerSpeedMs = gameplayCtx.activeVehicle
      ? Math.abs(gameplayCtx.activeVehicle.forwardSpeed)
      : this.player.horizontalSpeed;

    if (gameplayCtx.activeVehicle && playerSpeedMs > 22) {
      this.crimeManager.reportOffence('RECKLESS_DRIVING', focusPos);
    }

    this.policeManager.update(dt, {
      focusPos,
      playerSpeedMs,
      allVehicles: [...this.vehicleManager.vehicles, ...(this.population.trafficVehicles ?? [])],
      npcEntries: this.population.npcs?.entries ?? [],
    });

    const activeInteract = this.interactions.update(focusPos, gameplayCtx);

    const minimapMarkers = [];
    for (const item of this.interactions.interactables.values()) {
      if (item.type === 'SHOP' || item.type === 'JOB_PROVIDER' || item.type === 'SERVICE' || item.type === 'NPC') {
        minimapMarkers.push({ x: item.position.x, z: item.position.z, type: item.type });
      }
    }
    for (const unit of this.policeManager.units) {
      if (unit.hasLineOfSight || this.wantedManager.wantedLevel > 0) {
        minimapMarkers.push({ x: unit.position.x, z: unit.position.z, type: 'POLICE_UNIT' });
      }
    }
    for (const rb of this.policeManager.roadblocks.roadblocks) {
      minimapMarkers.push({ x: rb.position.x, z: rb.position.z, type: 'ROADBLOCK' });
    }

    const policeStats = this.policeManager.getDebugStats();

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
      simulationStats: this.population.getDebugStats(),
      gameplay: {
        money: this.economy.getBalance(),
        level: this.gameState.level,
        xp: this.gameState.experience,
        activeJob: this.jobManager.activeJob,
        activeMission: this.missionManager.activeMission,
        missionProgress: this.missionManager.objectiveManager.getProgressText(),
        waypointDistance: this.waypointManager.waypoint ? this.waypointManager.remainingDistance : null,
        interactPrompt: activeInteract ? activeInteract.promptLabel : null,
        worldClock: this.timeOfDay.getFormattedTime(),
        weatherLabel: this.weather.currentWeather.label,
      },
      nav: {
        waypoint: this.waypointManager.waypoint,
        routePoints: this.waypointManager.routePoints,
        markers: minimapMarkers,
      },
      law: {
        ...policeStats,
        arrestState: this.arrestManager.arrestState,
        warningTimer: this.arrestManager.warningTimer,
      },
      combat: {
        health: this.playerHealth.currentHealth,
        maxHealth: this.playerHealth.maxHealth,
        stamina: this.stamina.stamina,
        maxStamina: this.stamina.maxStamina,
        exhausted: this.stamina.exhausted,
        equipmentName: this.equipmentManager.selectedDef?.name,
        ammo: this.equipmentManager.getAmmoState(),
        isReloading: this.equipmentManager.isReloading,
      },
      streamingStats: this.world.isStreaming ? this.world.streaming.getDebugStats() : null,
    });
  }

  _getGameplayContext(focusPos = null) {
    const activeVehicle = this.playerState.isDriving ? this.playerState.currentVehicle : null;
    const pos = focusPos ?? (activeVehicle ? activeVehicle.position : this.player.position);
    return {
      focusPos: pos,
      player: this.player,
      activeVehicle,
      gameState: this.gameState,
    };
  }

  _isGameplayModalOpen() {
    return (
      this.jobPanel.isOpen ||
      this.shopPanel.isOpen ||
      this.inventoryPanel.isOpen ||
      this.missionJournal.isOpen ||
      this.dialoguePanel.isOpen ||
      this.arrestPanel.isOpen ||
      this.defeatPanel.isOpen ||
      this.worldMapPanel.isOpen ||
      this.garagePanel.isOpen ||
      this.progressPanel.isOpen ||
      this.saveLoadPanel.isOpen ||
      this.settingsPanel.isOpen ||
      this.controlsPanel.isOpen
    );
  }

  _openGameplayPanel(panel, arg = null) {
    this._closeActiveGameplayPanel();
    this.input.clear();
    this.input.exitPointerLock();
    panel.open(arg);
  }

  _closeActiveGameplayPanel() {
    let closed = false;
    if (this.dialoguePanel.isOpen) { this.dialoguePanel.close(true); closed = true; }
    if (this.missionJournal.isOpen) { this.missionJournal.close(); closed = true; }
    if (this.jobPanel.isOpen) { this.jobPanel.close(); closed = true; }
    if (this.shopPanel.isOpen) { this.shopPanel.close(); closed = true; }
    if (this.inventoryPanel.isOpen) { this.inventoryPanel.close(); closed = true; }
    if (this.worldMapPanel.isOpen) { this.worldMapPanel.close(); closed = true; }
    if (this.garagePanel.isOpen) { this.garagePanel.close(); closed = true; }
    if (this.progressPanel.isOpen) { this.progressPanel.close(); closed = true; }
    return closed;
  }

  _getWorldMapSnapshot() {
    const markers = [];
    for (const item of this.interactions.interactables.values()) {
      let category = 'shops';
      let color = '#38bdf8';
      if (item.type === 'NPC') { category = 'missions'; color = '#a855f7'; }
      else if (item.type === 'JOB_PROVIDER') { category = 'jobs'; color = '#fbbf24'; }
      else if (item.type === 'SERVICE' || item.id?.includes('clinic')) { category = 'services'; color = '#10b981'; }
      markers.push({ x: item.position.x, z: item.position.z, category, color, label: item.name });
    }
    if (this.policeManager.station?.location) {
      markers.push({
        x: this.policeManager.station.location.x,
        z: this.policeManager.station.location.z,
        category: 'police',
        color: '#ef4444',
        label: this.policeManager.station.name,
      });
    }
    return {
      mapName: this.world.mapName,
      mapData: this.world.mapData,
      playerPos: this.playerState.isDriving && this.playerState.currentVehicle
        ? this.playerState.currentVehicle.position
        : this.player.position,
      isDriving: this.playerState.isDriving,
      markers,
      landmarks: this.poiRegistry.verifiedLandmarks,
    };
  }

  _handleGameplayShortcuts() {
    if (this.dialoguePanel.isOpen) return;
    if (this.input.consumeActionPress('map')) {
      if (this.worldMapPanel.isOpen) this.worldMapPanel.close();
      else this._openGameplayPanel(this.worldMapPanel);
      return;
    }
    if (this.input.consumeActionPress('progress')) {
      if (this.progressPanel.isOpen) this.progressPanel.close();
      else this._openGameplayPanel(this.progressPanel);
      return;
    }
    if (this.input.consumeActionPress('journal')) {
      if (this.missionJournal.isOpen) this.missionJournal.close();
      else this._openGameplayPanel(this.missionJournal);
      return;
    }
    if (this.input.consumeActionPress('jobs')) {
      if (this.jobPanel.isOpen) this.jobPanel.close();
      else this._openGameplayPanel(this.jobPanel);
      return;
    }
    if (this.input.consumeActionPress('inventory')) {
      if (this.inventoryPanel.isOpen) this.inventoryPanel.close();
      else this._openGameplayPanel(this.inventoryPanel);
      return;
    }
    if (this.input.consumeActionPress('equipCycle') && this.playerState.isOnFoot && !this._isGameplayModalOpen()) {
      this.equipmentManager.cycleNext();
      return;
    }
    if (this.input.consumeActionPress('equip1') && this.playerState.isOnFoot && !this._isGameplayModalOpen()) {
      this.equipmentManager.equip('unarmed');
      return;
    }
    if (this.input.consumeActionPress('equip2') && this.playerState.isOnFoot && !this._isGameplayModalOpen()) {
      this.equipmentManager.equip('bamboo_staff');
      return;
    }
    if (this.input.consumeActionPress('equip3') && this.playerState.isOnFoot && !this._isGameplayModalOpen()) {
      this.equipmentManager.equip('paint_blaster');
      return;
    }
    if (this.playerState.isOnFoot && this.equipmentManager.selectedDef?.requiresAmmo && this.input.consumeActionPress('reload')) {
      this.equipmentManager.startReload();
      return;
    }
    if (this.input.consumeActionPress('interact') && !this._isGameplayModalOpen()) {
      if (this.arrestManager.arrestState === 'WARNING' || this.arrestManager.arrestState === 'SURRENDER_AVAILABLE') {
        this.arrestManager.surrender();
        return;
      }
      this.interactions.triggerActive(this._getGameplayContext());
    }
  }

  _releasePlayerFromArrest() {
    this.playerState.reset(this.player);
    this.player.group.visible = true;
    const loc = this.policeManager.station?.location ?? this.world.spawnPoint;
    this.player.position.set(loc.x, 0.05, loc.z);
    this.player.velocity.set(0, 0, 0);
    this.player.syncTransform();
    this.playerAnimation.setDrivingMode(false);
    this.playerAnimation.reset();
    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.arrestManager.completeRelease();
    this.input.clearPendingPresses();
    if (this.state === 'playing') {
      this.input.requestPointerLock();
    }
  }

  _respawnPlayerAtClinic() {
    const clinicLoc = this.medicalService.clinic?.location ?? this.world.spawnPoint;
    this.respawnManager.respawnAtClinic(clinicLoc);
    this.playerState.reset(this.player);
    this.player.group.visible = true;
    this.player.position.set(clinicLoc.x, 0.05, clinicLoc.z);
    this.player.velocity.set(0, 0, 0);
    this.player.syncTransform();
    this.playerAnimation.setDrivingMode(false);
    this.playerAnimation.reset();
    this.thirdPersonCamera.reset();
    this.thirdPersonCamera.update(0.016, this.player.position, this.input);
    this.input.clearPendingPresses();
    if (this.state === 'playing') {
      this.input.requestPointerLock();
    }
  }

  _handleVehicleToggle() {
    if (!this.input.consumeActionPress('vehicleToggle')) return;

    if (this.playerState.isOnFoot && this._nearbyVehicle) {
      this.input.clearPendingPresses();
      const targetVeh = this._nearbyVehicle;
      this.playerState.beginEnter(targetVeh, this.player);
      this.playerAnimation.setDrivingMode(true);
      this.vehicleCamera.reset(targetVeh);
      this.events.emit(GAMEPLAY_EVENTS.VEHICLE_ENTERED, { vehicle: targetVeh });
      if (targetVeh.ownership === 'NPC_OWNED' || targetVeh.ownership === 'POLICE_OWNED') {
        this.crimeManager.reportOffence('UNAUTHORIZED_VEHICLE', targetVeh.position, { targetId: targetVeh.id });
      }
      return;
    }

    if (this.playerState.isDriving && this.playerState.currentVehicle) {
      const targetVeh = this.playerState.currentVehicle;
      const exitCheck = this.vehicleInteraction.findSafeExitPose(
        targetVeh,
        this.physics,
        this.vehicleManager.vehicles,
        this.player.radius,
        this.player.height
      );
      if (exitCheck.ok && exitCheck.pose) {
        this.input.clearPendingPresses();
        this.playerState.beginExit(exitCheck.pose, this.player);
        this.events.emit(GAMEPLAY_EVENTS.VEHICLE_EXITED, { vehicle: targetVeh });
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
    this.application.dispose();
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('click', this._onCanvasClick);
    this.input.dispose();
    this.hud.dispose();
    this.mainMenu.dispose();
    this.loadingScreen.dispose();
    this.saveLoadPanel.dispose();
    this.settingsPanel.dispose();
    this.controlsPanel.dispose();
    this.worldMapPanel.dispose();
    this.garagePanel.dispose();
    this.progressPanel.dispose();
    this.achievementManager.dispose();
    this.weather.dispose();
    this._saveIndicatorEl?.remove();
    this.autosaveManager.dispose();
    this.tutorialManager.dispose();
    this.pauseMenu.dispose();
    this.notifications.dispose();
    this.defeatPanel.dispose();
    this.playerLifecycle.dispose();
    this.combatManager.dispose();
    this.hostiles.dispose();
    this.arrestPanel.dispose();
    this.policeManager.dispose();
    this.witnessManager.dispose();
    this.dialoguePanel.dispose();
    this.missionJournal.dispose();
    this.missionManager.dispose();
    this.campaignManager.dispose();
    this.storyCharacters.dispose();
    this.jobPanel.dispose();
    this.shopPanel.dispose();
    this.inventoryPanel.dispose();
    this.jobManager.dispose();
    this.interactions.dispose();
    this.waypointManager.dispose();
    this.progression.dispose();
    this.events.clear();
    this.population.dispose();
    this.vehicleManager.dispose();
    this.vehicleAudio.dispose();
    this.ambientAudio.dispose();
    this.musicController.dispose();
    this.audioManager.dispose();
    this.playerAnimation.dispose();
    this.player.dispose();
    this.world.clearWorld();
    this.assets.disposeSceneResources(this.scene);
    this.assets.dispose();
    this.renderer.dispose();
  }
}
