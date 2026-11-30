const DB_NAME = 'padma-saves-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const META_STORAGE_KEY = 'padma.saveMeta.v1';

/**
 * Storage abstraction backed by IndexedDB (primary save payloads) + localStorage (slot summaries),
 * with automatic in-memory fallback when browser storage is unavailable (e.g. Node unit tests).
 */
export class IndexedDBStorage {
  constructor() {
    /** @type {IDBDatabase | null} */
    this._db = null;
    /** @type {Map<string, any>} */
    this._memoryFallback = new Map();
    this.usingMemoryFallback = false;
  }

  async _openDB() {
    if (this._db) return this._db;
    if (typeof indexedDB === 'undefined') {
      this.usingMemoryFallback = true;
      return null;
    }

    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
          }
        };
        req.onsuccess = () => {
          this._db = req.result;
          resolve(this._db);
        };
        req.onerror = () => {
          this.usingMemoryFallback = true;
          resolve(null);
        };
      } catch {
        this.usingMemoryFallback = true;
        resolve(null);
      }
    });
  }

  /**
   * Persist save record to IndexedDB (or memory fallback) and update summary metadata.
   * @param {string} slotId
   * @param {any} data
   * @param {any} summary
   */
  async put(slotId, data, summary = null) {
    const db = await this._openDB();
    const record = { ...data, slotId };

    if (!db) {
      this._memoryFallback.set(slotId, structuredClone(record));
      if (summary) this._writeMeta(slotId, summary);
      return { ok: true, backend: 'memory' };
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(record);
        tx.oncomplete = () => {
          if (summary) this._writeMeta(slotId, summary);
          resolve({ ok: true, backend: 'indexeddb' });
        };
        tx.onerror = () => {
          const err = tx.error;
          const isQuota = err?.name === 'QuotaExceededError';
          reject(new Error(isQuota ? 'Browser storage quota exceeded.' : (err?.message || 'IndexedDB write failed.')));
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  /** @param {string} slotId */
  async get(slotId) {
    const db = await this._openDB();
    if (!db) {
      const hit = this._memoryFallback.get(slotId);
      return hit ? structuredClone(hit) : null;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(slotId);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(new Error(req.error?.message || 'IndexedDB read failed.'));
      } catch (err) {
        reject(err);
      }
    });
  }

  /** @param {string} slotId */
  async delete(slotId) {
    const db = await this._openDB();
    this._removeMeta(slotId);
    if (!db) {
      this._memoryFallback.delete(slotId);
      return true;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(slotId);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(new Error(tx.error?.message || 'IndexedDB delete failed.'));
      } catch (err) {
        reject(err);
      }
    });
  }

  /** @returns {Promise<any[]>} */
  async getAll() {
    const db = await this._openDB();
    if (!db) {
      return [...this._memoryFallback.values()].map((v) => structuredClone(v));
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result ?? []);
        req.onerror = () => reject(new Error(req.error?.message || 'IndexedDB list failed.'));
      } catch (err) {
        reject(err);
      }
    });
  }

  _readAllMeta() {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    try {
      const raw = window.localStorage.getItem(META_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _writeMeta(slotId, summary) {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const all = this._readAllMeta();
      all[slotId] = summary;
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Non-fatal if metadata cache fails
    }
  }

  _removeMeta(slotId) {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const all = this._readAllMeta();
      delete all[slotId];
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Non-fatal
    }
  }
}
