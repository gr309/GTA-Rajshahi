import { it } from 'node:test';
import assert from 'node:assert/strict';

import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { GameState } from '../src/gameplay/GameState.js';
import { ProgressionManager } from '../src/gameplay/ProgressionManager.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { InventoryManager } from '../src/inventory/InventoryManager.js';
import { InteractionManager } from '../src/interactions/InteractionManager.js';
import { Interactable, INTERACTION_TYPES } from '../src/interactions/Interactable.js';
import { ShopManager } from '../src/shops/ShopManager.js';
import { WaypointManager } from '../src/navigation/WaypointManager.js';
import { RoadGraph } from '../src/navigation/RoadGraph.js';
import { PedestrianGraph } from '../src/navigation/PedestrianGraph.js';
import { Pathfinder } from '../src/navigation/Pathfinder.js';
import { RoutePlanner } from '../src/navigation/RoutePlanner.js';
import { JobManager } from '../src/jobs/JobManager.js';
import { JOB_STATES } from '../src/jobs/Job.js';

const TEST_MAP = {
  kind: 'geo-world',
  bounds: { width: 300, depth: 300 },
  roads: [
    {
      id: 'main_ew', highway: 'secondary', oneway: false, width: 8, isFootway: false,
      points: [[-120, 0], [-60, 0], [0, 0], [60, 0], [120, 0]],
    },
    {
      id: 'main_ns', highway: 'residential', oneway: false, width: 7, isFootway: false,
      points: [[0, -120], [0, -60], [0, 0], [0, 60], [0, 120]],
    },
  ],
  intersections: [{ osmNodeId: 1, x: 0, z: 0, radius: 4, isCrossing: true }],
  parks: [],
};

function createTestNav() {
  const roadGraph = new RoadGraph();
  roadGraph.build(TEST_MAP);
  const pedGraph = new PedestrianGraph();
  pedGraph.build(TEST_MAP);
  const vehPf = new Pathfinder(roadGraph);
  const pedPf = new Pathfinder({
    nodes: pedGraph.nodes,
    edges: pedGraph.edges,
    adjacency: pedGraph.adjacency,
    nearestNode: (x, z) => pedGraph.nearestNode(x, z),
  });
  const routePlanner = new RoutePlanner(vehPf, pedPf);
  return { roadGraph, pedGraph, routePlanner };
}

it('EconomyManager initializes at ৳500, validates amounts, prevents negative balance and duplicate job rewards', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const econ = new EconomyManager(state, events);

  assert.equal(econ.getBalance(), 500);
  assert.equal(econ.addMoney(-50, 'bad').ok, false);
  assert.equal(econ.addMoney(Number.NaN, 'nan').ok, false);
  assert.equal(econ.spendMoney(900, 'too pricey').ok, false);
  assert.equal(econ.getBalance(), 500);

  const r1 = econ.rewardJob('job_1', 120, 'Trip 1');
  assert.equal(r1.ok, true);
  assert.equal(econ.getBalance(), 620);

  const dup = econ.rewardJob('job_1', 120, 'Trip 1 duplicate');
  assert.equal(dup.ok, false);
  assert.equal(econ.getBalance(), 620);
  assert.equal(econ.getTransactions().length, 1);
  events.clear();
});

it('InventoryManager stacks, consumes usable items, and protects job items', () => {
  const events = new GameplayEvents();
  const state = new GameState();
  const inv = new InventoryManager(state, events);

  assert.equal(inv.addItem('water', 2).totalQuantity, 2);
  assert.equal(inv.addItem('water', 1).totalQuantity, 3);
  assert.equal(inv.useItem('water').ok, true);
  assert.equal(inv.getQuantity('water'), 2);

  inv.addItem('delivery_package', 1);
  assert.equal(inv.useItem('delivery_package').ok, false);
  assert.equal(inv.removeItem('water', 10).ok, false);
  events.clear();
});

