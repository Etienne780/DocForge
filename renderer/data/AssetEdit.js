// Changes of existing assets (asset manager): usages, rename, replace the file, delete;
// info of files put into / changed in assets/ outside the app (syncAssetInfo).
//
// The bytes of a changed asset are kept in memory and marked unsaved first, so undo
// works after a save too (folder: the file is read by name, web: by id).

import { eventBus } from '@core/EventBus.js';
import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import {
  createAsset, findAsset, findAssetByName, findAssetLinks, rewriteAssetLinks, getAssetBlob, setAssetBlob,
  markAssetsUnsaved, markAssetsRemoved, forgetAssetBlob,
} from '@data/AssetManager.js';
import { getAssetCache, ASSET_PRIORITY } from '@data/AssetCache.js';
import { hashBlob, readImageSize, detectAssetPreviewType } from '@data/AssetImport.js';
import { validateName, VALIDATION_TYPE } from '@common/Validations.js';

/**
 * @typedef {Object} AssetUsage
 * @property {string} nodeId
 * @property {string} name    - entry name
 * @property {string} tabName
 */

/**
 * Entries that link to each asset.
 * @param {Object} project
 * @returns {Map<string, AssetUsage[]>} lower case asset name -> entries
 */
export function getAssetUsages(project) {
  const usages = new Map();
  _forEachNode(project, (node, tab) => {
    for (const name of findAssetLinks(node.content)) {
      const key = name.toLowerCase();
      if (!usages.has(key))
        usages.set(key, []);
      usages.get(key).push({ nodeId: node.id, name: node.name, tabName: tab.name });
    }
  });
  return usages;
}

/**
 * Why a name can't be used for an asset (validateName, type ASSET), null if it can.
 * @param {Object} project
 * @param {string} assetId - the asset that gets the name
 * @param {string} name
 * @returns {{ code: string, message: string }|null}
 */
export function checkAssetName(project, assetId, name) {
  return validateName(VALIDATION_TYPE.ASSET, name, {
    isTaken: value => {
      const other = findAssetByName(project, value);
      return !!other && other.id !== assetId;
    },
  });
}

/**
 * Renames an asset and its links in every entry (one undo step).
 * @param {Object} project - the open project
 * @param {string} assetId
 * @param {string} name - checked with checkAssetName()
 * @returns {Promise<boolean>} false if nothing changed
 */
export async function renameAsset(project, assetId, name) {
  const asset = findAsset(project, assetId);
  if (!asset || asset.name === name || checkAssetName(project, assetId, name))
    return false;

  // folder: the bytes are read by name, so they must be in memory before
  await keepAssetBytes(project, [asset]);
  if (project !== getOpenProject())
    return false;

  const oldName = asset.name.toLowerCase();
  const rename = linked => (linked.toLowerCase() === oldName ? name : null);
  const contents = new Map();
  _forEachNode(project, node => {
    const content = rewriteAssetLinks(node.content, rename);
    if (content !== node.content)
      contents.set(node, content);
  });

  notifyOpenProjectChange(() => {
    for (const [node, content] of contents)
      node.content = content;
    asset.name = name;
  }, contents.size ? 'tabs:nodes' : 'assets');
  return true;
}

/**
 * Replaces the bytes of an asset with another file. Name and links stay; the asset
 * gets a new id, so undo brings back the old bytes.
 * @param {Object} project - the open project
 * @param {string} assetId
 * @param {{ name: string, blob: Blob }} file
 * @returns {Promise<'replaced'|'same'|null>} same: the file has the same bytes; null: asset not found
 */
export async function replaceAssetFile(project, assetId, { name, blob }) {
  const asset = findAsset(project, assetId);
  if (!asset)
    return null;

  const hash = await hashBlob(blob);
  if (hash && hash === asset.hash && await getAssetBlob(project, asset))
    return 'same';

  const mime = getMimeTypeByFileName(name) || blob.type || asset.mime;
  const bytes = blob.type === mime ? blob : new Blob([blob], { type: mime });
  const replaced = createAsset({ name: asset.name, mime, size: bytes.size, hash, previewType: asset.previewType });
  const type = replaced.previewType ?? detectAssetPreviewType(project, replaced);
  if (type === 'image')
    replaced.meta = (await readImageSize(bytes)) ?? {};
  else if (type === 'text' && asset.meta?.lang)
    replaced.meta = { lang: asset.meta.lang };

  await keepAssetBytes(project, [asset]);
  if (project !== getOpenProject() || !findAsset(project, assetId))
    return null;

  // before the change event, views load the bytes right away
  setAssetBlob(project, replaced.id, bytes);
  notifyOpenProjectChange(p => {
    p.assets.splice(p.assets.indexOf(asset), 1, replaced);
  }, 'assets');
  markAssetsRemoved(project, [asset.id]);
  return 'replaced';
}

/**
 * Removes assets from the project (one undo step). Their links stay and show "not found".
 * @param {Object} project - the open project
 * @param {string[]} assetIds
 * @returns {Promise<boolean>}
 */
