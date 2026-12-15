import { state } from '@core/State.js';
import { eventBus } from '@core/EventBus.js';
import { debounce } from '@common/Common.js';
import { isPlatformWeb } from '@core/Platform.js';

import { WebStorageAdapter } from './adapters/WebStorageAdapter.js';
import { ElectronAdapter } from './adapters/ElectronAdapter.js';
import { STORAGE_CLASS } from './StorageAdapter.js';

/**
 * subscribe options
 * - autoSaveOnChange: true
 * - selfPersisted: false
 * - storageClass: 'default' (see STORAGE_CLASS)
 */

/**
 * @class StorageManager
 * @brief Platform-agnostic persistence layer for all application state modules.
 *
 * Sits between application modules and the storage backend. Each module registers
 * itself via subscribe with a save/load/reset handler triple and a unique key
 * (e.g. `"settings"`, `"projects"`, `"backup"`). StorageManager then handles
 * debounced auto-saving on state changes and immediate saves on explicit requests.
 *
 * The actual read/write is normally delegated to a platform adapter:
 * - **Browser**  -> WebStorageAdapter    (keys are namespaced as `docforge:<key>`;
 *                   localStorage, `storageClass: 'large'` slots and blobs in IndexedDB)
 * - **Electron** -> ElectronAdapter      (file-system based, see key format below)
 *
 * A module can opt out of adapter-backed persistence entirely by subscribing
 * with `{ selfPersisted: true }` (see @par Self-persisted modules below) — its
 * own `save` handler is then responsible for writing the data wherever it
 * belongs, while StorageManager still owns debouncing, ordering and events.
 *
 * @par Key format and folder mapping
 * Keys may contain colon-separated segments to express a hierarchy:
 * `"saves:autosave"`, `"saves:slots:slot1"`, etc.
 * On file-system platforms each segment becomes a directory level:
 * | Key                    | Path (Electron / Windows)                        |
 * |------------------------|--------------------------------------------------|
 * | `"settings"`           | `%APPDATA%/docforge/settings`                    |
 * | `"saves:autosave"`     | `%APPDATA%/docforge/saves/autosave`              |
 * | `"saves:slots:slot1"`  | `%APPDATA%/docforge/saves/slots/slot1`           |
 *
 * In the browser adapter the key is stored verbatim as a namespaced localStorage
 * or IndexedDB key (`docforge:saves:slots:slot1`) — no folder structure is created.
 *
 * Multiple independent datasets (settings, saves, backups, …) are supported — each
 * registered key maps to its own isolated storage slot in the adapter.
 *
 * @par Self-persisted modules
 * Some modules don't belong in the generic app-data slot at all — e.g. a project
 * that must be written back to a user-chosen `project.sourcePath` via its own
 * I/O layer, not to `%APPDATA%/docforge/<key>`. For these, subscribe with
 * `{ selfPersisted: true }`:
 *
 * @code
 * storageManager.subscribe('projects', {
 *   save: () => saveDocument(getOpenProject()),  // writes itself, returns boolean
 *   load: () => {},                              // no auto-load on boot
 *   reset: () => {},
 * }, { selfPersisted: true });
 * @endcode
 *
 * With `selfPersisted: true`:
 * - `save`'s return value is treated directly as the success boolean — it is
 *   NOT passed to `_storageAdapter.save()`, and no merge-on-recovery logic runs
 *   for this key.
 * - `load`/`reset` behave as normal, but since nothing is ever written to the
 *   adapter slot for this key, `load` will simply never fire from
 *   `loadNow()`/`_loadAll()` (the slot is always empty from the adapter's point
 *   of view) — loading such data is expected to be driven by an explicit,
 *   user-triggered action elsewhere (e.g. `openDocument()`).
 * - Debounced auto-save, `save:request(:key)`, and `save:complete(:key)` events
 *   all continue to run centrally through StorageManager exactly as before.
 *
 * @par Event contract
 * | Direction | Event                  | Description                             |
 * |-----------|------------------------|-----------------------------------------|
 * | consumed  | `state:change`         | Schedules a debounced auto-save         |
 * | consumed  | `settings:change`      | Schedules a debounced auto-save         |
 * | consumed  | `save:request`         | Triggers an immediate full flush        |
 * | consumed  | `save:request:<key>`   | Triggers an immediate single-key save   |
 * | emitted   | `save:complete`        | Fired after a successful full flush     |
 * | emitted   | `save:complete:<key>`  | Fired after a successful single save    |
 * | emitted   | `reset:complete`       | Fired after a successful full reset     |
 * | emitted   | `reset:complete:<key>` | Fired after a successful single reset   |
 */
