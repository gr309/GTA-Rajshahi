import { RoadGraph } from '../navigation/RoadGraph.js';
import { PedestrianGraph } from '../navigation/PedestrianGraph.js';
import { Pathfinder } from '../navigation/Pathfinder.js';
import { RoutePlanner } from '../navigation/RoutePlanner.js';
import { TrafficManager } from '../traffic/TrafficManager.js';
import { NPCManager } from '../npc/NPCManager.js';

/**
 * PopulationManager — central coordinator for the entire living city simulation.
 *
 * Owns: RoadGraph, PedestrianGraph, Pathfinder (vehicle + ped),
 *       TrafficManager, NPCManager.
 *
 * Density presets:
 *   low:    6 traffic vehicles, 12 pedestrians
 *   medium: 12 traffic vehicles, 25 pedestrians
 *   high:   20 traffic vehicles, 40 pedestrians
 */
export class PopulationManager {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physics
   */
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    this.roadGraph = new RoadGraph();
    this.pedGraph = new PedestrianGraph();

    this._vehiclePf = null;
    this._pedPf = null;
    this._routePlanner = null;

    /** @type {TrafficManager | null} */
    this.traffic = null;
    /** @type {NPCManager | null} */
    this.npcs = null;

    this._density = 'medium'; // 'low' | 'medium' | 'high'
    this._initialized = false;
  }

  /**
   * Build all navigation graphs and spawn initial population for a loaded map.
   * Call after World.build() completes.
   * @param {object} mapData
   * @param {{ x: number, z: number }} [spawnPoint]
   */
  async build(mapData, spawnPoint = { x: 0, z: 0 }) {
    // Dispose previous
    this.dispose();

    // Build graphs
    this.roadGraph.build(mapData);
    this.pedGraph.build(mapData);

    this._vehiclePf = new Pathfinder(this.roadGraph);
    this._pedPf = new Pathfinder({
      nodes: this.pedGraph.nodes,
      edges: this.pedGraph.edges,
      adjacency: this.pedGraph.adjacency,
      nearestNode: (x, z) => this.pedGraph.nearestNode(x, z),
    });

    this._routePlanner = new RoutePlanner(this._vehiclePf, this._pedPf);

    const counts = this._densityCounts();

    this.traffic = new TrafficManager(
      this.scene, this.physics,
      this.roadGraph, this._routePlanner,
      { maxVehicles: counts.vehicles }
    );
    await this.traffic.init(mapData);
    this.traffic.spawnInitial(spawnPoint);

    this.npcs = new NPCManager(
      this.scene, this.physics,
      this.pedGraph, this._routePlanner,
      { maxNPCs: counts.pedestrians }
    );
    this.npcs.spawnInitial(spawnPoint);

    this._initialized = true;
  }

  /**
   * Per-frame update. Call from Game._update().
   * @param {number} dt
   * @param {{ position: { x:number,y:number,z:number } }} focusEntity  player or active vehicle
   * @param {Array<import('../vehicles/Vehicle.js').Vehicle>} playerVehicles
   * @param {{ position: { x:number,y:number,z:number } }} playerEntity
   */
  update(dt, focusEntity, playerVehicles, playerEntity) {
    if (!this._initialized) return;

    // Provide player refs (traffic + NPC need them for detection)
    const allVehiclesForDetection = [...playerVehicles, ...(this.traffic?.vehicles ?? [])];

    this.traffic?.setPlayerRefs(playerVehicles, playerEntity);
    this.npcs?.setPlayerRefs(allVehiclesForDetection, playerEntity);

    this.traffic?.update(dt, focusEntity);
    this.npcs?.update(dt, focusEntity);
  }

  /**
   * @param {'low'|'medium'|'high'} density
   */
  setDensity(density) {
    this._density = density;
    if (this.traffic) this.traffic.maxVehicles = this._densityCounts().vehicles;
    if (this.npcs) this.npcs.maxNPCs = this._densityCounts().pedestrians;
  }

  /** @private */
  _densityCounts() {
    switch (this._density) {
      case 'low':  return { vehicles: 6,  pedestrians: 12 };
      case 'high': return { vehicles: 20, pedestrians: 40 };
      default:     return { vehicles: 12, pedestrians: 25 };
    }
  }

  /**
   * @returns {{ nodeCount:number, edgeCount:number, pedNodes:number, pedEdges:number, traffic:object, npcs:object }}
   */
  getDebugStats() {
    return {
      nodeCount: this.roadGraph.nodeCount,
      edgeCount: this.roadGraph.edgeCount,
      pedNodes: this.pedGraph.nodeCount,
      pedEdges: this.pedGraph.edgeCount,
      traffic: this.traffic?.getDebugStats() ?? {},
      npcs: this.npcs?.getDebugStats() ?? {},
    };
  }

  /** All traffic vehicles (for collision queries by VehicleManager). */
  get trafficVehicles() {
    return this.traffic?.vehicles ?? [];
  }

  /** Dispose all subsystems. */
  dispose() {
    this.traffic?.dispose();
    this.npcs?.dispose();
    this.traffic = null;
    this.npcs = null;
    this._initialized = false;
  }
}
