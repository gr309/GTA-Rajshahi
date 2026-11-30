import test from 'node:test';
import assert from 'node:assert/strict';

import { APP_STATES, canTransitionAppState } from '../src/app/ApplicationState.js';
import { Application } from '../src/app/Application.js';
import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { GameState } from '../src/gameplay/GameState.js';
import { SAVE_SCHEMA_VERSION, createSavePayload } from '../src/persistence/SaveSchema.js';
import { migrateSave } from '../src/persistence/SaveMigration.js';
import { validateSaveData } from '../src/persistence/SaveValidator.js';
import { IndexedDBStorage } from '../src/persistence/IndexedDBStorage.js';
import { SaveManager } from '../src/persistence/SaveManager.js';
import { AutosaveManager } from '../src/persistence/AutosaveManager.js';
import { SettingsManager } from '../src/settings/SettingsManager.js';
import { applyGraphicsSettings } from '../src/settings/GraphicsSettings.js';
import { InputBindings } from '../src/input/InputBindings.js';
import { AudioManager } from '../src/audio/AudioManager.js';
import { WaypointManager } from '../src/navigation/WaypointManager.js';
import { WantedManager } from '../src/law/WantedManager.js';
import { TutorialManager } from '../src/tutorial/TutorialManager.js';

function createMemoryLocalStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('Application lifecycle enforces valid state transitions and visibility handling', () => {
  assert.equal(canTransitionAppState(APP_STATES.BOOTING, APP_STATES.MAIN_MENU), true);
  assert.equal(canTransitionAppState(APP_STATES.MAIN_MENU, APP_STATES.PLAYING), false);
  assert.equal(canTransitionAppState(APP_STATES.MAIN_MENU, APP_STATES.LOADING), true);
  assert.equal(canTransitionAppState(APP_STATES.LOADING, APP_STATES.PLAYING), true);

  let hiddenCalled = false;
  const app = new Application({ onVisibilityHidden: () => { hiddenCalled = true; } });
  assert.equal(app.transitionTo(APP_STATES.MAIN_MENU), true);
  assert.equal(app.transitionTo(APP_STATES.PLAYING), false);
  assert.equal(app.transitionTo(APP_STATES.LOADING), true);
  assert.equal(app.transitionTo(APP_STATES.PLAYING), true);
  app.onVisibilityHidden?.();
  assert.equal(hiddenCalled, true);
});

test('SaveSchema, SaveMigration, and SaveValidator validate, migrate, and reject corrupted data', () => {
  const legacy = {
    saveId: 'legacy-1',
    money: 1250,
    experience: 300,
    level: 3,
    inventory: { water: 2, unknown_item: 5 },
    player: { position: { x: 10, y: 0.05, z: -12 }, yaw: 1.2 },
    campaign: { completedMissionIds: ['M01', 'FAKE_M99'] },
  };
  const mig = migrateSave(legacy);
  assert.equal(mig.ok, true);
  assert.equal(mig.migrated, true);
  assert.equal(mig.data.schemaVersion, SAVE_SCHEMA_VERSION);

  const val = validateSaveData(legacy, {
    validItemIds: new Set(['water']),
    validMissionIds: new Set(['M01']),
  });
  assert.equal(val.ok, true);
  assert.equal(val.data.economy.money, 1250);
  assert.deepEqual(val.data.inventory.items, { water: 2 });
  assert.deepEqual(val.data.campaign.completedMissionIds, ['M01']);

  const future = validateSaveData({ schemaVersion: 99, saveId: 'bad', player: {}, economy: {} });
  assert.equal(future.ok, false);
  assert.match(future.error, /Unsupported save schema version/);

  const badJson = validateSaveData('{broken json');
  assert.equal(badJson.ok, false);
});

