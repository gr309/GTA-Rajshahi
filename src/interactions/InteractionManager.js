import * as THREE from 'three';

/**
 * Manages registered world interactables, nearest-in-range selection,
 * contextual E-key activation, and 3D marker lifecycle.
 */
export class InteractionManager {
  /**
   * @param {THREE.Scene | null} [scene=null]
   */
  constructor(scene = null) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'InteractionsRoot';
    if (this.scene) {
      this.scene.add(this.root);
    }

    /** @type {Map<string, import('./Interactable.js').Interactable>} */
    this.interactables = new Map();
    /** @type {import('./Interactable.js').Interactable | null} */
    this.activeCandidate = null;
  }

  /**
   * Register an interactable in the world.
   * @param {import('./Interactable.js').Interactable} item
   */
  register(item) {
    if (this.interactables.has(item.id)) {
      this.unregister(item.id);
    }
    this.interactables.set(item.id, item);
    if (item.markerGroup) {
      this.root.add(item.markerGroup);
    }
    return item;
  }

  /** @param {string} id */
  unregister(id) {
    const existing = this.interactables.get(id);
    if (!existing) return;
    if (existing.markerGroup) {
      this.root.remove(existing.markerGroup);
    }
    existing.dispose();
    this.interactables.delete(id);
    if (this.activeCandidate?.id === id) {
      this.activeCandidate = null;
    }
  }

  /**
   * Find the single closest available interactable within range of `position`.
   * @param {{ x: number, z: number }} position
   * @param {any} [context={}]
   * @returns {import('./Interactable.js').Interactable | null}
   */
  update(position, context = {}) {
    if (!position) {
      this.activeCandidate = null;
      return null;
    }

    let best = null;
    let bestScore = -Infinity;

    for (const item of this.interactables.values()) {
      const available = item.isAvailable(context);
      if (item.markerGroup) {
        item.markerGroup.visible = available;
      }
      if (!available) continue;

      const dist = Math.hypot(item.position.x - position.x, item.position.z - position.z);
      if (dist <= item.radius) {
        const prio = (item.type === 'PICKUP' || item.type === 'DELIVERY' || item.type === 'MISSION_MARKER')
          ? 100
          : item.type === 'NPC'
            ? 50
            : 0;
        const score = prio - dist;
        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }

    this.activeCandidate = best;
    return best;
  }

  /**
   * Trigger the current active interactable (bound to E key).
   * @param {any} [context={}]
   * @returns {boolean}
   */
  triggerActive(context = {}) {
    if (!this.activeCandidate) return false;
    if (!this.activeCandidate.isAvailable(context)) return false;
    this.activeCandidate.onInteract(context);
    return true;
  }

  /** Return all interactables matching a predicate or type (for minimap markers). */
  listByType(type) {
    const out = [];
    for (const item of this.interactables.values()) {
      if (item.type === type) out.push(item);
    }
    return out;
  }

  /** Clear all interactables (used on map switch). */
  clear() {
    for (const id of [...this.interactables.keys()]) {
      this.unregister(id);
    }
    this.activeCandidate = null;
  }

  dispose() {
    this.clear();
    if (this.scene && this.root.parent === this.scene) {
      this.scene.remove(this.root);
    }
  }
}