export class StorageManager {
  constructor() {
    this._initCalled = false;
    this._subscribed = new Map();
    this._autoSaveDebounce = null;
    this._autoSaveDelayMs = 800;
    this._storageAdapter = isPlatformWeb()
      ? new WebStorageAdapter()
      : new ElectronAdapter();
    this._isLoaded = false;
    this._loadFailedFor = new Set();
    // waits for every load to finish before save
    this._loadPromise = null;
  }

  /**
   * @brief Wires up global event subscriptions.
   *
   * Must be called once during application bootstrap before any state changes
   * occur. Subsequent calls are ignored.
   */
  init() {
    if (this._initCalled) {
      console.warn('[StorageManager] init() called more than once - ignoring.');
      return;
    }

    eventBus.on('state:change', () => this._scheduleAutoSave());
    eventBus.on('settings:change', () => this._scheduleAutoSave());
    eventBus.on('save:request', () => this.saveNow());
    this._initCalled = true;
  }

  /**
   * @brief Registers a module for managed persistence.
   *
   * The module is identified by key, which doubles as the storage slot name
   * passed to the adapter (unless `selfPersisted: true`, see below). Keys may
   * use colon-separated segments to express a folder hierarchy on file-system
   * platforms:
   *
   * @code
   * storageManager.subscribe('settings',          handlers); // flat
   * storageManager.subscribe('saves:autosave',    handlers); // one level deep
   * storageManager.subscribe('saves:slots:slot1', handlers); // two levels deep
   * @endcode
   *
   * On Electron each segment maps to a directory:
   * `saves:slots:slot1` -> `%APPDATA%/docforge/data/slots/slot1`.
   * In the browser the key is stored verbatim in localStorage (or IndexedDB):
   * `docforge:slots:slot1`.
   *
   * A `save:request:<key>` listener is also registered so the module can trigger
   * its own isolated save without flushing unrelated modules.
   *
   * @par Handler signatures
   * @example
   * // save — Called by StorageManager to obtain a snapshot.
   * // Must return a plain JSON-serialisable object. Return null/undefined to skip.
   * // If options.selfPersisted is true, save() instead does its own writing and
   * // returns a boolean indicating success.
   * save: () => ({ ...myState })
   *
   * // load — Called by StorageManager after reading from the adapter.
   * // Receives the deserialised snapshot and must apply it to in‑memory state.
   * // Never called if the slot is empty (first run / after reset / selfPersisted).
   * load: (data: object) => void
   *
   * // reset — Called to wipe in‑memory state back to defaults.
   * // StorageManager clears the storage slot separately after this call
   * // (skipped for selfPersisted keys, since there is no adapter slot to clear).
   * reset: () => void
   *
   * // merge — Optional recovery handler invoked exactly once when a module
   * // failed to load at startup (e.g. due to a corrupted file). It receives the
   * // on‑disk snapshot that could not be applied and the in‑memory snapshot
   * // that is about to be written. Must return the final, merged object that
   * // will be persisted. If omitted, a shallow `{ ...old, ...new }` merge is used.
   * // Not used for selfPersisted keys.
   * merge: (storedData: object, memoryData: object) => object
   *
   * @param {string}   key       Colon-separated storage path for this module's slot.
   * @param {object}   handlers  Handler object containing the required callbacks.
   * @param {() => object|boolean}                    handlers.save   Returns a JSON-serialisable snapshot, or (selfPersisted) a success boolean.
   * @param {(data: object) => void}                  handlers.load   Applies a deserialised snapshot.
   * @param {() => void}                              handlers.reset  Restores in‑memory defaults.
   * @param {(stored: object, current: object) => object} [handlers.merge] Optional merge strategy for recovery.
   * @param {object} [options] Optional params to change behaviour.
   * @param {boolean} [options.autoSaveOnChange=true]  Whether `state:change` should trigger auto-save for this key.
   * @param {boolean} [options.selfPersisted=false]    If true, `save()` handles its own persistence and returns a success boolean; StorageManager will not pass its return value to `_storageAdapter`.
   * @param {string}  [options.storageClass='default'] What kind of data the slot holds (`STORAGE_CLASS`), the adapter decides where it goes (web: `large` -> IndexedDB).
   */
  subscribe(key, { save, load, reset, merge = null }, options) {
    if (key)
      eventBus.on(`save:request:${key}`, () => this.saveNow(key));

    if (this._subscribed.has(key)) {
      console.warn(`[StorageManager] subscribe() an entry with the key '${key}' is alread definied and will be overwritten`);
    }

    this._subscribed.set(key, { save, load, reset, merge, options: {
      autoSaveOnChange: options?.autoSaveOnChange ?? true,
      selfPersisted: options?.selfPersisted ?? false,
      storageClass: options?.storageClass ?? STORAGE_CLASS.default,
    }});
  }

