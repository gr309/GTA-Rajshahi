import { it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { GameplayEvents, GAMEPLAY_EVENTS } from '../src/gameplay/GameplayEvents.js';
import { GameState } from '../src/gameplay/GameState.js';
import { ProgressionManager } from '../src/gameplay/ProgressionManager.js';
import { EconomyManager } from '../src/economy/EconomyManager.js';
import { InventoryManager } from '../src/inventory/InventoryManager.js';
import { InteractionManager } from '../src/interactions/InteractionManager.js';
import { ShopManager } from '../src/shops/ShopManager.js';
import { WaypointManager } from '../src/navigation/WaypointManager.js';
import { RoadGraph } from '../src/navigation/RoadGraph.js';
import { PedestrianGraph } from '../src/navigation/PedestrianGraph.js';
import { Pathfinder } from '../src/navigation/Pathfinder.js';
import { RoutePlanner } from '../src/navigation/RoutePlanner.js';
import { JobManager } from '../src/jobs/JobManager.js';
import { DialogueRegistry } from '../src/dialogue/DialogueRegistry.js';
import { DialogueManager } from '../src/dialogue/DialogueManager.js';
import { StoryCharacterManager } from '../src/npc/StoryCharacterManager.js';
import { MissionRegistry } from '../src/missions/MissionRegistry.js';
import { MissionManager } from '../src/missions/MissionManager.js';
import { CampaignManager } from '../src/campaign/CampaignManager.js';
import { MISSION_STATES } from '../src/missions/MissionState.js';

const ROOT = process.cwd();
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const CHAPTER_01 = loadJson('public/gameplay/campaign/chapter-01.json');
const CHARACTERS = loadJson('public/gameplay/characters/characters.json');
const DIALOGUES = loadJson('public/gameplay/dialogues/chapter-01-dialogues.json');
const MISSIONS = loadJson('public/gameplay/missions/chapter-01-missions.json');

const STUB_MAP = {
  kind: 'geo-world',
  bounds: { width: 300, depth: 300 },
  roads: [
    { id: 'ew', highway: 'secondary', oneway: false, width: 8, isFootway: false, points: [[-100, 0], [0, 0], [100, 0]] },
    { id: 'ns', highway: 'residential', oneway: false, width: 7, isFootway: false, points: [[0, -100], [0, 0], [0, 100]] },
  ],
  intersections: [{ osmNodeId: 1, x: 0, z: 0, radius: 4, isCrossing: true }],
  parks: [],
};

function setupCampaignHarness() {
  const roadGraph = new RoadGraph();
  roadGraph.build(STUB_MAP);
  const pedGraph = new PedestrianGraph();
  pedGraph.build(STUB_MAP);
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
  const gameState = new GameState();
  const progression = new ProgressionManager(gameState, events);
  const economy = new EconomyManager(gameState, events);
  const inventory = new InventoryManager(gameState, events);
  const interactions = new InteractionManager(null);
  const waypointManager = new WaypointManager(routePlanner, gameState, events, null);
  const shops = new ShopManager(economy, inventory, interactions, events);
  const jobs = new JobManager({ gameState, economy, inventory, interactions, waypointManager, events });

  const dialogueRegistry = new DialogueRegistry();
  dialogueRegistry.registerAll(DIALOGUES);
  const dialogueManager = new DialogueManager(dialogueRegistry, events);

  const storyCharacters = new StoryCharacterManager(null, interactions, events);
  storyCharacters.registerDefinitions(CHARACTERS);

  const missionRegistry = new MissionRegistry();
  missionRegistry.registerAll(MISSIONS);

  const campaignManager = new CampaignManager(gameState, events, progression);
  campaignManager.registerChapter(CHAPTER_01);

  const missionManager = new MissionManager({
    registry: missionRegistry,
    gameState,
    events,
    economy,
    progression,
    inventory,
    interactions,
    waypointManager,
    storyCharacters,
    dialogueManager,
  });

  shops.buildForMap(pedGraph, roadGraph);
  jobs.buildForMap(nav);
  storyCharacters.buildForMap(pedGraph);
  missionManager.buildForMap(nav);

  return {
    nav, events, gameState, progression, economy, inventory,
    interactions, waypointManager, shops, jobs,
    dialogueManager, storyCharacters, missionManager, campaignManager,
  };
}

it('Chapter 1 JSON definitions register 10 missions, 5 story characters, and 6 dialogues', () => {
  assert.equal(MISSIONS.length, 10);
  assert.equal(CHARACTERS.length, 5);
  assert.equal(Object.keys(DIALOGUES).length, 6);
  assert.equal(CHAPTER_01.missionIds.length, 10);
});

it('MissionManager enforces prerequisites, blocks locked/completed missions, and supports dialogue branching', () => {
  const h = setupCampaignHarness();

  assert.equal(h.missionManager.missions.get('M01').state, MISSION_STATES.AVAILABLE);
  assert.equal(h.missionManager.missions.get('M02').state, MISSION_STATES.LOCKED);
  assert.equal(h.missionManager.startMission('M02').ok, false);

  // Start M01
  assert.equal(h.missionManager.startMission('M01').ok, true);
  // Reach location
  const leaf1 = h.missionManager.objectiveManager.activeLeaves[0];
  h.missionManager.update(0.1, { focusPos: leaf1.pos });
  assert.equal(h.missionManager.activeMission.objectiveIndex, 1);

  // Talk to Rafiq with branching dialogue ("What kind of work?" -> "Sounds good" -> Continue)
  assert.equal(h.missionManager.handleNpcInteraction('rafiq'), true);
  assert.equal(h.dialogueManager.isActive, true);
  h.dialogueManager.selectChoice(1); // "What kind of work?"
  h.dialogueManager.selectChoice(0); // "Sounds good. Count me in."
  h.dialogueManager.continue();       // finish leaf

  assert.equal(h.missionManager.missions.get('M01').state, MISSION_STATES.COMPLETED);
  assert.equal(h.missionManager.missions.get('M02').state, MISSION_STATES.AVAILABLE);
  assert.equal(h.gameState.experience, 20);
  // Cannot repeat completed story mission
  assert.equal(h.missionManager.startMission('M01').ok, false);

  h.missionManager.dispose();
  h.events.clear();
});

it('Timed mission fails cleanly on expiration, retries without reward exploit, and preserves history across map switch', () => {
  const h = setupCampaignHarness();

  // Unlock M05 directly in test state
  h.gameState.campaign.completedMissionIds.push('M01', 'M02', 'M03', 'M04');
  h.missionManager.refreshAvailability();
  assert.equal(h.missionManager.startMission('M05').ok, true);

  // Collect package then let timer expire
  h.missionManager.handleNpcInteraction('karim');
  const collectLeaf = h.missionManager.objectiveManager.activeLeaves[0];
  h.interactions.update(collectLeaf.pos);
  h.interactions.triggerActive();
  assert.equal(h.inventory.getQuantity('delivery_package'), 1);

  h.missionManager.update(130, {});
  assert.equal(h.missionManager.missions.get('M05').state, MISSION_STATES.FAILED);
  assert.equal(h.inventory.getQuantity('delivery_package'), 0);

  // Retry M05 and complete it
  assert.equal(h.missionManager.restartMission('M05').ok, true);
  h.missionManager.handleNpcInteraction('karim');
  const c2 = h.missionManager.objectiveManager.activeLeaves[0];
  h.interactions.update(c2.pos);
  h.interactions.triggerActive();
  const d2 = h.missionManager.objectiveManager.activeLeaves[0];
  h.interactions.update(d2.pos);
  h.interactions.triggerActive();

  assert.equal(h.missionManager.missions.get('M05').state, MISSION_STATES.COMPLETED);
  assert.equal(h.economy.getBalance(), 500 + 150);

  // Map switch preserves completed missions
  h.missionManager.buildForMap(h.nav);
  assert.equal(h.missionManager.missions.get('M05').state, MISSION_STATES.COMPLETED);

  h.missionManager.dispose();
  h.events.clear();
});

it('Full Chapter 1 playthrough (M01 to M10) unlocks & completes all 10 missions and triggers CHAPTER_COMPLETED', () => {
  const h = setupCampaignHarness();
  let chapterDone = false;
  h.events.on(GAMEPLAY_EVENTS.CHAPTER_COMPLETED, () => { chapterDone = true; });

  const completeActiveDialogue = () => {
    while (h.dialogueManager.isActive) {
      const node = h.dialogueManager.currentNode;
      if (node?.choices?.length) h.dialogueManager.selectChoice(0);
      else h.dialogueManager.continue();
    }
  };

  // M01
  h.missionManager.startMission('M01');
  h.missionManager.update(0.1, { focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  h.missionManager.handleNpcInteraction('rafiq');
  completeActiveDialogue();
  assert.equal(h.missionManager.missions.get('M01').state, MISSION_STATES.COMPLETED);

  // M02
  h.missionManager.startMission('M02');
  h.missionManager.update(0.1, { focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  const rick = { config: { id: 'auto-rickshaw' }, position: { x: 0, z: 0 } };
  h.events.emit(GAMEPLAY_EVENTS.VEHICLE_ENTERED, { vehicle: rick });
  h.missionManager.update(0.1, { activeVehicle: rick, focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  h.missionManager.update(0.1, { activeVehicle: rick, focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  h.missionManager.handleNpcInteraction('rafiq');
  assert.equal(h.missionManager.missions.get('M02').state, MISSION_STATES.COMPLETED);

  // M03
  h.missionManager.startMission('M03');
  h.events.emit(GAMEPLAY_EVENTS.JOB_COMPLETED, { job: { typeId: 'auto-rickshaw-transport' }, reward: 80 });
  h.missionManager.handleNpcInteraction('rafiq');
  assert.equal(h.missionManager.missions.get('M03').state, MISSION_STATES.COMPLETED);

  // M04
  h.missionManager.startMission('M04');
  h.missionManager.update(0.1, { focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  h.missionManager.handleNpcInteraction('karim');
  completeActiveDialogue();
  h.shops.purchaseItem('shop_padma_grocery', 'bread', 1);
  assert.equal(h.missionManager.missions.get('M04').state, MISSION_STATES.COMPLETED);

  // M05
  h.missionManager.startMission('M05');
  h.missionManager.handleNpcInteraction('karim');
  h.interactions.update(h.missionManager.objectiveManager.activeLeaves[0].pos);
  h.interactions.triggerActive();
  h.interactions.update(h.missionManager.objectiveManager.activeLeaves[0].pos);
  h.interactions.triggerActive();
  assert.equal(h.missionManager.missions.get('M05').state, MISSION_STATES.COMPLETED);

  // M06
  h.missionManager.startMission('M06');
  h.missionManager.handleNpcInteraction('karim');
  h.missionManager.update(0.1, { focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  h.missionManager.handleNpcInteraction('nila');
  completeActiveDialogue();
  assert.equal(h.missionManager.missions.get('M06').state, MISSION_STATES.COMPLETED);

  // M07 (parallel collect 3 + parallel deliver 3)
  h.missionManager.startMission('M07');
  h.missionManager.handleNpcInteraction('hasan');
  completeActiveDialogue();
  for (const leaf of [...h.missionManager.objectiveManager.activeLeaves]) {
    h.interactions.update(leaf.pos);
    h.interactions.triggerActive();
  }
  for (const leaf of [...h.missionManager.objectiveManager.activeLeaves]) {
    h.interactions.update(leaf.pos);
    h.interactions.triggerActive();
  }
  assert.equal(h.missionManager.missions.get('M07').state, MISSION_STATES.COMPLETED);

  // M08 (parallel 3 clues + collect + return)
  h.missionManager.startMission('M08');
  h.missionManager.handleNpcInteraction('imran');
  completeActiveDialogue();
  for (const leaf of [...h.missionManager.objectiveManager.activeLeaves]) {
    h.interactions.update(leaf.pos);
    h.interactions.triggerActive();
  }
  h.interactions.update(h.missionManager.objectiveManager.activeLeaves[0].pos);
  h.interactions.triggerActive();
  h.missionManager.handleNpcInteraction('imran');
  assert.equal(h.missionManager.missions.get('M08').state, MISSION_STATES.COMPLETED);

  // M09 (parallel 3 jobs + ৳1,500 earned during mission + Level 3)
  h.missionManager.startMission('M09');
  h.missionManager.update(0.1, { focusPos: h.missionManager.objectiveManager.activeLeaves[0].pos });
  for (let i = 0; i < 3; i += 1) {
    h.economy.addMoney(500, `Contract ${i}`);
    h.events.emit(GAMEPLAY_EVENTS.JOB_COMPLETED, { job: { typeId: 'parcel-delivery' }, reward: 500 });
  }
  h.missionManager.handleNpcInteraction('nila');
  assert.equal(h.missionManager.missions.get('M09').state, MISSION_STATES.COMPLETED);

  // M10 (parallel Rafiq & Karim + 1 job + Nila finale)
  h.missionManager.startMission('M10');
  h.missionManager.handleNpcInteraction('rafiq');
  h.missionManager.handleNpcInteraction('karim');
  h.events.emit(GAMEPLAY_EVENTS.JOB_COMPLETED, { job: { typeId: 'taxi-transport' }, reward: 120 });
  h.missionManager.handleNpcInteraction('nila');
  completeActiveDialogue();

  assert.equal(h.missionManager.missions.get('M10').state, MISSION_STATES.COMPLETED);
  assert.equal(chapterDone, true);
  assert.equal(h.campaignManager.getChapterProgress('chapter-01').percent, 100);

  h.missionManager.dispose();
  h.campaignManager.dispose();
  h.events.clear();
});
