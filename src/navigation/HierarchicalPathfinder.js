/**
 * Cross-chunk route planning wrapper around Pathfinder with performance timing
 * and connectivity diagnostics.
 */
export class HierarchicalPathfinder {
  /**
   * @param {import('./Pathfinder.js').Pathfinder} vehiclePathfinder
   * @param {import('./Pathfinder.js').Pathfinder} pedPathfinder
   */
  constructor(vehiclePathfinder, pedPathfinder) {
    this.vehiclePf = vehiclePathfinder;
    this.pedPf = pedPathfinder;
    this.lastPlanMs = 0;
  }

  findVehicleRoute(fromPos, toPos) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const res = this.vehiclePf?.findPath?.(fromPos.x, fromPos.z, toPos.x, toPos.z, 2500) ?? null;
    this.lastPlanMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return res?.waypoints ?? null;
  }

  findPedestrianRoute(fromPos, toPos) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const res = this.pedPf?.findPath?.(fromPos.x, fromPos.z, toPos.x, toPos.z, 2500) ?? null;
    this.lastPlanMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return res?.waypoints ?? null;
  }
}
