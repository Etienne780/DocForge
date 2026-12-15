import { StorageAdapter, STORAGE_CLASS } from '../StorageAdapter';
import { IDB_STORES, isIndexedDbAvailable, idbGet, idbPut, idbDelete, idbDeleteByPrefix } from '../IndexedDb.js';

/**
 * Browser storage: small slots in localStorage, `large` slots and blobs in
 * IndexedDB (localStorage only holds a few MB). Large slots are stored as
 * JSON strings, so they load exactly like localStorage / Electron slots.
 * A large slot that is still in localStorage (saved before it was large) is
 * moved to IndexedDB on its first load. Without IndexedDB, large slots fall
 * back to localStorage and blobs are not supported.
 */
export class WebStorageAdapter extends StorageAdapter {
  constructor() {
    super();
    this._persistRequested = false;
  }

  async save(stateSnapshot, name = null, options = {}) {
    const key = this._buildStorageKey(name);
    let json;
    try {
      json = JSON.stringify(stateSnapshot);
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to serialize ${key}:`, error);
      return false;
    }

    if (this._usesIndexedDb(options)) {
      try {
        await idbPut(IDB_STORES.data, key, json);
        this._requestPersistence();
        this._removeLocal(key); // copy from before it was a large slot
        return true;
      } catch (error) {
        console.warn(`[WebStorageAdapter] IndexedDB save of ${key} failed, using localStorage:`, error);
      }
    }

    return this._saveLocal(key, json);
  }

  async load(name = null, options = {}) {
    const key = this._buildStorageKey(name);

    if (this._usesIndexedDb(options)) {
      try {
        const stored = await idbGet(IDB_STORES.data, key);
        if (stored !== undefined)
          return this._parse(stored, key);
        return await this._moveToIndexedDb(key);
      } catch (error) {
        console.warn(`[WebStorageAdapter] IndexedDB load of ${key} failed, using localStorage:`, error);
      }
    }

    return this._parse(localStorage.getItem(key), key);
  }

  async clear(name = null, options = {}) {
    const key = this._buildStorageKey(name);
    let ok = this._removeLocal(key);

    if (this._usesIndexedDb(options)) {
      try {
        await idbDelete(IDB_STORES.data, key);
      } catch (error) {
        console.warn(`[WebStorageAdapter] Failed to clear ${key} in IndexedDB:`, error);
        ok = false;
      }
    }
    return ok;
  }

  async saveBlob(name, blob) {
    if (!isIndexedDbAvailable())
      return false;

    try {
      await idbPut(IDB_STORES.blobs, this._buildStorageKey(name), blob);
      this._requestPersistence();
      return true;
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to save blob ${name}:`, error);
      return false;
    }
  }

  async loadBlob(name) {
    if (!isIndexedDbAvailable())
      return null;

    try {
      const blob = await idbGet(IDB_STORES.blobs, this._buildStorageKey(name));
      return blob instanceof Blob ? blob : null;
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to load blob ${name}:`, error);
      return null;
    }
  }

  async deleteBlob(name) {
    if (!isIndexedDbAvailable())
      return true;

    try {
      await idbDelete(IDB_STORES.blobs, this._buildStorageKey(name));
      return true;
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to delete blob ${name}:`, error);
      return false;
    }
  }

  async deleteBlobs(prefix) {
    if (!isIndexedDbAvailable())
      return true;

    try {
      await idbDeleteByPrefix(IDB_STORES.blobs, this._buildStorageKey(prefix) + ':');
      return true;
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to delete blobs ${prefix}:`, error);
      return false;
    }
  }

  _usesIndexedDb(options) {
    return options?.storageClass === STORAGE_CLASS.large && isIndexedDbAvailable();
  }

  /** Moves a large slot saved in localStorage to IndexedDB, returns its data. */
  async _moveToIndexedDb(key) {
    const stored = localStorage.getItem(key);
    const parsed = this._parse(stored, key);
    if (!parsed)
      return null;

    await idbPut(IDB_STORES.data, key, stored);
    this._removeLocal(key);
    return parsed;
  }

  /** Asks the browser not to evict the data when space runs low (once). */
  _requestPersistence() {
    if (this._persistRequested)
      return;
    this._persistRequested = true;
    navigator.storage?.persist?.().catch(() => {});
  }

  _saveLocal(key, json) {
    try {
      localStorage.setItem(key, json);
      return true;
    } catch (error) {
      if (error?.name === 'QuotaExceededError')
        console.warn(`[WebStorageAdapter] Storage quota exceeded while saving ${key}`);
      else
        console.warn('[WebStorageAdapter] Failed to save to localStorage:', error);
      return false;
    }
  }

  _removeLocal(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.warn('[WebStorageAdapter] Failed to clear localStorage:', error);
      return false;
    }
  }

  _parse(stored, key) {
    if (!stored)
      return null;

    try {
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (error) {
      console.warn(`[WebStorageAdapter] Failed to parse ${key}:`, error);
      return null;
    }
  }
}
