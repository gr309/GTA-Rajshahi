/**
 * PedestrianGraph — builds a walkable navigation network for pedestrian NPCs.
 *
 * Since the Shaheb Bazar OSM data has no dedicated footway roads, we generate
 * a simulated pedestrian network along road edges (sidewalks) and open spaces.
 * This is documented as a simulated approximation, not verified footpath data.
 */
export class PedestrianGraph {
  constructor() {
    /** @type {Map<string, {id:string, x:number, z:number}>} */
    this.nodes = new Map();
    /** @type {Map<string, {id:string, from:string, to:string, length:number}>} */
    this.edges = new Map();
    /** @type {Map<string, string[]>} */
    this.adjacency = new Map();
  }

  /**
   * Build pedestrian graph from map data.
   * Generates sidewalk nodes along each road edge at a fixed offset.
   * @param {object} mapData
   */
  build(mapData) {
    this.nodes.clear();
    this.edges.clear();
    this.adjacency.clear();

    const roads = mapData?.roads ?? [];
    const bounds = mapData?.bounds ?? { width: 500, depth: 500 };
    const halfW = bounds.width * 0.5 - 2;
    const halfD = bounds.depth * 0.5 - 2;

    let nCounter = 0;
    let eCounter = 0;

    const posKey = (x, z) => `${Math.round(x * 5)}_${Math.round(z * 5)}`;
    const getOrCreate = (x, z) => {
      // Clamp to world bounds
      x = Math.max(-halfW, Math.min(halfW, x));
      z = Math.max(-halfD, Math.min(halfD, z));
      const k = posKey(x, z);
      if (!this.nodes.has(k)) {
        const id = `pn${nCounter++}`;
        this.nodes.set(k, { id, x, z });
        this.adjacency.set(id, []);
      }
      return this.nodes.get(k);
    };

    const addEdge = (a, b) => {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.5) return;
      const id = `pe${eCounter++}`;
      this.edges.set(id, { id, from: a.id, to: b.id, length: len, speedMs: 1.4 });
      this.adjacency.get(a.id).push(id);
      // Bidirectional for pedestrians
      const rid = `pe${eCounter++}`;
      this.edges.set(rid, { id: rid, from: b.id, to: a.id, length: len, speedMs: 1.4 });
      this.adjacency.get(b.id).push(rid);
    };

    // Sidewalk offset from road centre: half road width + 1.5m
    for (const road of roads) {
      const pts = this._extractPoints(road);
      if (pts.length < 2) continue;
      const roadHalfW = (road.width ?? 7) * 0.5 + 1.5;

      // Build nodes along both sides of each road segment
      for (let side = -1; side <= 1; side += 2) {
        const sideNodes = [];
        for (let i = 0; i < pts.length; i++) {
          const [x, z] = pts[i];
          // Compute perpendicular direction at this point
          let dx = 0, dz = 0;
          if (i < pts.length - 1) { dx += pts[i + 1][0] - x; dz += pts[i + 1][1] - z; }
          if (i > 0) { dx += x - pts[i - 1][0]; dz += z - pts[i - 1][1]; }
          const len = Math.hypot(dx, dz);
          if (len < 0.001) { sideNodes.push(null); continue; }
          const nx = dx / len, nz = dz / len;
          // Perpendicular: left = (-nz, nx)
          const perpX = -nz * roadHalfW * side;
          const perpZ =  nx * roadHalfW * side;
          const node = getOrCreate(x + perpX, z + perpZ);
          sideNodes.push(node);
        }
        // Connect sequential side nodes
        for (let i = 0; i < sideNodes.length - 1; i++) {
          if (sideNodes[i] && sideNodes[i + 1]) {
            addEdge(sideNodes[i], sideNodes[i + 1]);
          }
        }
      }
    }

    // Add cross-connection nodes at intersections (pedestrian crossings)
    const ints = mapData?.intersections ?? [];
    for (const intr of ints) {
      if (!intr.isCrossing) continue;
      // Simple crossing: just add a node at intersection centre
      getOrCreate(intr.x, intr.z);
    }

    // Also add park areas as walkable destinations
    for (const park of mapData?.parks ?? []) {
      if (!Array.isArray(park.points)) continue;
      for (const [x, z] of park.points) {
        getOrCreate(x, z);
      }
    }

    // Connect nearby sidewalk/crossing/park nodes (<= 14m) so pedestrians can turn corners & cross roads
    const allNodes = [...this.nodes.values()];
    for (let i = 0; i < allNodes.length; i++) {
      const a = allNodes[i];
      let linked = 0;
      for (let j = i + 1; j < allNodes.length; j++) {
        const b = allNodes[j];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d > 0.5 && d <= 14.0) {
          addEdge(a, b);
          linked++;
          if (linked >= 3) break;
        }
      }
    }
  }

  /**
   * Find nearest pedestrian graph node to a world position.
   * @param {number} x @param {number} z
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
