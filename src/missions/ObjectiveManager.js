import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Evaluates active mission objectives (sequential or parallel groups),
 * registers temporary world interactables/markers, and listens only to events
 * relevant to the currently active objective(s).
 */
export class ObjectiveManager {
  /**
   * @param {{
   *   events: import('../gameplay/GameplayEvents.js').GameplayEvents,
   *   interactions: import('../interactions/InteractionManager.js').InteractionManager,
   *   inventory: import('../inventory/InventoryManager.js').InventoryManager,
   *   waypointManager: import('../navigation/WaypointManager.js').WaypointManager,
   *   storyCharacters: import('../npc/StoryCharacterManager.js').StoryCharacterManager,
   *   dialogueManager: import('../dialogue/DialogueManager.js').DialogueManager,
   *   gameState: import('../gameplay/GameState.js').GameState,
   *   checkpoint: import('./MissionCheckpoint.js').MissionCheckpoint,
   *   onAllCompleted: () => void
   * }} deps
   */
  constructor(deps) {
    this.deps = deps;
    /** @type {Array<object>} */
    this.activeLeaves = [];
    this._unsubs = [];
    this._registeredInteractIds = [];
    this._nav = null;
    this._rootDef = null;
  }

  setNavigation(nav) {
    this._nav = nav;
  }

  /**
   * Activate an objective definition (single or PARALLEL group).
   * @param {object} objDef
   * @param {any} context
   */
  activate(objDef, context = {}) {
    this.clear();
    if (!objDef) return;
    this._rootDef = objDef;

    const defs = objDef.type === 'PARALLEL' && Array.isArray(objDef.children)
      ? objDef.children
      : [objDef];

    for (const d of defs) {
      const leaf = this._initLeaf(d);
      this.activeLeaves.push(leaf);
    }

    this._bindEventListeners();
    this._syncWaypoint(context);
    this.update(0, context);
  }

  _initLeaf(def) {
    const resolvedPos = this._resolveAnchor(def);
    const leaf = {
      def,
      completed: false,
      progress: 0,
      targetCount: def.count ?? def.targetAmount ?? 1,
      waitElapsed: 0,
      pos: resolvedPos,
    };

    // Register interactive markers for collection / delivery / investigation / object
    if (
      resolvedPos &&
      (def.type === 'COLLECT_ITEM' ||
        def.type === 'DELIVER_ITEM' ||
        def.type === 'INVESTIGATE_LOCATION' ||
        def.type === 'INTERACT_WITH_OBJECT')
    ) {
      const interactId = `mission_obj_${def.id}`;
      this._registeredInteractIds.push(interactId);
      const isPickup = def.type === 'COLLECT_ITEM';
      const type = isPickup
        ? INTERACTION_TYPES.PICKUP
        : def.type === 'DELIVER_ITEM'
          ? INTERACTION_TYPES.DELIVERY
          : INTERACTION_TYPES.MISSION_MARKER;

      this.deps.interactions?.register(
        new Interactable({
          id: interactId,
          type,
          name: def.description,
          promptLabel: def.description,
          position: resolvedPos,
          radius: def.radius ?? 4.2,
          showMarker: true,
          markerColor: def.type === 'DELIVER_ITEM' ? 0x34d399 : 0x38bdf8,
          isAvailable: () => !leaf.completed,
          onInteract: () => this._handleInteractLeaf(leaf),
        })
      );
    }

    return leaf;
  }

  _resolveAnchor(def) {
    if (def.npcId) {
      const ch = this.deps.storyCharacters?.getCharacter(def.npcId);
      if (ch) return { x: ch.position.x, z: ch.position.z };
    }
    if (!def.anchor) return null;
    let x = def.anchor.x;
    let z = def.anchor.z;
    const isVeh = def.type === 'DRIVE_TO_LOCATION';
    const graph = isVeh ? this._nav?.roadGraph : this._nav?.pedGraph;
    if (graph?.nodeCount > 0) {
      const nearest = graph.nearestNode(x, z);
      if (nearest) {
        x = nearest.x;
        z = nearest.z;
      }
    }
    return { x, z };
  }

