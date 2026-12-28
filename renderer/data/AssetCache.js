// Loaded assets of a project as object URLs, see getAssetCache.
//
// Each asset is loaded only once (shared promise). Loads wait in a priority queue
// and run at most ASSET_LOAD_BATCH_SIZE at a time; loads already running keep
// going, queued ones can move up (prioritize). The open project preloads all its
// assets in the background, the assets of the open entry come first.
// Object URLs live until the cache is disposed (the project is closed or replaced).

import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { findNode, getOpenProject } from '@data/ProjectManager.js';
import { findAsset, findAssetByName, findAssetLinks, getAssetBlob } from '@data/AssetManager.js';

/** Queue priorities, higher loads first. */
export const ASSET_PRIORITY = Object.freeze({
  background: 0,  // preload
  entry:      10, // linked by the open entry
  needed:     20, // the builder waits for it
});

/** Loads running at the same time. */
const ASSET_LOAD_BATCH_SIZE = 4;

/**
 * @typedef {Object} LoadedAsset
 * @property {string} url  - object URL, valid until the cache is disposed
 * @property {Blob}   blob
 */

export class AssetCache {
  /** @param {Object} project */
  constructor(project) {
    this._project = project;
    /** @type {Map<string, { state: 'queued'|'loading'|'loaded'|'missing', priority: number, order: number,
     *   promise: Promise<LoadedAsset|null>, resolve: Function, result: LoadedAsset|null }>} */
    this._entries = new Map();
    this._running = 0;
    this._order = 0;
    this._disposed = false;
  }

  /** @returns {string|null} object URL if loaded */
  getUrl(assetId) {
    return this._entries.get(assetId)?.result?.url ?? null;
  }

  /** @returns {boolean} loaded already and not found */
  isMissing(assetId) {
    return this._entries.get(assetId)?.state === 'missing';
  }

  /** @returns {Blob|null} bytes if loaded */
  getBlob(assetId) {
    return this._entries.get(assetId)?.result?.blob ?? null;
  }

  /**
   * Loads an asset, or raises the priority of its queued load.
   * @param {string} assetId
   * @param {number} [priority]
   * @returns {Promise<LoadedAsset|null>} null if the asset or its bytes are not found
   */
  load(assetId, priority = ASSET_PRIORITY.needed) {
    if (this._disposed)
      return Promise.resolve(null);

    let entry = this._entries.get(assetId);
    if (entry) {
      if (entry.state === 'queued' && priority > entry.priority)
        entry.priority = priority;
    } else {
      let resolve;
      const promise = new Promise(r => { resolve = r; });
      entry = { state: 'queued', priority, order: this._order++, promise, resolve, result: null };
      this._entries.set(assetId, entry);
    }
    this._pump();
    return entry.promise;
  }

  /** Moves queued loads of these assets up (and queues them if new). */
  prioritize(assetIds, priority = ASSET_PRIORITY.entry) {
    for (const id of assetIds)
      this.load(id, priority);
  }

  /** Queues every asset of the project in the background. */
  preloadAll() {
    for (const asset of this._project.assets ?? [])
      this.load(asset.id, ASSET_PRIORITY.background);
  }

  /** Forgets a loaded asset, e.g. after its bytes were replaced or it was removed. */
  invalidate(assetId) {
    const entry = this._entries.get(assetId);
    if (!entry || entry.state === 'queued' || entry.state === 'loading')
      return;
    if (entry.result)
      URL.revokeObjectURL(entry.result.url);
    this._entries.delete(assetId);
  }

  /** Revokes all object URLs, queued loads resolve with null. */
  dispose() {
    this._disposed = true;
    for (const entry of this._entries.values()) {
      if (entry.result)
        URL.revokeObjectURL(entry.result.url);
      if (entry.state === 'queued')
        entry.resolve(null);
    }
    this._entries.clear();
  }

  _pump() {
    while (!this._disposed && this._running < ASSET_LOAD_BATCH_SIZE) {
      const next = this._nextQueued();
      if (!next)
        return;
      this._run(...next);
    }
  }

  /** @returns {[string, Object]|null} the queued entry with the highest priority, oldest first */
  _nextQueued() {
    let best = null;
    for (const item of this._entries) {
      const entry = item[1];
      if (entry.state !== 'queued')
        continue;
      if (!best || entry.priority > best[1].priority
        || (entry.priority === best[1].priority && entry.order < best[1].order))
        best = item;
    }
    return best;
  }

  async _run(assetId, entry) {
    entry.state = 'loading';
    this._running++;

    let blob = null;
    try {
      const asset = findAsset(this._project, assetId);
      blob = asset ? await getAssetBlob(this._project, asset) : null;
    } catch (error) {
      console.error(`[AssetCache] failed to load asset ${assetId}:`, error);
    }

    this._running--;
    if (this._disposed) {
      entry.resolve(null);
      return;
    }

    entry.result = blob ? { url: URL.createObjectURL(blob), blob } : null;
    entry.state = blob ? 'loaded' : 'missing';
    entry.resolve(entry.result);
    if (blob)
      eventBus.emit('asset:loaded', { project: this._project, assetId });
    this._pump();
  }
}

/**
 * The asset cache of a project, created on first use. The cache of the open
 * project is disposed when it is closed or replaced (initAssetCache); a cache
 * of another project must be disposed by the caller (disposeAssetCache).
 * @param {Object} project
 * @returns {AssetCache}
 */
export function getAssetCache(project) {
  project.session ??= {};
  project.session.assetCache ??= new AssetCache(project);
  return project.session.assetCache;
}

/** @param {Object} project */
export function disposeAssetCache(project) {
  project?.session?.assetCache?.dispose();
  if (project?.session)
    project.session.assetCache = null;
}

/**
 * Answers the 'assets:pending' message of a document runtime (SharedRuntime.js):
 * loads each asset with priority `needed` and sends its URL back. Only for the
 * open project (its cache is disposed on close).
 * @param {MessageEvent} event - from a preview iframe of the app
 * @param {Object} project - the project the document was built from
 * @returns {boolean} the message was an asset request
 */
export function answerAssetRequest(event, project) {
  const msg = event.data;
  if (msg?.source !== 'doc-assets' || msg.type !== 'assets:pending')
    return false;
  if (!Array.isArray(msg.ids) || !project || project !== getOpenProject())
    return true;

  const cache = getAssetCache(project);
  for (const assetId of msg.ids) {
    cache.load(assetId, ASSET_PRIORITY.needed).then(loaded =>
      event.source?.postMessage({ source: 'doc-assets', type: 'asset', assetId, url: loaded?.url ?? null }, '*'));
  }
  return true;
}

let _openProject = null;

/** Preloads the assets of the open project, the open entry first. Call once at startup. */
export function initAssetCache() {
  eventBus.on('session:change:openProject', ({ value }) => {
    if (value === _openProject)
      return;
    disposeAssetCache(_openProject);
    _openProject = value ?? null;
    if (_openProject) {
      _prioritizeOpenEntry();
      getAssetCache(_openProject).preloadAll();
    }
  });
  eventBus.on('session:change:activeNodeId', () => _prioritizeOpenEntry());
}

function _prioritizeOpenEntry() {
  if (!_openProject)
    return;
  const node = findNode(session.get('activeNodeId'));
  if (!node?.content)
    return;
  const ids = findAssetLinks(node.content)
    .map(name => findAssetByName(_openProject, name)?.id)
    .filter(Boolean);
  getAssetCache(_openProject).prioritize(ids, ASSET_PRIORITY.entry);
}