  /**
   * @brief Unregisters a module and removes its event listener.
   *
   * After this call the key is no longer included in full flushes and its
   * `save:request:<key>` listener is removed from the event bus. The persisted
   * data in the adapter slot is left untouched call reset first if you
   * want to clear it as well.
   *
   * @param {string} key  Storage slot to unregister.
   */
  unsubscribe(key) {
    if (!key)
      return;

    if (!this._subscribed.has(key)) {
      console.warn(`[StorageManager] unsubscribe('${key}') — key was never registered.`);
      return;
    }

    eventBus.off(`save:request:${key}`);
    this._subscribed.delete(key);
  }

  /**
   * @brief Persists state immediately, bypassing the auto-save debounce.
   *
   * Cancels any pending auto-save timer before writing. Pass a key to save
   * only that module's slot (e.g. just `"settings"`), or omit it to flush every
   * registered module to its own slot in one pass.
   * Emits `save:complete` (or `save:complete:<key>`) after the write.
   *
   * @param  {string|null} key  Storage slot to save, or null for a full flush.
   * @return {boolean}          True if all targeted writes succeeded.
   */
  async saveNow(key = null, { autoSave = false } = {}) {
    if (this._autoSaveDebounce)
      this._autoSaveDebounce.cancel();

    if (this._loadPromise)
      await this._loadPromise;

    const result = key ? await this._saveSingle(key, { autoSave }) : await this._saveAll({ autoSave });
    eventBus.emit(`save:complete${key ? ':' + key : ''}`);
    return result;
  }

  /**
   * @brief Loads persisted state immediately.
   *
   * Cancels any pending auto-save timer before reading to avoid a stale write
   * overwriting freshly loaded data. Pass a key to restore only that module
   * (e.g. just `"backup"`), or omit it to restore all registered modules.
   *
   * Silently no-ops for any slot that has no data yet (e.g. first launch, or
   * a selfPersisted key, which never has adapter-side data).
   *
   * @param {string|null} key  Storage slot to load, or null to load all.
   */
  async loadNow(key = null) {
    if (this._autoSaveDebounce)
      this._autoSaveDebounce.cancel();

    // Already loading (e.g. called twice concurrently on boot) - just
    // piggyback on the same in-flight promise instead of starting a second read.
    if (this._loadPromise)
      return this._loadPromise;

    this._loadPromise = (key ? this._loadSingle(key) : this._loadAll())
      .finally(() => {
        this._isLoaded = true;
        this._loadPromise = null;
      });

    return this._loadPromise;
  }

  /**
   * @brief Resets one or all modules to their default state and clears storage.
   *
   * Calls the module's `reset` handler to wipe in-memory state, then removes the
   * corresponding slot from the adapter (skipped for selfPersisted keys, which
   * have no adapter slot). Pass a key to target a single module, or omit it to
   * reset every registered module.
   * Emits `reset:complete` (or `reset:complete:<key>`) after the operation.
   *
   * @param {string|null} key  Storage slot to reset, or null to reset all.
   */
  async reset(key = null) {
    if (this._autoSaveDebounce)
      this._autoSaveDebounce.cancel();

    if (key)
      await this._resetSingle(key);
    else
      await this._resetAll();

    eventBus.emit(`reset:complete${key ? ':' + key : ''}`);
  }

  /**
   * @brief Saves a one-shot snapshot without prior registration.
   *
   * Useful for temporary or dynamic data (e.g. tmp files, session caches) that
   * do not need to participate in auto-saving or full flushes. The slot name
   * follows the same colon-separated key format as subscribe.
   *
   * @param  {string} key   Storage slot name (e.g. `"tmp:preview"`).
   * @param  {object} data  JSON-serialisable snapshot to persist.
   * @param  {import('./StorageAdapter.js').StorageSlotOptions} [options]  e.g. `{ storageClass: 'large' }`
   * @return {boolean}      True if the adapter write succeeded.
   */
  async saveOnce(key, data, options = {}) {
    if (!key || !data) {
      console.error('[StorageManager] saveOnce() requires both a key and data.');
      return false;
    }
    return await this._storageAdapter.save(data, key, options);
  }

