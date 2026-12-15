import { session } from '@core/SessionState.js';

/** Namespace of every storage key. */
export const STORAGE_KEY = 'docforge';

/**
 * What kind of data a storage slot holds, passed as `options.storageClass`.
 * Each adapter decides what to do with it:
 * - **WebStorageAdapter**: `large` goes to IndexedDB, `default` to localStorage
 * - **ElectronAdapter**:   ignored, every slot is a file
 */
export const STORAGE_CLASS = Object.freeze({
  default: 'default',
  /** can grow big, e.g. whole projects */
  large: 'large',
});

/**
 * @typedef {Object} StorageSlotOptions
 * @property {string} [storageClass='default'] - @see STORAGE_CLASS
 */

/**
 * @class StorageAdapter
 * @brief Abstract base class for all platform-specific storage backends.
 *
 * Defines the interface that StorageManager depends on. Concrete adapters
 * implement save / load / clear of JSON slots and the blob methods for
 * binary data (e.g. images) for their platform: localStorage and IndexedDB
 * in the browser, the file system in Electron.
 *
 * Do not instantiate directly; extend and implement the methods.
 */
export class StorageAdapter {
  constructor() {
    if (new.target === StorageAdapter) {
      throw new Error('StorageAdapter is abstract and cannot be instantiated directly');
    }
  }

  /**
   * @brief Persists a state snapshot to the storage backend.
   *
   * @param  {object}             stateSnapshot  JSON-serialisable data to persist.
   * @param  {string|null}        name           Storage slot name, or null for the root slot.
   * @param  {StorageSlotOptions} [options]
   * @return {boolean|Promise<boolean>}          True if the write succeeded.
   */
  save(stateSnapshot, name = null, options = {}) {
    throw new Error('save() must be implemented');
  }

  /**
   * @brief Reads a previously persisted snapshot from the storage backend.
   *
   * Returns null if the slot is empty or the read fails, so callers can treat
   * null as "not found" without additional error handling.
   *
   * @param  {string|null}        name       Storage slot name, or null for the root slot.
   * @param  {StorageSlotOptions} [options]  Must match the options of the save.
   * @return {object|null|Promise<object|null>}
   */
  load(name = null, options = {}) {
    throw new Error('load() must be implemented');
  }

  /**
   * @brief Removes a storage slot from the backend entirely.
   *
   * Safe to call even if the slot does not exist.
   *
   * @param  {string|null}        name       Storage slot name, or null for the root slot.
   * @param  {StorageSlotOptions} [options]  Must match the options of the save.
   * @return {boolean|Promise<boolean>}      True if the clear succeeded.
   */
  clear(name = null, options = {}) {
    throw new Error('clear() must be implemented');
  }

  /**
   * @brief Stores binary data under a colon-separated key (same format as slot names).
   * @param  {string} name
   * @param  {Blob}   blob
   * @return {Promise<boolean>}
   */
  async saveBlob(name, blob) {
    throw new Error('saveBlob() must be implemented');
  }

  /**
   * @brief Reads binary data. The blob's `type` may be empty: callers that
   * need it keep the MIME type themselves.
   * @param  {string} name
   * @return {Promise<Blob|null>} null if missing or the read fails
   */
  async loadBlob(name) {
    throw new Error('loadBlob() must be implemented');
  }

  /**
   * @param  {string} name
   * @return {Promise<boolean>} true also if it didn't exist
   */
  async deleteBlob(name) {
    throw new Error('deleteBlob() must be implemented');
  }

  /**
   * @brief Removes every blob below a key segment, e.g. `assets:<projectId>`
   * removes `assets:<projectId>:<hash>`.
   * @param  {string} prefix
   * @return {Promise<boolean>}
   */
  async deleteBlobs(prefix) {
    throw new Error('deleteBlobs() must be implemented');
  }

  /**
   * @brief Builds the final storage key or path for a given slot name.
   *
   * Strips any character that is not alphanumeric, a colon, underscore, or
   * hyphen, then prepends the global namespace `docforge`. Colon segments are
   * interpreted differently per adapter:
   * - **WebStorageAdapter** — kept as-is: `docforge:saves:slots:slot1`
   * - **ElectronAdapter**   — colons become path separators:
   *   `%APPDATA%/docforge/saves/slots/slot1`
   *
   * @param  {string|null} name  Colon-separated slot name, or null for the root key.
   * @return {string}            The fully-qualified storage key or file-system path.
   * @internal
   */
  _buildStorageKey(name) {
    const isDev = session.get('isDev') ?? false;
    const safeName = name ? String(name).replace(/[^a-z0-9:_-]/gi, '') : '';
    return `${STORAGE_KEY}${isDev ? ':dev:': ''}${safeName ? ':' + safeName : ''}`;
  }
}