  _bindEventListeners() {
    const ev = this.deps.events;
    if (!ev) return;

    this._unsubs.push(
      ev.on(GAMEPLAY_EVENTS.VEHICLE_ENTERED, ({ vehicle }) => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'ENTER_VEHICLE') continue;
          if (!leaf.def.vehicleType || vehicle?.config?.id === leaf.def.vehicleType) {
            this._completeLeaf(leaf);
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.JOB_COMPLETED, ({ job }) => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'COMPLETE_JOB') continue;
          if (!leaf.def.jobTypeId || job?.typeId === leaf.def.jobTypeId) {
            leaf.progress += 1;
            if (leaf.progress >= leaf.targetCount) {
              this._completeLeaf(leaf);
            }
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.SHOP_PURCHASED, ({ itemId }) => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'PURCHASE_ITEM') continue;
          const allowed = leaf.def.fallbackItemIds ?? [leaf.def.itemId];
          if (!leaf.def.itemId || allowed.includes(itemId)) {
            leaf.progress += 1;
            if (leaf.progress >= leaf.targetCount) {
              this._completeLeaf(leaf);
            }
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.MONEY_CHANGED, ({ delta }) => {
        if (!Number.isFinite(delta) || delta <= 0) return;
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'EARN_MONEY') continue;
          leaf.progress += delta;
          if (leaf.progress >= leaf.targetCount) {
            this._completeLeaf(leaf);
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.PLAYER_LEVEL_CHANGED, ({ level }) => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'REACH_LEVEL') continue;
          if (level >= (leaf.def.targetLevel ?? 1)) {
            this._completeLeaf(leaf);
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.ENTITY_DEFEATED, ({ isPlayer }) => {
        if (isPlayer) return;
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'DEFEAT_HOSTILE_NPC') continue;
          leaf.progress += 1;
          if (leaf.progress >= leaf.targetCount) {
            this._completeLeaf(leaf);
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.MEDICAL_ITEM_USED, () => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'USE_MEDICAL_ITEM') continue;
          leaf.progress += 1;
          if (leaf.progress >= leaf.targetCount) {
            this._completeLeaf(leaf);
          }
        }
      }),

      ev.on(GAMEPLAY_EVENTS.VEHICLE_REPAIRED, () => {
        for (const leaf of this.activeLeaves) {
          if (leaf.completed || leaf.def.type !== 'REPAIR_VEHICLE') continue;
          leaf.progress += 1;
          if (leaf.progress >= leaf.targetCount) {
            this._completeLeaf(leaf);
          }
        }
      })
    );
  }

  _handleInteractLeaf(leaf) {
    if (leaf.completed) return;
    const { type, itemId } = leaf.def;

    if (type === 'COLLECT_ITEM') {
      if (itemId) {
        this.deps.inventory?.addItem(itemId, 1);
        this.deps.checkpoint?.recordMissionItem(itemId);
      }
      this._completeLeaf(leaf);
      return;
    }

    if (type === 'DELIVER_ITEM') {
      if (itemId && this.deps.inventory && !this.deps.inventory.hasItem(itemId, 1)) {
        return;
      }
      if (itemId) {
        this.deps.inventory?.removeItem(itemId, 1);
      }
      this._completeLeaf(leaf);
      return;
    }

    if (type === 'INVESTIGATE_LOCATION' || type === 'INTERACT_WITH_OBJECT') {
      this._completeLeaf(leaf);
    }
  }

  /**
   * Called by MissionManager when player interacts with a story NPC (`E`).
   */
  handleNpcInteraction(npcId) {
    for (const leaf of this.activeLeaves) {
      if (leaf.completed) continue;
      if (leaf.def.npcId !== npcId) continue;

      if (leaf.def.type === 'TALK_TO_NPC') {
        if (leaf.def.dialogueId && this.deps.dialogueManager) {
          this.deps.dialogueManager.start(leaf.def.dialogueId, (completed) => {
            if (completed && !leaf.completed) {
              this._completeLeaf(leaf);
            }
          });
        } else {
          this._completeLeaf(leaf);
        }
        return true;
      }

      if (leaf.def.type === 'RETURN_TO_CONTACT') {
        if (leaf.def.consumeItemId && this.deps.inventory) {
          if (!this.deps.inventory.hasItem(leaf.def.consumeItemId, 1)) {
            return false;
          }
          this.deps.inventory.removeItem(leaf.def.consumeItemId, 1);
        }
        this._completeLeaf(leaf);
        return true;
      }
    }
    return false;
  }

  update(dt, context = {}) {
    const pos = context.focusPos;
    const veh = context.activeVehicle;

    for (const leaf of this.activeLeaves) {
      if (leaf.completed) continue;
      const d = leaf.def;

      if (d.type === 'REACH_LEVEL' && this.deps.gameState.level >= (d.targetLevel ?? 1)) {
        this._completeLeaf(leaf);
        continue;
      }

      if (d.type === 'ENTER_VEHICLE' && veh && (!d.vehicleType || veh.config?.id === d.vehicleType)) {
        this._completeLeaf(leaf);
        continue;
      }

      if (d.type === 'WAIT') {
        leaf.waitElapsed += dt;
        if (leaf.waitElapsed >= (d.durationSec ?? 2)) {
          this._completeLeaf(leaf);
          continue;
        }
      }

      if ((d.type === 'REACH_LOCATION' || d.type === 'DRIVE_TO_LOCATION') && pos && leaf.pos) {
        if (d.type === 'DRIVE_TO_LOCATION' && (!veh || (d.vehicleType && veh.config?.id !== d.vehicleType))) {
          continue;
        }
        const dist = Math.hypot(pos.x - leaf.pos.x, pos.z - leaf.pos.z);
        if (dist <= (d.radius ?? 5.0)) {
          this.deps.events?.emit(GAMEPLAY_EVENTS.LOCATION_REACHED, { objectiveId: d.id });
          this._completeLeaf(leaf);
        }
      }
    }
  }

  _completeLeaf(leaf) {
    if (leaf.completed) return;
    leaf.completed = true;
    const interactId = `mission_obj_${leaf.def.id}`;
    this.deps.interactions?.unregister(interactId);

    const nextPending = this.activeLeaves.find((l) => !l.completed);
    if (nextPending) {
      this._syncWaypoint({});
      return;
    }

    this.clear();
    this.deps.onAllCompleted?.();
  }

  _syncWaypoint(context = {}) {
    const next = this.activeLeaves.find((l) => !l.completed && l.pos);
    if (next && this.deps.waypointManager) {
      this.deps.waypointManager.setWaypoint(
        next.pos.x,
        next.pos.z,
        next.def.description,
        'mission',
        context.focusPos ?? null,
        Boolean(context.activeVehicle)
      );
    }
  }

  getProgressText() {
    if (this.activeLeaves.length === 0) return '';
    if (this.activeLeaves.length > 1) {
      const done = this.activeLeaves.filter((l) => l.completed).length;
      return `${done}/${this.activeLeaves.length}`;
    }
    const leaf = this.activeLeaves[0];
    if (leaf.def.type === 'COMPLETE_JOB' || leaf.def.type === 'EARN_MONEY') {
      return `${Math.round(leaf.progress)}/${leaf.targetCount}`;
    }
    return '';
  }

  clear() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    for (const id of this._registeredInteractIds) {
      this.deps.interactions?.unregister(id);
    }
    this._registeredInteractIds = [];
    this.activeLeaves = [];
    this._rootDef = null;
  }
}