  /**
   * @brief Loads a one-shot snapshot without prior registration.
   *
   * Counterpart to saveOnce. Returns null if the slot is empty or the
   * read fails, so callers can safely treat null as "not found".
   *
   * @param  {string}      key  Storage slot name (e.g. `"tmp:preview"`).
   * @param  {import('./StorageAdapter.js').StorageSlotOptions} [options]  Same as for saveOnce.
   * @return {object|null}      The deserialised snapshot, or null if not found.
   */
  async loadOnce(key, options = {}) {
    if (!key) {
      console.error('[StorageManager] loadOnce() requires a key.');
      return null;
    }
    return await this._storageAdapter.load(key, options);
  }

  /**
   * @brief Clears a one-shot slot without prior registration.
   *
   * Removes the adapter slot for key. Safe to call even if the slot does
   * not exist — the adapter will silently no-op.
   *
   * @param  {string}  key  Storage slot name (e.g. `"tmp:preview"`).
   * @param  {import('./StorageAdapter.js').StorageSlotOptions} [options]  Same as for saveOnce.
   * @return {boolean}      True if the adapter clear succeeded.
   */
  async clearOnce(key, options = {}) {
    if (!key) {
      console.error('[StorageManager] clearOnce() requires a key.');
      return false;
    }
    return await this._storageAdapter.clear(key, options);
  }

  /**
   * @brief Stores binary data (e.g. an image) under a colon-separated key.
   * Web: IndexedDB, Electron: a file in the userData folder.
   * @param  {string} key   e.g. `"assets:<projectId>:<hash>"`
   * @param  {Blob}   blob
   * @return {Promise<boolean>}
   */
  async saveBlob(key, blob) {
    if (!key || !(blob instanceof Blob)) {
      console.error('[StorageManager] saveBlob() requires a key and a Blob.');
      return false;
    }
    return await this._storageAdapter.saveBlob(key, blob);
  }

  /**
   * @param  {string} key
   * @return {Promise<Blob|null>} its `type` may be empty, keep the MIME type yourself
   */
  async loadBlob(key) {
    if (!key) {
      console.error('[StorageManager] loadBlob() requires a key.');
      return null;
    }
    return await this._storageAdapter.loadBlob(key);
  }

  /**
   * @param  {string} key
   * @return {Promise<boolean>}
   */
  async deleteBlob(key) {
    if (!key) {
      console.error('[StorageManager] deleteBlob() requires a key.');
      return false;
    }
    return await this._storageAdapter.deleteBlob(key);
  }

  /**
   * @brief Removes every blob below a key segment (`"assets:<projectId>"`).
   * @param  {string} prefix
   * @return {Promise<boolean>}
   */
  async deleteBlobs(prefix) {
    if (!prefix) {
      console.error('[StorageManager] deleteBlobs() requires a prefix.');
      return false;
    }
    return await this._storageAdapter.deleteBlobs(prefix);
  }

  /**
   * @brief Schedules a debounced auto-save across all registered modules.
   *
   * Each call resets the timer, so rapid state changes only result in a single
   * full flush once the stream of changes settles for _autoSaveDelayMs ms.
   *
   * @internal
   */
  _scheduleAutoSave() {
    if (!this._isLoaded)
      return; 

    if (this._autoSaveDebounce)
      this._autoSaveDebounce.cancel();
    else
      this._autoSaveDebounce = debounce(() => this.saveNow(null, { autoSave: true, }), this._autoSaveDelayMs);

    this._autoSaveDebounce();
  }

  /**
   * @brief Flushes every registered module to its own storage slot.
   *
   * Delegates each write to _saveSingle. Continues on failure so a broken
   * module (e.g. a corrupted backup handler) does not block others from saving.
   *
   * @return {boolean} True only if every slot was written successfully.
   * @internal
   */
  async _saveAll({ autoSave = false }) {
    const results = await Promise.all(
      Array.from(this._subscribed.entries())
        .map(([key, handlers]) => this._saveSingle(key, { handlers: handlers, autoSave: autoSave }))
    );
    return results.every(Boolean);
  }

