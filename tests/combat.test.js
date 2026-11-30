import { it } from 'node:test';
import assert from 'node:assert/strict';

import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { GameState } from '../src/gameplay/GameState.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { InventoryManager } from '../src/inventory/InventoryManager.js';
import { InteractionManager } from '../src/interactions/InteractionManager.js';
import { WaypointManager } from '../src/navigation/WaypointManager.js';
import { HealthComponent } from '../src/health/HealthComponent.js';
import { StaminaManager } from '../src/health/StaminaManager.js';
import { DamageManager } from '../src/health/DamageManager.js';
import { EquipmentManager } from '../src/combat/EquipmentManager.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { HitDetection } from '../src/combat/HitDetection.js';
import { HostileNPCController } from '../src/npc/HostileNPCController.js';
import { VehicleCondition, VEHICLE_CONDITION_STATES } from '../src/vehicles/VehicleCondition.js';
import { VehicleRepairManager } from '../src/vehicles/VehicleRepairManager.js';
import { MedicalServiceManager } from '../src/services/MedicalServiceManager.js';
import { PlayerLifecycle, PLAYER_LIFECYCLE_STATES } from '../src/gameplay/PlayerLifecycle.js';
import { RespawnManager } from '../src/gameplay/RespawnManager.js';
import { WantedManager } from '../src/law/WantedManager.js';
import { CrimeManager } from '../src/law/CrimeManager.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';

it('HealthComponent enforces 0..max bounds, invulnerability, healing, and incapacitation events', () => {
  const events = new GameplayEvents();
  const h = new HealthComponent({ entityId: 'p', maxHealth: 100, events, isPlayer: true });
  let incap = false;
  events.on(GAMEPLAY_EVENTS.ENTITY_INCAPACITATED, () => { incap = true; });

  assert.equal(h.currentHealth, 100);
  h.applyDamage(35, 'test', 'MELEE');
  assert.equal(h.currentHealth, 65);
  assert.equal(h.heal(50), 35);
  assert.equal(h.currentHealth, 100);

  h.setInvulnerable(2.0);
  assert.equal(h.applyDamage(50, 'test', 'MELEE'), 0);
  h.update(2.5);
  assert.equal(h.applyDamage(120, 'test', 'MELEE'), 100);
  assert.equal(h.currentHealth, 0);
  assert.equal(h.isAlive, false);
  assert.equal(incap, true);
  events.clear();
});

it('StaminaManager drains on sprint/jump, locks sprint at 0 until recovered, and restores on rest', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const st = new StaminaManager(state, events);

  st.consume(100);
  assert.equal(st.stamina, 0);
  assert.equal(st.canSprint(), false);

  st.update(0.5, false); // +7.5 stamina (< 15 threshold)
  assert.equal(st.canSprint(), false);
  st.update(0.6, false); // >= 15
  assert.equal(st.canSprint(), true);
  events.clear();
});

it('DamageManager ignores ordinary jumps, applies fall damage above threshold, and deduplicates collision cooldowns', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const dm = new DamageManager(state, events);
  const hp = new HealthComponent({ entityId: 'player', maxHealth: 100, events, isPlayer: true });

  // Ordinary jump (~7.4 m/s) -> 0 damage
  assert.equal(dm.applyFallDamage(hp, 7.4), null);
  assert.equal(hp.currentHealth, 100);

  // Heavy fall (16 m/s) -> >0 damage
  assert.ok(dm.applyFallDamage(hp, 16.0));
  assert.ok(hp.currentHealth < 100);

  // Duplicate collision within cooldown ignored
  const before = hp.currentHealth;
  assert.ok(dm.applyDamage({ sourceId: 'car', targetHealth: hp, category: 'VEHICLE_IMPACT', amount: 15, cooldownSec: 0.8 }));
  assert.equal(dm.applyDamage({ sourceId: 'car', targetHealth: hp, category: 'VEHICLE_IMPACT', amount: 15, cooldownSec: 0.8 }), null);
  assert.equal(hp.currentHealth, before - 15);
  events.clear();
});

