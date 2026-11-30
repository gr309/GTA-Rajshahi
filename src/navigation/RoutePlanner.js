/**
 * RoutePlanner — unified route planning API for vehicles and pedestrians.
 * Wraps Pathfinder with caching, random destination selection, and fallback handling.
 */
export class RoutePlanner {
  /**
   * @param {import('./Pathfinder.js').Pathfinder} vehiclePathfinder
   * @param {import('./Pathfinder.js').Pathfinder} pedPathfinder
   */
  constructor(vehiclePathfinder, pedPathfinder) {
    this.vehiclePf = vehiclePathfinder;
    this.pedPf = pedPathfinder;
  }

  /**
   * Plan a vehicle route. Returns waypoints or null.
   * @param {number} sx @param {number} sz
   * @param {number} gx @param {number} gz
   * @returns {Array<{x:number,z:number}> | null}
   */
  planVehicleRoute(sx, sz, gx, gz) {
    const result = this.vehiclePf.findPath(sx, sz, gx, gz);
    return result?.waypoints ?? null;
  }

  /**
   * Plan a pedestrian route. Returns waypoints or null.
   */
  planPedRoute(sx, sz, gx, gz) {
    const result = this.pedPf.findPath(sx, sz, gx, gz);
    return result?.waypoints ?? null;
  }

  /**
   * Pick a random road graph node as vehicle destination.
   * @param {import('./RoadGraph.js').RoadGraph} roadGraph
   * @param {number} [seed]
   * @returns {{ x:number, z:number } | null}
   */
  randomVehicleDestination(roadGraph, seed = Math.random()) {
    const nodes = [...roadGraph.nodes.values()];
    if (nodes.length === 0) return null;
    const idx = Math.floor(seed * nodes.length) % nodes.length;
    return nodes[idx];
  }

  /**
   * Pick a random pedestrian graph node as destination.
   * @param {import('./PedestrianGraph.js').PedestrianGraph} pedGraph
   * @param {number} [seed]
   */
  randomPedDestination(pedGraph, seed = Math.random()) {
    const nodes = [...pedGraph.nodes.values()];
    if (nodes.length === 0) return null;
    const idx = Math.floor(seed * nodes.length) % nodes.length;
    return nodes[idx];
  }
}