  /**
   * @brief Restores every registered module from its own storage slot.
   *
   * Delegates each read to _loadSingle. Continues on failure so a missing
   * slot (e.g. `"backup"` not yet written) does not block other modules.
   *
   * @internal
   */
  async _loadAll() {
    const results = await Promise.allSettled(
      Array.from(this._subscribed.entries())
        .map(([key, handlers]) => this._loadSingle(key, handlers))
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('[StorageManager] A module failed to load:', result.reason);
      }
    }
  }

  /**
   * @brief Resets every registered module and clears all storage slots.
   * @internal
   */
  async _resetAll() {
    await Promise.all(
      Array.from(this._subscribed.entries())
        .map(([key, handlers]) => this._resetSingle(key, handlers))
    );
  }

  /**
   * @brief Saves a single module to its adapter slot.
   *
   * Calls the module's `save` handler. For normal modules the returned
   * snapshot is passed to the adapter together with key as the slot name; the
   * adapter handles the platform-specific key formatting (e.g.
   * `docforge:settings` in localStorage). For `selfPersisted` modules, `save()`
   * is expected to have already written the data itself, and its return value
   * is used directly as the success boolean — the adapter and the
   * load-failure merge path are both skipped entirely.
   * If handlers is omitted the entry is looked up by key.
   *
   * @param  {string}      key       Storage slot name (e.g. `"settings"`).
   * @param  {object|null} handlers  Pre-resolved handler object, or null to look up.
   * @return {boolean}               True if the write (adapter- or self-managed) succeeded.
   * @internal
   */
  async _saveSingle(key, { handlers = null, autoSave = false, }) {
    if (!key)
      return false;

    const handler = handlers ?? this._subscribed.get(key);
    if (!handler) {
      console.error(`[StorageManager] Failed to save ${key}, entry doesn't exist!`);
      return false;
    }

    if (!handler.save) {
      console.error(`[StorageManager] Failed to save ${key}, save handler is invalid!`);
      return false;
    }

    if (handler.options?.autoSaveOnChange === false && autoSave === true)
      return true;

    const data = await handler.save();

    // Self-persisted modules write themselves; save()'s return value IS the
    // success boolean, it never touches _storageAdapter or the merge path.
    if (handler.options?.selfPersisted)
      return Boolean(data);

    if (!data)
      return false;

    // if load for key faild try merging it with the stored key
    let finalData = data;
    if (this._loadFailedFor.has(key)) {
      const existing = await this._storageAdapter.load(key, handler.options);
      if (existing) {
        const mergeFn = handler.merge || ((a, b) => ({ ...a, ...b }));
        finalData = mergeFn(existing, data);
      }
      this._loadFailedFor.delete(key);
    }

    return this._storageAdapter.save(finalData, key, handler.options);
  }

  /**
   * @brief Loads a single module from its adapter slot.
   *
   * Reads the stored snapshot from the adapter using key as the slot name,
   * then passes the deserialised object to the module's `load` handler.
   * Silently returns if the slot is empty (first run, after a reset, or a
   * `selfPersisted` key — which never has adapter-side data, so `load` simply
   * never fires here).
   * If handlers is omitted the entry is looked up by key.
   *
   * @param {string}      key       Storage slot name (e.g. `"projects"`).
   * @param {object|null} handlers  Pre-resolved handler object, or null to look up.
   * @internal
   */
  async _loadSingle(key, handlers = null) {
    if (!key)
      return;

    const handler = handlers ?? this._subscribed.get(key);
    if (!handler) {
      console.error(`[StorageManager] Failed to load ${key}, entry doesn't exist!`);
      return;
    }
    if (!handler.load) {
      console.error(`[StorageManager] Failed to load ${key}, load handler is invalid!`);
      return;
    }

    try {
      const data = await this._storageAdapter.load(key, handler.options);
      if (!data)
        return;
      
      await handler.load(data);
    } catch (err) {
      this._loadFailedFor.add(key);
      console.error(`[StorageManager] Exception while loading "${key}":`, err);
    }
  }

  /**
   * @brief Resets a single module and removes its adapter slot.
   *
   * Calls the module's `reset` handler to restore in-memory defaults, then
   * calls `adapter.clear(key)` to remove the persisted slot entirely — skipped
   * for `selfPersisted` keys, since there is no adapter slot for them to clear.
   * Both steps (reset handler / adapter clear) are attempted independently for
   * normal keys — a missing `reset` handler is skipped but the storage slot is
   * still cleared, and vice versa.
   *
   * @param {string}      key       Storage slot name (e.g. `"backup"`).
   * @param {object|null} handlers  Pre-resolved handler object, or null to look up.
   * @internal
   */
  async _resetSingle(key, handlers = null) {
    if (!key)
      return;

    const handler = handlers ?? this._subscribed.get(key);
    if (!handler) {
      console.error(`[StorageManager] Failed to reset ${key}, entry doesn't exist!`);
      return;
    }

    if (handler.reset)
      handler.reset();

    if (handler.options?.selfPersisted)
      return;

    const result = await this._storageAdapter.clear(key, handler.options);
    if (!result)
      console.warn(`[StorageManager] Failed to clear storage for ${key}`);
  }
}

export const storageManager = new StorageManager();