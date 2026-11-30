import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';
import { Job } from './Job.js';

const FICTIONAL_PROVIDERS = {
  'auto-rickshaw-transport': 'Zero Point EasyBike Stand (Fictional)',
  'taxi-transport': 'Shaheb Bazar Cab Stand (Fictional)',
  'food-delivery': 'Barendra Tea & Biryani House (Fictional)',
  'parcel-delivery': 'Padma Express Parcel Hub (Fictional)',
  'courier-walk': 'Bazar Legal & Civic Courier (Fictional)',
};

const FICTIONAL_DESTINATIONS = [
  'Bhubonmohon Park Gate (Fictional Stop)',
  'Sonadighi Corner (Fictional Drop)',
  'Natore Road East Stand (Fictional)',
  'New Market South Turn (Fictional)',
  'Boro Masjid North Gate (Fictional)',
  'Alupotti Road Junction (Fictional)',
];

/**
 * Generates reachable, collision-free jobs using RoadGraph and PedestrianGraph.
 */
export class JobGenerator {
  /**
   * @param {import('./JobRegistry.js').JobRegistry} registry
   */
  constructor(registry) {
    this.registry = registry;
    this._seq = 0;
  }

  /**
   * Generate up to `count` valid reachable jobs for the active map.
   * @param {{
   *   roadGraph: import('../navigation/RoadGraph.js').RoadGraph,
   *   pedGraph: import('../navigation/PedestrianGraph.js').PedestrianGraph,
   *   routePlanner: import('../navigation/RoutePlanner.js').RoutePlanner
   * }} nav
   * @param {number} [count=5]
   * @returns {Job[]}
   */
  generateJobs(nav, count = 5) {
    const types = this.registry.list();
    if (types.length === 0) return [];

    const jobs = [];
    for (let i = 0; i < count; i += 1) {
      const def = types[i % types.length];
      const job = this._createSingleJob(def, nav, i);
      if (job) jobs.push(job);
    }
    return jobs;
  }

  /**
   * Generate a single reachable job of `typeId` or return null if graph is disconnected.
   */
  _createSingleJob(def, nav, seedIdx) {
    const isPed = def.category === 'courier';
    const graph = isPed ? nav.pedGraph : nav.roadGraph;
    if (!graph || graph.nodeCount < 2) return null;

    const nodes = [...graph.nodes.values()];
    const minDist = isPed ? 25 : GAMEPLAY_CONFIG.jobs.minRouteDistanceM;
    const maxDist = isPed ? 160 : GAMEPLAY_CONFIG.jobs.maxRouteDistanceM;

    for (let attempt = 0; attempt < 16; attempt += 1) {
      const iA = (seedIdx * 7 + attempt * 13) % nodes.length;
      const iB = (seedIdx * 19 + attempt * 29 + 5) % nodes.length;
      if (iA === iB) continue;

      const a = nodes[iA];
      const b = nodes[iB];
      const straightDist = Math.hypot(b.x - a.x, b.z - a.z);
      if (straightDist < minDist || straightDist > maxDist) continue;

      const route = isPed
        ? nav.routePlanner?.planPedRoute(a.x, a.z, b.x, b.z)
        : nav.routePlanner?.planVehicleRoute(a.x, a.z, b.x, b.z);

      if (!route || route.length === 0) continue;

      const routeDist = Math.max(straightDist, this._polylineLength(route));
      const base = def.baseFare ?? def.baseReward ?? 50;
      const rate = def.farePer100m ?? def.rewardPer100m ?? 20;
      const reward = base + Math.round((routeDist / 100) * rate);

      this._seq += 1;
      const destLabel = FICTIONAL_DESTINATIONS[(seedIdx + attempt) % FICTIONAL_DESTINATIONS.length];
      const providerName = FICTIONAL_PROVIDERS[def.id] ?? 'Rajshahi Dispatch (Fictional)';

      let description = `Complete trip (${Math.round(routeDist)} m).`;
      if (def.category === 'transport') {
        const vehName = def.requiredVehicleType === 'auto-rickshaw' ? 'Electric Auto-Rickshaw' : 'Urban Sedan';
        description = `Pick up passenger in an ${vehName} and drop off at ${destLabel} (~${Math.round(routeDist)} m).`;
      } else if (def.category === 'delivery') {
        description = `Collect package at ${providerName} and deliver to ${destLabel} (~${Math.round(routeDist)} m).`;
      } else {
        description = `Collect document envelope and deliver on foot to ${destLabel} (~${Math.round(routeDist)} m).`;
      }

      return new Job({
        id: `job_${def.id}_${this._seq}`,
        typeId: def.id,
        category: def.category,
        providerName,
        title: def.title,
        description,
        pickup: { x: a.x, z: a.z, label: `${providerName} Pickup` },
        destination: { x: b.x, z: b.z, label: destLabel },
        distanceM: Math.round(routeDist),
        reward,
        xpReward: def.xpReward ?? 30,
        requiredVehicleType: def.requiredVehicleType ?? null,
        itemId: def.itemId ?? null,
        timeLimitSec: def.timeLimitSec ?? null,
        minLevel: def.minLevel ?? 1,
      });
    }

    return null;
  }

  _polylineLength(pts) {
    let total = 0;
    for (let i = 0; i < pts.length - 1; i += 1) {
      total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    }
    return total;
  }
}