export async function deleteAssets(project, assetIds) {
  const assets = assetIds.map(id => findAsset(project, id)).filter(Boolean);
  if (!assets.length)
    return false;

  await keepAssetBytes(project, assets);
  if (project !== getOpenProject())
    return false;

  const removed = new Set(assets);
  notifyOpenProjectChange(p => {
    p.assets = p.assets.filter(asset => !removed.has(asset));
  }, 'assets');
  markAssetsRemoved(project, assets.map(asset => asset.id));
  return true;
}

// ─── Files changed outside the app ───────────────────────────────────────────

/** Assets whose file changed outside the app: their info is built again even with the same size. */
const _changedFiles = new Set();

/** Info changes waiting for one notify (many assets load one after another). */
const _pendingInfo = { project: null, changes: new Map(), refresh: false, timer: null };
const INFO_FLUSH_DELAY_MS = 100;

/**
 * Size, MIME type, hash and image size of an asset from its loaded bytes. Only built again
 * if the size differs, something is missing or `force`.
 * @param {Object} project
 * @param {Object} asset
 * @param {Blob} blob
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<Object>} the changed fields, empty if none
 */
export async function buildAssetInfoChanges(project, asset, blob, { force = false } = {}) {
  const mime = asset.mime || getMimeTypeByFileName(asset.name) || blob.type || '';
  const type = asset.previewType ?? detectAssetPreviewType(project, { name: asset.name, mime });
  const sizeChanged = force || blob.size !== asset.size;
  const noImageSize = type === 'image' && !(asset.meta?.width > 0 && asset.meta?.height > 0);
  const changes = {};
  if (!sizeChanged && asset.hash && !noImageSize)
    return changes;

  if (mime && mime !== asset.mime)
    changes.mime = mime;
  if (blob.size !== asset.size)
    changes.size = blob.size;
  if (sizeChanged || !asset.hash) {
    const hash = await hashBlob(blob);
    if (hash !== asset.hash)
      changes.hash = hash;
  }
  // the image size only changes with other bytes
  if (type === 'image' && (noImageSize || changes.hash)) {
    const size = await readImageSize(blob);
    if (size && (size.width !== asset.meta?.width || size.height !== asset.meta?.height))
      changes.meta = { ...asset.meta, ...size };
  }
  return changes;
}

/**
 * The file of an asset changed outside the app: its bytes are read again and its info built
 * again, the previews show the new file. Unsaved bytes of the asset stay.
 * @param {Object} project - the open project
 * @param {string} name - file name in assets/
 * @returns {boolean} false if no asset has the file or its bytes are unsaved
 */
export function reloadAssetFile(project, name) {
  const asset = findAssetByName(project, name);
  if (!asset || !forgetAssetBlob(project, asset.id))
    return false;
  _changedFiles.add(asset.id);
  getAssetCache(project).load(asset.id, ASSET_PRIORITY.entry);
  return true;
}

/**
 * Builds the info of every asset the open project loads (background preload) and of changed
 * files. Applied without undo step and unsaved change. Call once at startup.
 */
export function initAssetInfoSync() {
  eventBus.on('asset:loaded', async ({ project, assetId }) => {
    const asset = project === getOpenProject() ? findAsset(project, assetId) : null;
    const blob = asset ? project.session?.assetCache?.getBlob(assetId) : null;
    if (!blob)
      return;
    const force = _changedFiles.delete(assetId);
    try {
      const changes = await buildAssetInfoChanges(project, asset, blob, { force });
      if (Object.keys(changes).length || force)
        _queueInfo(project, asset, changes, force);
    } catch (error) {
      console.error(`[AssetEdit] info of asset "${asset.name}" failed:`, error);
    }
  });
}

/** @param {boolean} refresh - the bytes changed: the previews need the new file even with the same info */
function _queueInfo(project, asset, changes, refresh) {
  if (_pendingInfo.project !== project) {
    _pendingInfo.changes.clear();
    _pendingInfo.refresh = false;
  }
  _pendingInfo.project = project;
  _pendingInfo.changes.set(asset, { ..._pendingInfo.changes.get(asset), ...changes });
  _pendingInfo.refresh ||= refresh;
  _pendingInfo.timer ??= setTimeout(_flushInfo, INFO_FLUSH_DELAY_MS);
}

function _flushInfo() {
  const { project, changes, refresh } = _pendingInfo;
  _pendingInfo.timer = null;
  _pendingInfo.project = null;
  _pendingInfo.refresh = false;
  const entries = [...changes].filter(([asset, fields]) => Object.keys(fields).length && findAsset(project, asset.id) === asset);
  changes.clear();
  if (project !== getOpenProject() || (!entries.length && !refresh))
    return;
  notifyOpenProjectChange(() => {
    for (const [asset, fields] of entries)
      Object.assign(asset, fields);
  }, 'assets', { trackChange: false });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Loads the bytes into memory and marks them unsaved: a save (also after undo) writes them again. */
export async function keepAssetBytes(project, assets) {
  const loaded = [];
  for (const asset of assets) {
    if (await getAssetBlob(project, asset))
      loaded.push(asset.id);
  }
  markAssetsUnsaved(project, loaded);
}

function _forEachNode(project, fn) {
  for (const tab of project.tabs ?? []) {
    const walk = nodes => (nodes ?? []).forEach(node => {
      fn(node, tab);
      walk(node.children);
    });
    walk(tab.nodes);
  }
}
