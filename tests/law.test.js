import { it } from 'node:test';
import assert from 'node:assert/strict';

import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { GameState } from '../src/gameplay/GameState.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { ProgressionManager } from '../src/gameplay/ProgressionManager.js';
import { InventoryManager } from '../src/inventory/InventoryManager.js';
import { InteractionManager } from '../src/interactions/InteractionManager.js';
import { WaypointManager } from '../src/navigation/WaypointManager.js';
import { RoadGraph } from '../src/navigation/RoadGraph.js';
import { PedestrianGraph } from '../src/navigation/PedestrianGraph.js';
import { Pathfinder } from '../src/navigation/Pathfinder.js';
import { RoutePlanner } from '../src/navigation/RoutePlanner.js';
import { JobManager } from '../src/jobs/JobManager.js';
import { MissionRegistry } from '../src/missions/MissionRegistry.js';
import { MissionManager } from '../src/missions/MissionManager.js';
import { MISSION_STATES } from '../src/missions/MissionState.js';
import { WantedManager } from '../src/law/WantedManager.js';
import { CrimeManager } from '../src/law/CrimeManager.js';
import { WitnessManager } from '../src/law/WitnessManager.js';
import { ArrestManager } from '../src/police/ArrestManager.js';
import { PoliceManager } from '../src/police/PoliceManager.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';

const TEST_MAP = {
  kind: 'geo-world',
  bounds: { width: 300, depth: 300 },
  roads: [
    { id: 'ew', highway: 'secondary', oneway: false, width: 8, isFootway: false, points: [[-120, 0], [-60, 0], [0, 0], [60, 0], [120, 0]] },
    { id: 'ns', highway: 'residential', oneway: false, width: 7, isFootway: false, points: [[0, -120], [0, -60], [0, 0], [0, 60], [0, 120]] },
  ],
  intersections: [{ osmNodeId: 1, x: 0, z: 0, radius: 4, isCrossing: true }],
  parks: [],
};

function createLawHarness() {
  const roadGraph = new RoadGraph();
  roadGraph.build(TEST_MAP);
  const pedGraph = new PedestrianGraph();
  pedGraph.build(TEST_MAP);
  const routePlanner = new RoutePlanner(
    new Pathfinder(roadGraph),
    new Pathfinder({
      nodes: pedGraph.nodes,
      edges: pedGraph.edges,
      adjacency: pedGraph.adjacency,
      nearestNode: (x, z) => pedGraph.nearestNode(x, z),
    })
  );
  const nav = { roadGraph, pedGraph, routePlanner };

  const events = new GameplayEvents();
  const state = new GameState();
  const economy = new EconomyManager(state, events);
  const progression = new ProgressionManager(state, events);
  const inventory = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const waypoint = new WaypointManager(routePlanner, state, events, null);
  const physics = new PhysicsWorld();

  const wanted = new WantedManager(state, events);
  const crime = new CrimeManager(state, events, wanted);
  const witness = new WitnessManager(crime, events, physics);
  const arrest = new ArrestManager({ gameState: state, events, economy, wanted });
  const police = new PoliceManager({
    scene: null,
    physics,
    wanted,
    crime,
    witness,
    arrest,
    interactions,
    events,
  });

  police.buildForMap('shaheb-bazar', nav);
  return { nav, events, state, economy, progression, inventory, interactions, waypoint, physics, wanted, crime, witness, arrest, police };
}

it('CrimeManager filters low-speed contacts and deduplicates repeated offences via cooldown', () => {
  const h = createLawHarness();

  // Low-speed contact ignored
  assert.equal(h.crime.reportOffence('VEHICLE_COLLISION', { x: 0, z: 0 }, { speedMs: 2.0 }), null);

  // Significant collision registered once, then blocked during cooldown
  const inc1 = h.crime.reportOffence('VEHICLE_COLLISION', { x: 0, z: 0 }, { speedMs: 8.0, targetId: 'car1', immediate: true });
  assert.ok(inc1);
  assert.equal(h.wanted.wantedLevel, 1);

  const dup = h.crime.reportOffence('VEHICLE_COLLISION', { x: 0, z: 0 }, { speedMs: 8.0, targetId: 'car1', immediate: true });
  assert.equal(dup, null);

  h.police.dispose();
  h.witness.dispose();
  h.events.clear();
});

it('WitnessManager checks visibility & reports offences after configured delay', () => {
  const h = createLawHarness();

  const fakeNpc = { id: 'npc_w1', position: { x: 4, z: 4 }, state: 'WALKING', witnessState: 'NORMAL' };
  h.witness.setEntityRefs([{ npc: fakeNpc }], []);

  // Occlude line of sight with a building box between (4,4) and (20,4)
  h.physics.addStaticBox('wall', 10, 0, 0, 14, 8, 10, { blocksCamera: true });
  h.crime.reportOffence('RECKLESS_DRIVING', { x: 20, z: 4 });
  assert.equal(h.witness.pendingReports.length, 0);

  // Clear line of sight at (6, 4) -> witnessed and reported after 1.5s
  h.crime.reportOffence('RECKLESS_DRIVING', { x: 6, z: 4 }, { targetId: 'clear_test' });
  assert.equal(h.witness.pendingReports.length, 1);
  h.witness.update(1.6);
  assert.equal(h.wanted.wantedLevel, 1);

  h.police.dispose();
  h.witness.dispose();
  h.events.clear();
});