it('EquipmentManager, HitDetection occlusion, CombatManager, HostileNPCController, and Crime escalation work together', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const physics = new PhysicsWorld();
  const dm = new DamageManager(state, events);
  const st = new StaminaManager(state, events);
  const eq = new EquipmentManager(state, events);
  const wanted = new WantedManager(state, events);
  const crime = new CrimeManager(state, events, wanted);
  const combat = new CombatManager({ scene: null, physics, events, damageManager: dm, staminaManager: st, equipmentManager: eq, crimeManager: crime });
  const hostiles = new HostileNPCController({ scene: null, events, damageManager: dm });

  // Occlusion check: wall between player (0,0) and target (0,5) blocks hit
  physics.addStaticBox('wall', -2, 0, 2, 2, 6, 3, { blocksCamera: true });
  const target = hostiles.spawnTrainingTarget(0, 5);
  eq.equip('paint_blaster');
  const blockedRes = combat.performPlayerAttack({ x: 0, z: 0 }, { x: 0, z: 1 }, hostiles.entities);
  assert.equal(blockedRes.hit, false);
  assert.equal(target.health.currentHealth, 50);

  // Clear target without wall -> hit succeeds, ammo decreases, reload restores clip
  const targetClear = hostiles.spawnTrainingTarget(0, -5);
  combat.cooldownTimer = 0;
  const hitRes = combat.performPlayerAttack({ x: 0, z: 0 }, { x: 0, z: -1 }, hostiles.entities);
  assert.equal(hitRes.hit, true);
  assert.ok(targetClear.health.currentHealth < 50);
  assert.equal(eq.getAmmoState('paint_blaster').clip, 10);

  assert.equal(eq.startReload(), true);
  eq.update(1.5);
  assert.equal(eq.getAmmoState('paint_blaster').clip, 12);

  // Protected target attack triggers CrimeManager wanted points
  const civHealth = new HealthComponent({ entityId: 'civ1', maxHealth: 100, events });
  const civTarget = { id: 'civ1', position: { x: 1.5, z: 0 }, radius: 0.4, health: civHealth, isProtected: true };
  eq.equip('unarmed');
  combat.cooldownTimer = 0;
  combat.performPlayerAttack({ x: 0, z: 0 }, { x: 1, z: 0 }, [civTarget]);
  assert.ok(wanted.wantedLevel >= 1);

  hostiles.dispose();
  combat.dispose();
  events.clear();
});

it('VehicleCondition, VehicleRepairManager, MedicalServiceManager, PlayerLifecycle, and RespawnManager complete full defeat-to-respawn loop', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const econ = new EconomyManager(state, events);
  const inv = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const waypoint = new WaypointManager(null, state, events, null);
  const wanted = new WantedManager(state, events);
  const hp = new HealthComponent({ entityId: 'player', maxHealth: 100, events, isPlayer: true });
  const st = new StaminaManager(state, events);
  const repair = new VehicleRepairManager(econ, state, events);
  const med = new MedicalServiceManager({ economy: econ, inventory: inv, interactions, gameState: state, events, playerHealth: hp, stamina: st });
  const lifecycle = new PlayerLifecycle(hp, state, events);
  const respawn = new RespawnManager({ gameState: state, events, economy: econ, playerHealth: hp, stamina: st, lifecycle, wantedManager: wanted, waypointManager: waypoint });

  // Vehicle condition damage -> DISABLED -> Repair
  const fakeVeh = { id: 'v1', config: { name: 'Sedan' }, condition: new VehicleCondition('v1') };
  fakeVeh.condition.applyDamage(100);
  assert.equal(fakeVeh.condition.status, VEHICLE_CONDITION_STATES.DISABLED);
  assert.equal(fakeVeh.condition.getPerformanceScale(), 0);
  const rep = repair.repairVehicle(fakeVeh, null);
  assert.equal(rep.ok, true);
  assert.equal(fakeVeh.condition.currentCondition, 100);

  // Medical consumable
  hp.applyDamage(40, 'test', 'SCRIPTED');
  inv.addItem('first_aid_kit', 1);
  const useRes = med.useConsumable('first_aid_kit');
  assert.equal(useRes.ok, true);
  assert.equal(hp.currentHealth, 100);

  // Defeat -> Respawn (affordable medical fee even when low on money)
  econ.spendMoney(econ.getBalance() - 40, 'drain to 40');
  wanted.setWantedLevel(2);
  hp.applyDamage(150, 'enemy', 'MELEE');
  assert.equal(lifecycle.lifecycleState, PLAYER_LIFECYCLE_STATES.DEFEATED);

  const rSummary = respawn.respawnAtClinic({ x: -24, z: 22 });
  assert.equal(rSummary.paidFee, 40);
  assert.equal(econ.getBalance(), 0);
  assert.equal(hp.currentHealth, 100);
  assert.equal(wanted.wantedLevel, 0);
  assert.equal(lifecycle.lifecycleState, PLAYER_LIFECYCLE_STATES.ALIVE);
  // Respawn invulnerability active
  assert.equal(hp.applyDamage(30, 'spawn_camp', 'MELEE'), 0);

  lifecycle.dispose();
  interactions.dispose();
  events.clear();
});
