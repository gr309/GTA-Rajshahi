import { NPC } from './NPC.js';
import { Interactable, INTERACTION_TYPES } from '../interactions/Interactable.js';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Manages persistent story characters (Rafiq, Karim, Nila, Hasan, Imran)
 * outside normal population despawn rules and binds their E-key interactions.
 */
export class StoryCharacterManager {
  /**
   * @param {THREE.Scene | null} scene
   * @param {import('../interactions/InteractionManager.js').InteractionManager} interactions
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(scene, interactions, events) {
    this.scene = scene;
    this.interactions = interactions;
    this.events = events;

    /** @type {Array<object>} */
    this._definitions = [];
    /** @type {Map<string, { def: object, npc: NPC, position: { x: number, y: number, z: number } }>} */
    this.characters = new Map();
    /** @type {((charId: string, entry: any) => void) | null} */
    this.onInteractCharacter = null;
  }

  registerDefinitions(defs) {
    if (!Array.isArray(defs)) return;
    this._definitions = defs.map((d) => ({ ...d, anchor: { ...d.anchor } }));
  }

  async loadFromUrl(url = '/gameplay/characters/characters.json') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load story characters (${res.status})`);
    const data = await res.json();
    this.registerDefinitions(data);
    return data;
  }

  /**
   * Spawn all story NPCs onto valid walkable positions for the active map.
   * @param {import('../navigation/PedestrianGraph.js').PedestrianGraph | null} pedGraph
   */
  buildForMap(pedGraph) {
    this.clear();

    for (const def of this._definitions) {
      let x = def.anchor.x;
      let z = def.anchor.z;
      if (pedGraph?.nodeCount > 0) {
        const nearest = pedGraph.nearestNode(x, z);
        if (nearest) {
          x = nearest.x;
          z = nearest.z;
        }
      }

      const npc = new NPC(`story_${def.id}`, x, z, def.color ?? 0xf59e0b);
      npc.state = 'WAITING';
      if (this.scene) {
        this.scene.add(npc.group);
      }

      const pos = { x, y: 0, z };
      const entry = { def, npc, position: pos };
      this.characters.set(def.id, entry);

      this.interactions?.register(
        new Interactable({
          id: `story_npc_${def.id}`,
          type: INTERACTION_TYPES.NPC,
          name: def.name,
          promptLabel: `Talk to ${def.name} (${def.role})`,
          position: pos,
          radius: 3.6,
          showMarker: true,
          markerColor: 0xfacc15,
          onInteract: () => {
            this.events.emit(GAMEPLAY_EVENTS.NPC_INTERACTED, { npcId: def.id, name: def.name });
            this.onInteractCharacter?.(def.id, entry);
          },
          meta: { storyNpcId: def.id },
        })
      );
    }
  }

  getCharacter(charId) {
    return this.characters.get(charId) ?? null;
  }

  clear() {
    for (const [id, entry] of this.characters) {
      this.interactions?.unregister(`story_npc_${id}`);
      if (this.scene && entry.npc.group.parent === this.scene) {
        this.scene.remove(entry.npc.group);
      }
      entry.npc.dispose();
    }
    this.characters.clear();
  }

  dispose() {
    this.clear();
  }
}
