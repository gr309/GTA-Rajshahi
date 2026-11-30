/**
 * IntersectionManager — simple intersection occupancy and right-of-way.
 *
 * Each intersection node from the road graph can be reserved by one vehicle at a time.
 * Vehicles approaching must check if the intersection is free before entering.
 * This prevents deadlocks at junctions.
 */
export class IntersectionManager {
  constructor() {
    /** @type {Map<string, { vehicleId: string, timer: number }>} intersectionId -> occupant */
    this._occupied = new Map();
    /** @type {Map<string, Array<string>>} intersectionId -> queue of waiting vehicleIds */
    this._queues = new Map();
    /** Max time a vehicle can hold an intersection (seconds) before forced release */
    this._maxHoldTime = 6.0;
  }

  /**
   * Register road graph intersection nodes. Call once after graph is built.
   * @param {object} mapData
   */
  registerIntersections(mapData) {
    this._occupied.clear();
    this._queues.clear();
    const ints = mapData?.intersections ?? [];
    for (const intr of ints) {
      const id = `intr_${intr.osmNodeId ?? (intr.x + '_' + intr.z)}`;
      this._queues.set(id, []);
    }
  }

  /**
   * Try to reserve an intersection for a vehicle. Returns true if granted.
   * @param {string} interId @param {string} vehicleId
   * @returns {boolean}
   */
  tryReserve(interId, vehicleId) {
    const occ = this._occupied.get(interId);
    if (!occ) {
      this._occupied.set(interId, { vehicleId, timer: 0 });
      return true;
    }
    if (occ.vehicleId === vehicleId) return true; // already holds it
    // Add to queue if not already waiting
    const q = this._queues.get(interId) ?? [];
    if (!q.includes(vehicleId)) q.push(vehicleId);
    this._queues.set(interId, q);
    return false;
  }

  /**
   * Release an intersection held by a vehicle.
   * @param {string} interId @param {string} vehicleId
   */
  release(interId, vehicleId) {
    const occ = this._occupied.get(interId);
    if (occ && occ.vehicleId === vehicleId) {
      this._occupied.delete(interId);
      // Promote next waiting vehicle
      const q = this._queues.get(interId) ?? [];
      if (q.length > 0) {
        const next = q.shift();
        this._occupied.set(interId, { vehicleId: next, timer: 0 });
      }
    }
  }

  /**
   * Per-frame update — release stale locks to prevent deadlocks.
   * @param {number} dt
   */
  update(dt) {
    for (const [id, occ] of this._occupied) {
      occ.timer += dt;
      if (occ.timer > this._maxHoldTime) {
        this.release(id, occ.vehicleId);
      }
    }
  }

  /** @returns {number} */
  get queueTotal() {
    let total = 0;
    for (const q of this._queues.values()) total += q.length;
    return total;
  }
}
