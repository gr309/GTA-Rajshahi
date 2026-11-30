import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Executes data-driven branching dialogue trees and emits completion callbacks.
 */
export class DialogueManager {
  /**
   * @param {import('./DialogueRegistry.js').DialogueRegistry} registry
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   */
  constructor(registry, events) {
    this.registry = registry;
    this.events = events;

    this.activeTree = null;
    this.currentNodeId = null;
    this._onComplete = null;
    this._onUpdate = null;
  }

  get isActive() {
    return Boolean(this.activeTree && this.currentNodeId);
  }

  get currentNode() {
    if (!this.isActive) return null;
    return this.activeTree.nodes?.[this.currentNodeId] ?? null;
  }

  /**
   * Begin a dialogue tree by ID.
   * @param {string} dialogueId
   * @param {((completed: boolean) => void) | null} [onComplete=null]
   */
  start(dialogueId, onComplete = null) {
    const tree = this.registry.get(dialogueId);
    if (!tree) {
      onComplete?.(true);
      return false;
    }

    this.activeTree = tree;
    this.currentNodeId = tree.startNode ?? 'start';
    this._onComplete = onComplete;

    this.events.emit(GAMEPLAY_EVENTS.DIALOGUE_STARTED, {
      dialogueId: tree.id,
      speaker: tree.speaker,
    });
    this._onUpdate?.(this);
    return true;
  }

  /**
   * Select a choice by 0-based index.
   * @param {number} idx
   */
  selectChoice(idx) {
    const node = this.currentNode;
    if (!node || !Array.isArray(node.choices) || !node.choices[idx]) return false;

    const choice = node.choices[idx];
    if (!choice.next) {
      this.close(false);
      return true;
    }

    this.currentNodeId = choice.next;
    this._onUpdate?.(this);
    return true;
  }

  /** Continue from a leaf node (no choices). */
  continue() {
    const node = this.currentNode;
    if (!node) return false;
    if (Array.isArray(node.choices) && node.choices.length > 0) {
      return this.selectChoice(0);
    }
    const completed = node.action === 'COMPLETE_DIALOGUE' || !node.next;
    if (node.next) {
      this.currentNodeId = node.next;
      this._onUpdate?.(this);
      return true;
    }
    this.close(completed);
    return true;
  }

  close(completed = false) {
    if (!this.isActive) return;
    const tree = this.activeTree;
    const cb = this._onComplete;

    this.activeTree = null;
    this.currentNodeId = null;
    this._onComplete = null;

    this.events.emit(GAMEPLAY_EVENTS.DIALOGUE_COMPLETED, {
      dialogueId: tree.id,
      speaker: tree.speaker,
      completed,
    });
    this._onUpdate?.(null);
    cb?.(completed);
  }
}
