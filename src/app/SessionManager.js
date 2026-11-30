import { GAME_CONFIG } from '../config/game.config.js';
import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';
import { COMBAT_CONFIG } from '../config/combat.config.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';
import { GameState } from '../gameplay/GameState.js';
import { APP_STATES } from './ApplicationState.js';

/**
 * Orchestrates New Game initialization, Continue/Load restoration, Restart Session,
 * and Return-to-Main-Menu resource disposal without refreshing the browser.
 */
export class SessionManager {
  /**
   * @param {import('../core/Game.js').Game} game
   */
  constructor(game) {
    this.game = game;
  }

  /**
   * Reset all gameplay state cleanly to V0.12 New Game defaults (preserving user Settings).
   */
  resetGameplayState(mapId = GAME_CONFIG.defaultMap) {
    const g = this.game;
    const fresh = new GameState();
    const gs = g.gameState;

    gs.money = GAMEPLAY_CONFIG.startingBalance;
    gs.experience = 0;
    gs.level = 1;
    gs.currentJobId = null;
    gs.completedJobIds = [];
    gs.inventory = {};
    gs.ownedItems = [];
    gs.activeWaypoint = null;
    gs.customWaypoint = null;
    gs.playTimeSeconds = 0;
    gs.completedTutorialHints = [];
    gs.worldState = { ...fresh.worldState };
    gs.garage = { ownedVehicles: [], activeOwnedId: null };
    gs.discoveredLandmarks = [];
    gs.achievements = [];
    gs.stats = { ...fresh.stats };
    gs.unlockedActivities = [...fresh.unlockedActivities];
    gs.campaign = {
      ...fresh.campaign,
      completedMissionIds: [],
      failedMissionIds: [],
      completedChapterIds: [],
      unlockedChapters: ['chapter-01'],
    };
    gs.law = { ...fresh.law, arrestHistory: [] };
    gs.combat = {
      ...fresh.combat,
      health: COMBAT_CONFIG.health.playerMax,
      maxHealth: COMBAT_CONFIG.health.playerMax,
      stamina: COMBAT_CONFIG.stamina.max,
      maxStamina: COMBAT_CONFIG.stamina.max,
      ownedEquipment: [...fresh.combat.ownedEquipment],
      ammo: { ...fresh.combat.ammo },
    };

    if (g.economy) g.economy.transactions = [];
    if (g.playerHealth) {
      g.playerHealth.maxHealth = COMBAT_CONFIG.health.playerMax;
      g.playerHealth.resetFull(0);
    }
    if (g.stamina) g.stamina.resetFull();
    if (g.equipmentManager) {
      g.equipmentManager.clipAmmo = { paint_blaster: 12 };
      g.equipmentManager.reloadTimer = 0;
      g.equipmentManager.isReloading = false;
    }
    if (g.wantedManager) g.wantedManager.clearWanted?.();
    if (g.missionManager) {
      g.missionManager.activeMission = null;
      g.missionManager.syncFromRegistry();
    }
    if (g.jobManager) {
      g.jobManager.cancelActiveJob?.('New game');
    }
    if (g.waypointManager) {
      g.waypointManager.customWaypoint = null;
      g.waypointManager.clearWaypoint();
    }
    g.tutorialManager?.syncFromState?.();
    g.activeMapId = GAME_CONFIG.maps[mapId] ? mapId : GAME_CONFIG.defaultMap;
  }

  /**
   * Start a clean New Game session with staged loading progress.
   * @param {string} [mapId]
   */
  async startNewGame(mapId = GAME_CONFIG.defaultMap) {
    const g = this.game;
    g.application.transitionTo(APP_STATES.LOADING);
    g.loop.setPaused(true);
    g.mainMenu.hide();
    g.pauseMenu.hide();
    g.hud.setVisible(false);

    try {
      g.loadingScreen.show('1/5 Initializing game systems...', 15, 'Resetting gameplay state');
      this.resetGameplayState(mapId);

      g.loadingScreen.show('2/5 Loading map data & geometry...', 38, GAME_CONFIG.maps[g.activeMapId]?.label ?? g.activeMapId);
      await g.world.build(g.activeMapId);

      g.loadingScreen.show('3/5 Building navigation graphs & population...', 68, 'Roads, sidewalks, traffic & NPCs');
      await g.population.build(g.world.mapData, g.world.spawnPoint);

      g.loadingScreen.show('4/5 Initializing vehicles, shops & missions...', 88, 'Placing world interactables');
      await g._syncAfterWorldBuild();

      g.loadingScreen.show('5/5 Finalizing game session...', 100, 'Ready');
      g._enterPlayingState();
      g.events.emit(GAMEPLAY_EVENTS.GAME_SESSION_STARTED, { mode: 'new', mapId: g.activeMapId });
      g.tutorialManager?.trigger('movement');
    } catch (err) {
      g.application.transitionTo(APP_STATES.ERROR);
      g.loadingScreen.showError(err?.message || 'Failed to start New Game.');
    }
  }

