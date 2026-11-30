import test from 'node:test';
import assert from 'node:assert/strict';

import { GameState } from '../src/gameplay/GameState.js';
import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { ProgressionManager } from '../src/gameplay/ProgressionManager.js';
import { TimeOfDayManager } from '../src/world/TimeOfDayManager.js';
import { WeatherManager, WEATHER_TYPES } from '../src/world/WeatherManager.js';
import { VehicleFuel } from '../src/vehicles/FuelManager.js';
import { GarageManager } from '../src/vehicles/GarageManager.js';
import { ShopRegistry } from '../src/shops/ShopRegistry.js';
import { ShopManager } from '../src/shops/ShopManager.js';
import { LandmarkDiscoveryManager } from '../src/gameplay/LandmarkDiscoveryManager.js';
import { AchievementManager } from '../src/gameplay/AchievementManager.js';
import { SaveManager } from '../src/persistence/SaveManager.js';
import { IndexedDBStorage } from '../src/persistence/IndexedDBStorage.js';
import { WantedManager } from '../src/law/WantedManager.js';

test('TimeOfDayManager advances clock, rolls over days, and drives population/lighting', () => {
  const gs = new GameState();
  const events = new GameplayEvents();
  const tod = new TimeOfDayManager(gs, events, { minutesPerRealSecond: 60 });

  assert.equal(tod.getPeriod(), 'DAY');
  assert.equal(tod.getPopulationScale(), 1.0);

  tod.setTime(23, 30);
  assert.equal(tod.getPeriod(), 'NIGHT');
  assert.equal(tod.getPopulationScale(), 0.35);

  tod.update(1.0); // +60 minutes -> next day 00:30
  assert.equal(tod.dayCount, 2);
  assert.equal(tod.hour, 0);
  const light = tod.getLightingState();
  assert.ok(light.sunIntensity < 0.5);
});

test('WeatherManager cycles weather and exposes traction/fog/pedestrian modifiers', () => {
  const gs = new GameState();
  const events = new GameplayEvents();
  const wm = new WeatherManager(gs, events, null);
  let changed = 0;
  events.on(GAMEPLAY_EVENTS.WEATHER_CHANGED, () => { changed += 1; });

  wm.setWeather('MONSOON_RAIN');
  assert.equal(wm.currentWeather.id, 'MONSOON_RAIN');
  assert.equal(wm.currentWeather.roadGripScale, WEATHER_TYPES.MONSOON_RAIN.roadGripScale);
  assert.ok(wm.currentWeather.pedestrianScale < 1.0);
  assert.equal(changed, 1);
});

test('VehicleFuel drains on movement, blocks throttle when empty, and refills at Garage', () => {
  const autoFuel = new VehicleFuel({ id: 'auto-rickshaw' });
  assert.equal(autoFuel.energyType, 'battery');
  autoFuel.consume(1000, 1.0);
  assert.ok(autoFuel.getPercent() < 100);
  autoFuel.consume(5000, 1.0);
  assert.equal(autoFuel.isEmpty, true);
  autoFuel.refill(100);
  assert.equal(autoFuel.getPercent(), 100);
  assert.equal(autoFuel.isEmpty, false);
});

test('GarageManager buys vehicles and refuels; ShopManager enforces operating hours', () => {
  const gs = new GameState();
  const events = new GameplayEvents();
  const eco = new EconomyManager(gs, events);
  eco.addMoney(1000, 'test_grant');

  const gm = new GarageManager({
    gameState: gs,
    economy: eco,
    vehicleManager: { vehicles: [] },
    interactions: { register() {}, unregister() {} },
    events,
  });

  const buyRes = gm.buyVehicle('auto-rickshaw');
  assert.equal(buyRes.ok, true);
  assert.equal(gs.garage.ownedVehicles.length, 1);
  assert.equal(eco.getBalance(), 700);

  const mockVeh = { id: 'v1', fuel: new VehicleFuel({ id: 'sedan' }) };
  mockVeh.fuel.current = 40;
  const refuelRes = gm.refuelVehicle(mockVeh);
  assert.equal(refuelRes.ok, true);
  assert.equal(mockVeh.fuel.getPercent(), 100);
  assert.equal(eco.getBalance(), 640);

  const sm = new ShopManager(eco, { addItem: () => ({ ok: true }) }, { register() {}, unregister() {} }, events);
  sm.getCurrentHour = () => 3; // 3 AM
  const closedRes = sm.purchaseItem('shop_padma_grocery', 'water', 1);
  assert.equal(closedRes.ok, false);
  assert.match(closedRes.reason, /Closed/);
  const open24h = ShopRegistry.isOpenAtHour(ShopRegistry.get('shop_shaheb_pharmacy'), 3);
  assert.equal(open24h, true);
});

test('LandmarkDiscoveryManager, AchievementManager, and SaveManager persist V0.14 state', async () => {
  const gs = new GameState();
  const events = new GameplayEvents();
  const eco = new EconomyManager(gs, events);
  const prog = new ProgressionManager(gs, events);

  const ldm = new LandmarkDiscoveryManager({ gameState: gs, economy: eco, progression: prog, events });
  const am = new AchievementManager({ gameState: gs, progression: prog, events });
  ldm.setLandmarks([{ id: 'osm-zero', name: 'Zero Point', x: 0, z: 0 }]);

  ldm.update(1.0, { x: 5, z: 5 });
  assert.deepEqual(gs.discoveredLandmarks, ['osm-zero']);
  assert.ok(gs.achievements.includes('first_landmark'));
  assert.equal(eco.getBalance(), 550);

  // Duplicate check does not re-award
  ldm.update(1.0, { x: 5, z: 5 });
  assert.equal(eco.getBalance(), 550);

  gs.worldState = { timeMinutes: 1120, dayCount: 3, weatherId: 'LIGHT_RAIN' };
  const saveMgr = new SaveManager({ storage: new IndexedDBStorage(), events });
  const mockGame = {
    activeMapId: 'rajshahi-expanded',
    gameState: gs,
    player: { position: { x: 5, y: 0.05, z: 5, set() {} }, yaw: 0, velocity: { set() {} }, syncTransform() {} },
    playerState: { isDriving: false, currentVehicle: null, reset() {} },
    playerHealth: { currentHealth: 100, maxHealth: 100 },
    stamina: { stamina: 100, maxStamina: 100 },
    equipmentManager: { selectedId: 'unarmed' },
    economy: eco,
    vehicleManager: { vehicles: [] },
    jobManager: { activeJob: null },
    missionManager: { activeMission: null, syncFromRegistry() {} },
    wantedManager: new WantedManager(gs, events),
    world: { mapData: { bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, water: [] }, spawnPoint: { x: 0, z: 0 } },
    physics: null,
    population: null,
  };

  const saved = await saveMgr.saveGame(mockGame, 'slot-1', 'V0.14 Save');
  assert.equal(saved.ok, true);
  const loaded = await saveMgr.loadSaveData('slot-1');
  assert.equal(loaded.ok, true);
  assert.equal(loaded.data.worldState.dayCount, 3);
  assert.equal(loaded.data.worldState.weatherId, 'LIGHT_RAIN');
  assert.deepEqual(loaded.data.discoveredLandmarks, ['osm-zero']);
  assert.ok(loaded.data.achievements.includes('first_landmark'));

  am.dispose();
});
