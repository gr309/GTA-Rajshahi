import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

/**
 * Tracks campaign chapter progress, completion percentage, and chapter rewards.
 */
export class CampaignManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents} events
   * @param {import('../progression/ProgressionManager.js') | any} progression
   */
  constructor(gameState, events, progression) {
    this.state = gameState;
    this.events = events;
    this.progression = progression;
    /** @type {Map<string, object>} */
    this.chapters = new Map();
    this._unsubs = [];

    this._bindEvents();
  }

  registerChapter(chapterDef) {
    if (chapterDef?.id) {
      this.chapters.set(chapterDef.id, chapterDef);
    }
  }

  async loadChapterFromUrl(url = '/gameplay/campaign/chapter-01.json') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load chapter (${res.status})`);
    const data = await res.json();
    this.registerChapter(data);
    return data;
  }

  _bindEvents() {
    this._unsubs.push(
      this.events.on(GAMEPLAY_EVENTS.MISSION_COMPLETED, ({ mission }) => {
        const ch = this.chapters.get(mission.chapterId);
        if (!ch) return;
        if (this.state.campaign.completedChapterIds.includes(ch.id)) return;

        const completedSet = new Set(this.state.campaign.completedMissionIds);
        const allDone = (ch.missionIds ?? []).every((id) => completedSet.has(id));
        if (allDone) {
          this.state.campaign.completedChapterIds.push(ch.id);
          if (ch.completionReward?.xp) {
            this.progression?.addExperience(ch.completionReward.xp);
          }
          this.events.emit(GAMEPLAY_EVENTS.CHAPTER_COMPLETED, { chapter: ch });
        }
      })
    );
  }

  getChapterProgress(chapterId = 'chapter-01') {
    const ch = this.chapters.get(chapterId);
    const total = ch?.missionIds?.length ?? 10;
    const completedSet = new Set(this.state.campaign.completedMissionIds);
    const done = ch
      ? ch.missionIds.filter((id) => completedSet.has(id)).length
      : completedSet.size;
    return {
      chapterId,
      title: ch?.title ?? 'Chapter 1 — A New Beginning',
      completed: done,
      total,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      isComplete: this.state.campaign.completedChapterIds.includes(chapterId),
    };
  }

  dispose() {
    for (const u of this._unsubs) u();
    this._unsubs = [];
  }
}