it('WantedManager scales 0..5 stars, transitions to SEARCHING on contact lost, and decays on cooldown', () => {
  const h = createLawHarness();

  assert.equal(WantedManager.levelFromPoints(0), 0);
  assert.equal(WantedManager.levelFromPoints(10), 1);
  assert.equal(WantedManager.levelFromPoints(30), 2);
  assert.equal(WantedManager.levelFromPoints(60), 3);
  assert.equal(WantedManager.levelFromPoints(100), 4);
  assert.equal(WantedManager.levelFromPoints(150), 5);

  h.wanted.setWantedLevel(2);
  assert.equal(h.wanted.wantedLevel, 2);
  assert.equal(h.wanted.responseState, 'PURSUIT');

  h.wanted.reportContactLost();
  assert.equal(h.wanted.responseState, 'SEARCHING');

  // Cooldown reduces level cleanly
  h.wanted.update(17);
  assert.equal(h.wanted.wantedLevel, 1);

  h.police.dispose();
  h.witness.dispose();
  h.events.clear();
});

it('PoliceManager spawns patrols, dispatches pursuit units per level cap, creates & cleans up roadblocks', () => {
  const h = createLawHarness();

  // Ambient patrols: 1 patrol car + 2 foot officers = 3 units
  assert.equal(h.police.units.length, 3);

  h.wanted.setWantedLevel(3);
  h.police.update(0.1, { focusPos: { x: 0, z: 0 }, playerSpeedMs: 0, allVehicles: [], npcEntries: [] });
  assert.ok(h.police.units.length >= 3);
  assert.ok(h.police.roadblocks.roadblocks.length > 0);
  const collidersWithRb = h.physics.staticColliders.length;

  // Clearing wanted removes roadblocks and their colliders
  h.wanted.clearWanted('Test clear');
  h.police.update(0.1, { focusPos: { x: 0, z: 0 }, playerSpeedMs: 0, allVehicles: [], npcEntries: [] });
  assert.equal(h.police.roadblocks.roadblocks.length, 0);
  assert.ok(h.physics.staticColliders.length < collidersWithRb);

  h.police.dispose();
  h.witness.dispose();
  h.events.clear();
});

it('ArrestManager handles warning, surrender, affordable fine (no negative balance), duplicate arrest guard, and job/mission failOnArrest', () => {
  const h = createLawHarness();
  const jobs = new JobManager({
    gameState: h.state,
    economy: h.economy,
    inventory: h.inventory,
    interactions: h.interactions,
    waypointManager: h.waypoint,
    events: h.events,
  });
  jobs.buildForMap(h.nav);
  const job = jobs.availableJobs[0];
  jobs.acceptJob(job.id, { focusPos: { x: 0, z: 0 } });
  assert.ok(jobs.activeJob);

  const mReg = new MissionRegistry();
  mReg.registerAll([{
    id: 'P02',
    chapterId: 'police-side',
    title: 'Under Pressure',
    description: 'Test',
    giver: 'hasan',
    prerequisites: [],
    failOnArrest: true,
    objectives: [{ id: 'o1', type: 'WAIT', description: 'Wait', durationSec: 100 }],
  }]);
  const missions = new MissionManager({
    registry: mReg,
    gameState: h.state,
    events: h.events,
    economy: h.economy,
    progression: h.progression,
    inventory: h.inventory,
    interactions: h.interactions,
    waypointManager: h.waypoint,
    storyCharacters: null,
    dialogueManager: null,
  });
  missions.startMission('P02');

  // Set player money to ৳100 and wanted level 3 (fine ৳300 -> caps to ৳100, never negative)
  h.economy.spendMoney(400, 'test drain');
  assert.equal(h.economy.getBalance(), 100);
  h.wanted.setWantedLevel(3);

  assert.equal(h.arrest.surrender(), true);
  // Duplicate arrest blocked
  assert.equal(h.arrest.executeArrest('dup'), false);

  assert.equal(h.economy.getBalance(), 0);
  assert.equal(h.state.law.arrestCount, 1);
  assert.equal(h.state.law.totalFinesPaid, 100);
  assert.equal(jobs.activeJob, null);
  assert.equal(missions.missions.get('P02').state, MISSION_STATES.FAILED);

  h.arrest.completeRelease();
  // Map switch cleans police units & preserves arrestCount
  h.police.buildForMap('padma-para', h.nav);
  assert.equal(h.state.law.arrestCount, 1);
  assert.equal(h.police.units.length, 3);

  missions.dispose();
  jobs.dispose();
  h.police.dispose();
  h.witness.dispose();
  h.events.clear();
});
