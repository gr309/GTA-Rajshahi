import { CHUNK_STATES } from './WorldChunk.js';

/**
 * Asynchronous chunk fetcher with AbortController cancellation,
 * request deduplication, bounded concurrency, and dev failure simulation.
 */
export class ChunkLoader {
  /** @param {{ baseUrl: string, maxConcurrent?: number }} opts */
  constructor(opts) {
    this.baseUrl = opts.baseUrl.replace(/\/$/, '');
    this.maxConcurrent = opts.maxConcurrent ?? 3;
    /** @type {Map<string, AbortController>} */
    this._inFlight = new Map();
    /** @type {Set<string>} */
    this.simulatedFailures = new Set();
  }

  get inFlightCount() {
    return this._inFlight.size;
  }

  /**
   * Fetch chunk JSON asynchronously. Deduplicates concurrent loads for the same chunk.
   * @param {import('./WorldChunk.js').WorldChunk} chunk
   */
  async loadChunkData(chunk) {
    if (this._inFlight.has(chunk.id) || chunk.data) {
      return chunk.data;
    }

    const ac = new AbortController();
    this._inFlight.set(chunk.id, ac);
    chunk.state = CHUNK_STATES.FETCHING;
    chunk.error = null;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      if (this.simulatedFailures.has(chunk.id)) {
        throw new Error(`Simulated chunk load failure for ${chunk.id}`);
      }
      const url = `${this.baseUrl}/${chunk.file}`;
      const res = await fetch(url, { signal: ac.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading ${chunk.id}`);
      }
      const json = await res.json();
      chunk.data = json;
      chunk.fetchMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
      chunk.state = CHUNK_STATES.READY;
      return json;
    } catch (err) {
      if (err?.name === 'AbortError') {
        chunk.state = CHUNK_STATES.UNLOADED;
        return null;
      }
      chunk.error = err?.message || 'Chunk fetch failed';
      chunk.state = CHUNK_STATES.ERROR;
      throw err;
    } finally {
      this._inFlight.delete(chunk.id);
    }
  }

  abortChunk(chunkId) {
    const ac = this._inFlight.get(chunkId);
    if (ac) {
      ac.abort();
      this._inFlight.delete(chunkId);
    }
  }

  abortAll() {
    for (const ac of this._inFlight.values()) ac.abort();
    this._inFlight.clear();
  }
}