test('SaveManager handles slots, overwrite, delete, export/import, autosave backup recovery, and concurrent saves', async () => {
  const events = new GameplayEvents();
  const storage = new IndexedDBStorage();
  const saveMgr = new SaveManager({ storage, events });
  const gs = new GameState();
  gs.money = 880;
  gs.inventory = { tea: 3 };
  gs.campaign.completedMissionIds = ['M01'];
  gs.completedJobIds = ['job-1'];
  gs.law.wantedPoints = 50;
  gs.law.wantedLevel = 2;

  const mockGame = {
    activeMapId: 'shaheb-bazar',
    gameState: gs,
    player: { position: { x: 12, y: 0.05, z: -8, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, yaw: 0.5, velocity: { set() {} }, syncTransform() {} },
    playerState: { isDriving: false, currentVehicle: null, reset() {} },
    playerHealth: { currentHealth: 85, maxHealth: 100, isAlive: true },
    stamina: { stamina: 70, maxStamina: 100, exhausted: false },
    equipmentManager: { selectedId: 'bamboo_staff', ownedIds: new Set(['unarmed', 'bamboo_staff']), ammo: { paint_blaster: 18 } },
    economy: { transactions: [{ amount: 380, reason: 'job' }] },
    vehicleManager: { vehicles: [] },
    jobManager: { activeJob: null },
    missionManager: { activeMission: null, syncFromRegistry() {} },
    wantedManager: new WantedManager(gs, events),
    world: { mapData: { bounds: { minX: -250, maxX: 250, minZ: -250, maxZ: 250 }, water: [] }, spawnPoint: { x: 0, z: 0 } },
    physics: null,
    population: null,
  };

  // Concurrent save prevention
  const p1 = saveMgr.saveGame(mockGame, 'slot-1', 'Slot 1');
  const p2 = saveMgr.saveGame(mockGame, 'slot-1', 'Slot 1');
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.match(r2.error, /already in progress/);

  // Export & Import into slot-2
  const exp = await saveMgr.exportSaveJSON('slot-1');
  assert.equal(exp.ok, true);
  const imp = await saveMgr.importSaveJSON(exp.json, 'slot-2');
  assert.equal(imp.ok, true);
  assert.equal(imp.summary.money, 880);

  // Delete slot-1 leaves slot-2 unaffected
  await saveMgr.deleteSlot('slot-1');
  const slots = await saveMgr.listSlots();
  assert.equal(slots.find((s) => s.slotId === 'slot-1')?.summary, null);
  assert.equal(slots.find((s) => s.slotId === 'slot-2')?.summary?.money, 880);

  // Autosave backup recovery when primary autosave is corrupted
  await saveMgr.saveGame(mockGame, 'autosave', 'Autosave');
  mockGame.gameState.money = 999;
  await saveMgr.saveGame(mockGame, 'autosave', 'Autosave'); // rotates previous valid autosave into autosave-backup
  await storage.put('autosave', { broken: true }, null); // corrupt primary autosave
  const recovered = await saveMgr.loadSaveData('autosave');
  assert.equal(recovered.ok, true);
  assert.equal(recovered.recoveredFromBackup, true);
  assert.equal(recovered.data.economy.money, 880);

  // Restore into fresh GameState preserves money, wanted level, completedMissionIds without firing duplicate rewards
  const freshState = new GameState();
  let rewardEvents = 0;
  events.on(GAMEPLAY_EVENTS.MONEY_CHANGED, () => { rewardEvents += 1; });
  events.on(GAMEPLAY_EVENTS.MISSION_COMPLETED, () => { rewardEvents += 1; });
  const freshGame = { ...mockGame, gameState: freshState, wantedManager: new WantedManager(freshState, events) };
  saveMgr.applySaveToGame(freshGame, recovered.data);
  assert.equal(freshState.money, 880);
  assert.deepEqual(freshState.campaign.completedMissionIds, ['M01']);
  assert.deepEqual(freshState.completedJobIds, ['job-1']);
  assert.equal(freshState.law.wantedLevel, 2);
  assert.equal(freshGame.wantedManager.responseState, 'SEARCHING');
  assert.equal(rewardEvents, 0);
});

test('SaveManager recovers invalid out-of-bounds and water-body positions safely', () => {
  const saveMgr = new SaveManager({ storage: new IndexedDBStorage() });
  const world = {
    spawnPoint: { x: 0, z: 0 },
    mapData: {
      bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
      water: [{ polygon: [[10, 10], [30, 10], [30, 30], [10, 30]] }],
    },
  };
  const pop = {
    pedGraph: { nearestNode: () => ({ x: 5, z: 6 }) },
  };

  const oob = saveMgr.resolveSafePosition({ x: 999, z: -999 }, world, null, pop);
  assert.equal(oob.recovered, true);
  assert.deepEqual(oob.position, { x: 5, y: 0.05, z: 6 });

  const inWater = saveMgr.resolveSafePosition({ x: 20, z: 20 }, world, null, pop);
  assert.equal(inWater.recovered, true);
  assert.deepEqual(inWater.position, { x: 5, y: 0.05, z: 6 });
});

test('SettingsManager, GraphicsSettings, InputBindings, AudioManager, WaypointManager, and TutorialManager work together', () => {
  const events = new GameplayEvents();
  const ls = createMemoryLocalStorage();
  const settingsMgr = new SettingsManager(events, ls);

  settingsMgr.applyGraphicsPreset('low');
  assert.equal(settingsMgr.settings.graphics.trafficDensity, 'low');
  assert.equal(settingsMgr.settings.graphics.shadowsEnabled, false);

  let popDensity = null;
  let devStatsShown = null;
  applyGraphicsSettings(settingsMgr.settings.graphics, {
    population: { setDensity: (d) => { popDensity = d; } },
    hud: { setDevStatsVisible: (v) => { devStatsShown = v; } },
  });
  assert.equal(popDensity, 'low');
  assert.equal(devStatsShown, false);

  // Audio settings
  settingsMgr.updateSection('audio', { masterVolume: 0.5, musicVolume: 0.2, muteAll: false });
  const audioMgr = new AudioManager(events, settingsMgr);
  assert.equal(audioMgr.getEffectiveBusGain('master'), 0.5);
  assert.equal(audioMgr.getEffectiveBusGain('music'), 0.2);
  settingsMgr.updateSection('audio', { muteAll: true });
  assert.equal(audioMgr.getEffectiveBusGain('master'), 0);
  audioMgr.dispose();

  // Reload settings from storage
  const reloaded = new SettingsManager(events, ls);
  assert.equal(reloaded.settings.graphics.preset, 'low');
  assert.equal(reloaded.settings.audio.musicVolume, 0.2);

  // InputBindings rebinding & conflict detection
  const ib = new InputBindings();
  const conflictRes = ib.setBinding('jump', 'KeyW', false);
  assert.equal(conflictRes.ok, false);
  assert.equal(conflictRes.conflict, 'moveForward');
  const okRes = ib.setBinding('jump', 'KeyV', false);
  assert.equal(okRes.ok, true);
  assert.equal(ib.getCode('jump'), 'KeyV');

  // WaypointManager priority: Mission > Job > Custom
  const gs = new GameState();
  const wp = new WaypointManager(null, gs, events, null);
  wp.setWaypoint(50, 50, 'Mission Target', 'mission');
  const cwRes = wp.setCustomWaypoint(10, 10, 'Custom');
  assert.equal(cwRes.activeOverrideBlocked, true);
  assert.equal(wp.waypoint.label, 'Mission Target');
  wp.clearWaypoint();
  assert.equal(wp.waypoint.kind, 'custom');

  // TutorialManager
  const shown = [];
  const tut = new TutorialManager({
    gameState: gs,
    settingsManager: settingsMgr,
    events,
    onShowHint: (t) => shown.push(t),
  });
  assert.equal(tut.trigger('movement'), true);
  assert.equal(tut.trigger('movement'), false); // non-repeating
  assert.equal(shown.length, 1);
  tut.dispose();

  // AutosaveManager scheduling check
  const autosaveMgr = new AutosaveManager({
    saveManager: new SaveManager({ storage: new IndexedDBStorage(), events }),
    settingsManager: settingsMgr,
    events,
    getGame: () => null,
  });
  assert.equal(autosaveMgr.enabled, true);
  autosaveMgr.dispose();
});
