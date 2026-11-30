export const CHUNK_STATES = {
  UNLOADED: 'UNLOADED',
  QUEUED: 'QUEUED',
  FETCHING: 'FETCHING',
  PROCESSING: 'PROCESSING',
  READY: 'READY',
  ACTIVE: 'ACTIVE',
  UNLOADING: 'UNLOADING',
  ERROR: 'ERROR',
};

/**
 * Represents a single deterministic 250x250m spatial chunk and its owned 3D/collider resources.
 */
export class WorldChunk {
  /**
   * @param {{ id: string, cx: number, cz: number, file: string, worldBounds: any, geoBounds?: any }} meta
   */
  constructor(meta) {
    this.id = meta.id;
    this.cx = meta.cx;
    this.cz = meta.cz;
    this.file = meta.file;
    this.worldBounds = meta.worldBounds;
    this.geoBounds = meta.geoBounds ?? null;

    this.state = CHUNK_STATES.UNLOADED;
    this.data = null;
    /** @type {import('three').Group | null} */
    this.group = null;
    this.error = null;
    this.lastActiveAt = 0;
    this.fetchMs = 0;
    this.buildMs = 0;
    this.colliderCount = 0;
  }
}
