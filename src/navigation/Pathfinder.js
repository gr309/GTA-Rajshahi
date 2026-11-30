/**
 * Pathfinder — A* route planner operating on a RoadGraph.
 *
 * Returns an ordered array of { x, z } waypoints from start to goal,
 * or null if unreachable.
 */
export class Pathfinder {
  /**
   * @param {import('./RoadGraph.js').RoadGraph} roadGraph
   */
  constructor(roadGraph) {
    this.graph = roadGraph;
  }

  /**
   * Find shortest path between two world positions.
   * @param {number} sx @param {number} sz  start world XZ
   * @param {number} gx @param {number} gz  goal world XZ
   * @param {number} [maxNodes=800]
   * @returns {{ waypoints: Array<{x:number,z:number}>, cost: number } | null}
   */
  findPath(sx, sz, gx, gz, maxNodes = 800) {
    const startNode = this.graph.nearestNode(sx, sz);
    const goalNode  = this.graph.nearestNode(gx, gz);
    if (!startNode || !goalNode) return null;
    if (startNode.id === goalNode.id) return { waypoints: [{ x: gx, z: gz }], cost: 0 };

    // A* with Euclidean heuristic
    const h = (nodeId) => {
      const n = this._getNode(nodeId);
      return n ? Math.hypot(n.x - goalNode.x, n.z - goalNode.z) : 0;
    };

    const openSet = new MinHeap();
    const gScore = new Map();
    const fScore = new Map();
    const cameFrom = new Map(); // nodeId -> edgeId

    gScore.set(startNode.id, 0);
    fScore.set(startNode.id, h(startNode.id));
    openSet.push(startNode.id, fScore.get(startNode.id));

    let explored = 0;
    while (!openSet.isEmpty() && explored < maxNodes) {
      const current = openSet.pop();
      explored++;

      if (current === goalNode.id) {
        return this._reconstructPath(cameFrom, current, goalNode);
      }

      const edges = this.graph.adjacency.get(current) ?? [];
      for (const edgeId of edges) {
        const edge = this.graph.edges.get(edgeId);
        if (!edge) continue;
        const neighbor = edge.to;
        // Cost = distance / speed (travel time)
        const tentativeG = (gScore.get(current) ?? Infinity) + edge.length / (edge.speedMs ?? 1.4);
        if (tentativeG < (gScore.get(neighbor) ?? Infinity)) {
          cameFrom.set(neighbor, edgeId);
          gScore.set(neighbor, tentativeG);
          fScore.set(neighbor, tentativeG + h(neighbor));
          openSet.push(neighbor, fScore.get(neighbor));
        }
      }
    }

    return null; // unreachable
  }

  /**
   * @private
   */
  _reconstructPath(cameFrom, currentId, goalNode) {
    const waypoints = [];
    let cur = currentId;
    let cost = 0;

    while (cameFrom.has(cur)) {
      const edgeId = cameFrom.get(cur);
      const edge = this.graph.edges.get(edgeId);
      const targetNode = this._getNode(cur);
      if (typeof edge.laneX === 'number' && typeof edge.laneZ === 'number') {
        waypoints.unshift({ x: edge.laneX, z: edge.laneZ });
      } else if (targetNode) {
        waypoints.unshift({ x: targetNode.x, z: targetNode.z });
      }
      cur = edge.from;
      cost += edge.length / (edge.speedMs ?? 1.4);
    }

    if (waypoints.length === 0) {
      waypoints.push({ x: goalNode.x, z: goalNode.z });
    }
    return { waypoints, cost };
  }

  /**
   * @private
   */
  _getNode(id) {
    for (const n of this.graph.nodes.values()) {
      if (n.id === id) return n;
    }
    return null;
  }
}

/**
 * Minimal binary min-heap for A* open set.
 */
class MinHeap {
  constructor() {
    this._data = []; // [{ key, priority }]
  }

  push(key, priority) {
    this._data.push({ key, priority });
    this._bubbleUp(this._data.length - 1);
  }

  pop() {
    const top = this._data[0];
    const last = this._data.pop();
    if (this._data.length > 0) {
      this._data[0] = last;
      this._siftDown(0);
    }
    return top?.key;
  }

  isEmpty() { return this._data.length === 0; }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this._data[parent].priority <= this._data[i].priority) break;
      [this._data[i], this._data[parent]] = [this._data[parent], this._data[i]];
      i = parent;
    }
  }

  _siftDown(i) {
    const n = this._data.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this._data[l].priority < this._data[smallest].priority) smallest = l;
      if (r < n && this._data[r].priority < this._data[smallest].priority) smallest = r;
      if (smallest === i) break;
      [this._data[i], this._data[smallest]] = [this._data[smallest], this._data[i]];
      i = smallest;
    }
  }
}
