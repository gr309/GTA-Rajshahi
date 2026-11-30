/**
 * RoadGraph — builds a directed navigation graph from processed OSM road data.
 *
 * Uses Bangladesh left-hand traffic (drive on left = travel lane is on the LEFT side
 * of the road centre, so for a +Z-direction road the left lane is at negative X offset).
 *
 * Graph structure:
 *   nodes: { id, x, z, intersectionId? }
 *   edges: { from, to, roadId, laneOffset, length, speedMs, isOneway, highway }
 */
export class RoadGraph {
  constructor() {
    /** @type {Map<string, {id:string, x:number, z:number, edges:string[]}>} */
    this.nodes = new Map();
    /** @type {Map<string, {id:string, from:string, to:string, roadId:string, length:number, speedMs:number, highway:string, laneOffset:number}>} */
    this.edges = new Map();
    /** @type {Map<string, string[]>} nodeId -> outgoing edgeIds */
    this.adjacency = new Map();
    /** @type {Array<{x0,z0,x1,z1,yaw,width,speedMs,roadId,oneway,highway}>} raw segments for spawning */
    this.segments = [];
  }

  /**
   * Build graph from world.json mapData.
   * @param {object} mapData
   */
  build(mapData) {
    this.nodes.clear();
    this.edges.clear();
    this.adjacency.clear();
    this.segments = [];

    const roads = mapData?.roads ?? [];
    // Speed limits by highway type (m/s)
    const speedByType = {
      trunk: 13.9,        // ~50 km/h
      secondary: 11.1,    // ~40 km/h
      tertiary: 8.3,      // ~30 km/h
      residential: 6.9,   // ~25 km/h
      living_street: 4.2, // ~15 km/h
      unclassified: 6.9,
      service: 4.2,
    };

    let nodeCounter = 0;
    // Map from "x_z" key -> nodeId for deduplication at junctions
    const posKey = (x, z) => `${Math.round(x * 10)}_${Math.round(z * 10)}`;
    const getOrCreateNode = (x, z) => {
      const k = posKey(x, z);
      if (!this.nodes.has(k)) {
        const id = `n${nodeCounter++}`;
        this.nodes.set(k, { id, x, z, edges: [] });
        this.adjacency.set(id, []);
      }
      return this.nodes.get(k);
    };

    for (const road of roads) {
      if (road.isFootway) continue;
      const pts = this._extractPoints(road);
      if (pts.length < 2) continue;

      const speedMs = speedByType[road.highway] ?? 6.9;
      const oneway = road.oneway === true;
      const width = road.width ?? 7;

      // Bangladesh left-hand traffic: lane offset puts vehicles on LEFT side of road centre
      // For a road going in direction (dx,dz), left is (-dz, dx) normalised * offset
      const laneOffset = Math.min(width * 0.22, 1.5); // metres from centre

      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 1.5) continue;

        const nx = dx / len;
        const nz = dz / len;
        // Left perpendicular in Three.js (+X East, +Y Up, +Z South): up x forward = (nz, -nx)
        const lx = nz;
        const lz = -nx;

        const yaw = Math.atan2(dx, dz);

        // Centerline junction nodes so intersecting roads connect cleanly at intersections
        const fromNode = getOrCreateNode(x0, z0);
        const toNode   = getOrCreateNode(x1, z1);

        const fwdEdgeId = `e${this.edges.size}`;
        this.edges.set(fwdEdgeId, {
          id: fwdEdgeId, from: fromNode.id, to: toNode.id,
          roadId: road.id, length: len, speedMs, highway: road.highway,
          laneOffset, lx, lz, yaw,
          laneX: x1 + lx * laneOffset,
          laneZ: z1 + lz * laneOffset,
        });
        this.adjacency.get(fromNode.id).push(fwdEdgeId);

        if (!oneway) {
          const revEdgeId = `e${this.edges.size}`;
          this.edges.set(revEdgeId, {
            id: revEdgeId, from: toNode.id, to: fromNode.id,
            roadId: road.id, length: len, speedMs, highway: road.highway,
            laneOffset, lx: -lx, lz: -lz, yaw: yaw + Math.PI,
            laneX: x0 - lx * laneOffset,
            laneZ: z0 - lz * laneOffset,
          });
          this.adjacency.get(toNode.id).push(revEdgeId);
        }

        // Store raw segment for spawning
        this.segments.push({ x0, z0, x1, z1, yaw, width, speedMs, roadId: road.id, oneway, highway: road.highway });
      }
    }
  }

  /**
   * Find the nearest graph node to a world position.
   * @param {number} x
   * @param {number} z
   * @returns {{ id:string, x:number, z:number } | null}
   */
  nearestNode(x, z) {
    let best = null;
    let bestDist = Infinity;
    for (const node of this.nodes.values()) {
      const d = Math.hypot(node.x - x, node.z - z);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    return best;
  }

  /**
   * Find nearest node within maxDist, or null.
   * @param {number} x @param {number} z @param {number} maxDist
   */
  nearestNodeWithin(x, z, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const node of this.nodes.values()) {
      const d = Math.hypot(node.x - x, node.z - z);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    return best;
  }

  /** @private */
  _extractPoints(road) {
    if (Array.isArray(road.points) && road.points.length >= 2) return road.points;
    if (road.axis === 'x' && typeof road.position === 'number') {
      const start = road.start ?? -90;
      const end = road.end ?? 90;
      return [[start, road.position], [0, road.position], [end, road.position]];
    }
    if (road.axis === 'z' && typeof road.position === 'number') {
      const start = road.start ?? -90;
      const end = road.end ?? 90;
      return [[road.position, start], [road.position, 0], [road.position, end]];
    }
    return [];
  }

  /** @returns {number} */
  get nodeCount() { return this.nodes.size; }
  /** @returns {number} */
  get edgeCount() { return this.edges.size; }
}