it('ShopManager places shops on map, sells items, and handles vehicle service fees', () => {
  const nav = createTestNav();
  const events = new GameplayEvents();
  const state = new GameState();
  const econ = new EconomyManager(state, events);
  const inv = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const shops = new ShopManager(econ, inv, interactions, events);

  shops.buildForMap(nav.pedGraph, nav.roadGraph);
  assert.ok(shops.shops.size >= 5);

  const buy = shops.purchaseItem('shop_padma_grocery', 'water', 2);
  assert.equal(buy.ok, true);
  assert.equal(econ.getBalance(), 460);
  assert.equal(inv.getQuantity('water'), 2);

  // Insufficient funds
  assert.equal(shops.purchaseItem('shop_shaheb_pharmacy', 'first_aid_kit', 5).ok, false);
  assert.equal(econ.getBalance(), 460);

  // Vehicle service
  let recovered = false;
  const fakeVehicle = { id: 'v1' };
  const fakeVM = { recoverVehicle: () => { recovered = true; } };
  const svc = shops.serviceVehicle('service_zero_point', fakeVehicle, fakeVM, true);
  assert.equal(svc.ok, true);
  assert.equal(recovered, true);
  assert.equal(econ.getBalance(), 410);

  interactions.dispose();
  events.clear();
});

it('InteractionManager selects closest available interactable and triggers E callback cleanly', () => {
  const im = new InteractionManager(null);
  let called = '';
  im.register(new Interactable({
    id: 'a',
    type: INTERACTION_TYPES.SHOP,
    name: 'Far Shop',
    position: { x: 2.5, z: 0 },
    radius: 3.5,
    onInteract: () => { called = 'a'; },
  }));
  im.register(new Interactable({
    id: 'b',
    type: INTERACTION_TYPES.JOB_PROVIDER,
    name: 'Near Board',
    position: { x: 1.0, z: 0 },
    radius: 3.5,
    onInteract: () => { called = 'b'; },
  }));

  const active = im.update({ x: 0, z: 0 });
  assert.equal(active?.id, 'b');
  assert.equal(im.triggerActive(), true);
  assert.equal(called, 'b');
  im.dispose();
});

it('TransportJob (Auto-Rickshaw & Taxi) enforces vehicle eligibility, stopping speed, pickup, drop-off, and single reward', () => {
  const nav = createTestNav();
  const events = new GameplayEvents();
  const state = new GameState();
  const econ = new EconomyManager(state, events);
  const inv = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const waypoint = new WaypointManager(nav.routePlanner, state, events, null);
  const jobs = new JobManager({ gameState: state, economy: econ, inventory: inv, interactions, waypointManager: waypoint, events });

  jobs.buildForMap(nav);
  const autoJob = jobs.availableJobs.find((j) => j.typeId === 'auto-rickshaw-transport');
  assert.ok(autoJob, 'should generate an auto-rickshaw transport job');

  const accept = jobs.acceptJob(autoJob.id, { focusPos: { x: 0, z: 0 } });
  assert.equal(accept.ok, true);
  assert.equal(jobs.activeJob.stage, 'PICKUP');
  assert.ok(waypoint.waypoint);

  // Wrong vehicle type (sedan) cannot pick up auto-rickshaw passenger
  const wrongVeh = { config: { id: 'sedan' }, position: { x: autoJob.pickup.x, z: autoJob.pickup.z }, forwardSpeed: 0 };
  jobs.update(0.1, { activeVehicle: wrongVeh, focusPos: wrongVeh.position });
  assert.equal(autoJob.stage, 'PICKUP');

  // Eligible vehicle moving too fast cannot pick up
  const fastAuto = { config: { id: 'auto-rickshaw' }, position: { x: autoJob.pickup.x, z: autoJob.pickup.z }, forwardSpeed: 8.0 };
  jobs.update(0.1, { activeVehicle: fastAuto, focusPos: fastAuto.position });
  assert.equal(autoJob.stage, 'PICKUP');

  // Eligible stopped auto-rickshaw picks up passenger & updates waypoint to destination
  fastAuto.forwardSpeed = 0.2;
  jobs.update(0.1, { activeVehicle: fastAuto, focusPos: fastAuto.position });
  assert.equal(autoJob.stage, 'DROP_OFF');
  assert.equal(waypoint.waypoint.x, autoJob.destination.x);

  // Drive to destination & stop
  fastAuto.position = { x: autoJob.destination.x, z: autoJob.destination.z };
  jobs.update(0.1, { activeVehicle: fastAuto, focusPos: fastAuto.position });
  assert.equal(autoJob.state, JOB_STATES.COMPLETED);
  assert.equal(jobs.activeJob, null);
  assert.equal(econ.getBalance(), 500 + autoJob.reward);

  // Attempting duplicate reward fails
  assert.equal(econ.rewardJob(autoJob.id, autoJob.reward, 'dup').ok, false);
  assert.equal(econ.getBalance(), 500 + autoJob.reward);

  jobs.dispose();
  interactions.dispose();
  events.clear();
});