  /**
   * Load a saved game slot (or autosave for Continue) with staged loading & safe restoration.
   * @param {string} slotId
   */
  async loadFromSlot(slotId) {
    const g = this.game;
    g.application.transitionTo(APP_STATES.LOADING);
    g.loop.setPaused(true);
    g.mainMenu.hide();
    g.pauseMenu.hide();
    g.saveLoadPanel.close();
    g.hud.setVisible(false);

    try {
      g.loadingScreen.show('1/5 Reading & validating save data...', 15, slotId);
      const validItemIds = g.inventory?.registry ? new Set(Object.keys(g.inventory.registry.items ?? {})) : undefined;
      const validMissionIds = g.missionRegistry?.missions ? new Set(g.missionRegistry.missions.keys()) : undefined;
      const loaded = await g.saveManager.loadSaveData(slotId, { validItemIds, validMissionIds });

      if (!loaded.ok) {
        g.application.transitionTo(APP_STATES.MAIN_MENU);
        g.loadingScreen.hide();
        g.mainMenu.show();
        g.notifications.show(loaded.error || 'Failed to load save.', 'danger');
        return { ok: false, error: loaded.error };
      }

      const saveData = loaded.data;
      this.resetGameplayState(saveData.world.activeMapId);

      g.loadingScreen.show('2/5 Loading map data & geometry...', 40, GAME_CONFIG.maps[g.activeMapId]?.label ?? g.activeMapId);
      await g.world.build(g.activeMapId);

      g.loadingScreen.show('3/5 Building navigation graphs & population...', 68, 'Roads, sidewalks, traffic & NPCs');
      await g.population.build(g.world.mapData, g.world.spawnPoint);

      g.loadingScreen.show('4/5 Restoring gameplay state...', 88, 'Streaming target chunks & restoring state');
      await g.world.ensureStreamingAt(saveData.player.position.x, saveData.player.position.z, 1);
      await g._syncAfterWorldBuild();
      const restoreRes = g.saveManager.applySaveToGame(g, saveData);

      g.loadingScreen.show('5/5 Finalizing game session...', 100, 'Ready');
      g._enterPlayingState();
      g.events.emit(GAMEPLAY_EVENTS.GAME_SESSION_STARTED, { mode: 'load', slotId, mapId: g.activeMapId });

      if (loaded.recoveredFromBackup) {
        g.notifications.show('Primary autosave was corrupted; restored from previous backup.', 'warning');
      } else if (restoreRes.positionRecovered) {
        g.notifications.show(`Position recovered safely: ${restoreRes.recoveryReason}`, 'info');
      } else {
        g.notifications.show('Saved game restored.', 'success');
      }
      return { ok: true };
    } catch (err) {
      g.application.transitionTo(APP_STATES.ERROR);
      g.loadingScreen.showError(err?.message || 'Failed to restore saved session.');
      return { ok: false, error: err?.message };
    }
  }

  async restartSession() {
    await this.startNewGame(this.game.activeMapId);
  }

  /**
   * Cleanly tear down active gameplay entities, world geometry, audio, and return to Main Menu.
   */
  async returnToMainMenu() {
    const g = this.game;
    g.application.transitionTo(APP_STATES.RETURNING_TO_MENU);
    g._closeActiveGameplayPanel();
    g.pauseMenu.hide();
    g.hud.setVisible(false);
    g.hud.vehicleHud.hideAll();
    g.input.clear();
    g.input.exitPointerLock();

    // Trigger autosave if returning from live healthy session
    if (g.playerHealth?.isAlive && g.autosaveManager?.enabled) {
      await g.autosaveManager.runImmediate('return_to_menu').catch(() => {});
    }

    // Dispose temporary world/simulation resources
    g.vehicleAudio.silence();
    g.ambientAudio.stop();
    g.musicController.setMode('menu');
    g.hostiles.clear();
    g.policeManager.clear?.();
    g.storyCharacters.clear?.();
    g.jobManager.cancelActiveJob?.('Returned to main menu');
    g.interactions.clear?.();
    g.waypointManager.clearWaypoint();
    g.population.dispose();
    g.vehicleManager.dispose();
    g.world.clearWorld();

    g.events.emit(GAMEPLAY_EVENTS.GAME_SESSION_ENDED, {});
    const hasSave = await g.saveManager.hasValidContinueSave();
    g.mainMenu.setHasSave(hasSave);
    g.application.transitionTo(APP_STATES.MAIN_MENU);
    g.loop.setPaused(false);
    g.mainMenu.show();
  }
}
