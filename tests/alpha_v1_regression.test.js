import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { validateSaveData } from '../src/persistence/SaveValidator.js';
import { GameState } from '../src/gameplay/GameState.js';
import { GameplayEvents } from '../src/gameplay/GameplayEvents.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { GarageManager } from '../src/vehicles/GarageManager.js';
import { VehicleFuel } from '../src/vehicles/FuelManager.js';

test('V0.12 and V0.13 save fixtures migrate cleanly to V1.0 Alpha with safe defaults', () => {
  const v012Save = {
    schemaVersion: 1,
    gameVersion: '0.12.0',
    saveId: 'v012-fixture',
    slotId: 'slot-1',
    world: { activeMapId: 'shaheb-bazar' },
    player: { position: { x: 10, y: 0.05, z: 12 }, yaw: 0.5, isDriving: false },
    economy: { money: 720, totalEarnings: 220, totalSpent: 0 },
    inventory: { items: { water: 1 }, ownedItems: [] },
    progression: { experience: 50, level: 1, unlockedActivities: [] },
    campaign: { completedMissionIds: ['M01'] },
  };
  const res12 = validateSaveData(v012Save);
  assert.equal(res12.ok, true);
  assert.equal(res12.data.world.activeMapId, 'shaheb-bazar');
  assert.equal(res12.data.worldState.dayCount, 1);
  assert.equal(res12.data.worldState.weatherId, 'CLEAR');
  assert.deepEqual(res12.data.garage.ownedVehicles, []);
  assert.deepEqual(res12.data.discoveredLandmarks, []);
  assert.deepEqual(res12.data.achievements, []);

  const v013Save = {
    ...v012Save,
    gameVersion: '0.13.0',
    saveId: 'v013-fixture',
    world: { activeMapId: 'rajshahi-expanded' },
    player: { position: { x: 620, y: 0.05, z: -418 }, yaw: 1.1, isDriving: false },
  };
  const res13 = validateSaveData(v013Save);
  assert.equal(res13.ok, true);
  assert.equal(res13.data.world.activeMapId, 'rajshahi-expanded');
  assert.equal(res13.data.player.position.x, 620);
});

test('GarageManager provides emergency fuel recovery at ৳0 and prevents vehicle duplication', async () => {
  const gs = new GameState();
  const events = new GameplayEvents();
  const eco = new EconomyManager(gs, events);
  eco.spendMoney(500, 'drain_to_zero');
  assert.equal(eco.getBalance(), 0);

  const liveVeh = {
    id: 'owned_auto_1',
    config: { id: 'auto-rickshaw', name: 'Electric Auto-Rickshaw' },
    fuel: new VehicleFuel({ id: 'auto-rickshaw' }),
    condition: { currentCondition: 90 },
    position: { set() {} },
    velocity: { set() {} },
    syncTransform() {},
  };
  liveVeh.fuel.current = 0;

  const gm = new GarageManager({
    gameState: gs,
    economy: eco,
    vehicleManager: { vehicles: [liveVeh] },
    interactions: { register() {}, unregister() {} },
    events,
  });

  // Emergency reserve succeeds even at ৳0 balance
  const refuel = gm.refuelVehicle(liveVeh);
  assert.equal(refuel.ok, true);
  assert.equal(refuel.emergency, true);
  assert.equal(liveVeh.fuel.getPercent(), 20);
  assert.equal(eco.getBalance(), 0);

  // Summoning owned vehicle twice reuses live instance without duplicating vehicle array
  gs.garage.ownedVehicles.push({ id: 'owned_auto_1', category: 'auto-rickshaw', name: 'Electric Auto-Rickshaw', condition: 90, fuel: 20 });
  await gm.summonVehicle('owned_auto_1', { x: 18, z: 22 });
  await gm.summonVehicle('owned_auto_1', { x: 18, z: 22 });
  assert.equal(gm.vehicleManager.vehicles.length, 1);
});

test('Production entrypoint gates window.__PADMA__ behind import.meta.env.DEV', () => {
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /if\s*\(\s*import\.meta\.env\.DEV\s*\)\s*\{\s*window\.__PADMA__\s*=\s*game/);
  assert.match(mainSrc, /hasWebGL/);
});