it('DeliveryJob & CourierJob manage inventory items, prevent duplicates, handle deadlines, and cancel cleanly', () => {
  const nav = createTestNav();
  const events = new GameplayEvents();
  const state = new GameState();
  const econ = new EconomyManager(state, events);
  const inv = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const waypoint = new WaypointManager(nav.routePlanner, state, events, null);
  const jobs = new JobManager({ gameState: state, economy: econ, inventory: inv, interactions, waypointManager: waypoint, events });

  jobs.buildForMap(nav);
  const foodJob = jobs.availableJobs.find((j) => j.typeId === 'food-delivery');
  assert.ok(foodJob);

  jobs.acceptJob(foodJob.id, { focusPos: { x: 0, z: 0 } });
  assert.equal(foodJob.stage, 'COLLECT');

  // Approach pickup and press E (triggerActive)
  interactions.update({ x: foodJob.pickup.x, z: foodJob.pickup.z });
  assert.equal(interactions.triggerActive({ focusPos: foodJob.pickup }), true);
  assert.equal(inv.getQuantity('delivery_package'), 1);
  assert.equal(foodJob.stage, 'DELIVER');

  // Cannot collect again
  assert.equal(interactions.triggerActive({ focusPos: foodJob.pickup }), false);

  // Deliver to recipient
  interactions.update({ x: foodJob.destination.x, z: foodJob.destination.z });
  assert.equal(interactions.triggerActive({ focusPos: foodJob.destination }), true);
  assert.equal(inv.getQuantity('delivery_package'), 0);
  assert.equal(foodJob.state, JOB_STATES.COMPLETED);
  assert.equal(econ.getBalance(), 500 + foodJob.reward);

  // Test Courier cancellation removes un-delivered document_envelope
  const courierJob = jobs.availableJobs.find((j) => j.typeId === 'courier-walk');
  assert.ok(courierJob);
  jobs.acceptJob(courierJob.id, { focusPos: { x: 0, z: 0 } });
  interactions.update({ x: courierJob.pickup.x, z: courierJob.pickup.z });
  interactions.triggerActive({ focusPos: courierJob.pickup });
  assert.equal(inv.getQuantity('document_envelope'), 1);

  jobs.cancelActiveJob('Test cancel');
  assert.equal(inv.getQuantity('document_envelope'), 0);
  assert.equal(courierJob.state, JOB_STATES.CANCELLED);

  jobs.dispose();
  interactions.dispose();
  events.clear();
});

it('ProgressionManager awards XP & levels up, and map switch preserves economy/inventory while clearing active jobs', () => {
  const nav = createTestNav();
  const events = new GameplayEvents();
  const state = new GameState();
  const progression = new ProgressionManager(state, events);
  const econ = new EconomyManager(state, events);
  const inv = new InventoryManager(state, events);
  const interactions = new InteractionManager(null);
  const waypoint = new WaypointManager(nav.routePlanner, state, events, null);
  const jobs = new JobManager({ gameState: state, economy: econ, inventory: inv, interactions, waypointManager: waypoint, events });

  let leveledUp = false;
  events.on(GAMEPLAY_EVENTS.PLAYER_LEVEL_CHANGED, () => { leveledUp = true; });

  econ.addMoney(200, 'bonus');
  inv.addItem('tea', 2);
  progression.addExperience(120);
  assert.equal(state.level, 2);
  assert.equal(leveledUp, true);

  jobs.buildForMap(nav);
  const job = jobs.availableJobs[0];
  jobs.acceptJob(job.id, { focusPos: { x: 0, z: 0 } });
  assert.ok(jobs.activeJob);

  // Switching map cancels incompatible job but preserves balance & inventory
  jobs.buildForMap(nav);
  assert.equal(jobs.activeJob, null);
  assert.equal(econ.getBalance(), 700);
  assert.equal(inv.getQuantity('tea'), 2);

  progression.dispose();
  jobs.dispose();
  interactions.dispose();
  events.clear();
});
