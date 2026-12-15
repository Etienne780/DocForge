// Changes of existing assets (asset manager): usages, rename, replace the file, delete.
//
// The bytes of a changed asset are kept in memory and marked unsaved first, so undo
// works after a save too (folder: the file is read by name, web: by id).

import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import {
  createAsset, findAsset, findAssetByName, findAssetLinks, rewriteAssetLinks, getAssetBlob, setAssetBlob,
  markAssetsUnsaved, markAssetsRemoved,
} from '@data/AssetManager.js';
import { hashBlob, readImageSize, detectAssetPreviewType } from '@data/AssetImport.js';

// characters that no file system allows in a name
const INVALID_NAME_REGEX = /[\\/:*?"<>|\x00-\x1f]/;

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
 * Why a name can't be used for an asset, null if it can.
 * @param {Object} project
 * @param {string} assetId - the asset that gets the name
 * @param {string} name
 * @returns {'empty'|'invalid'|'taken'|null}
 */
export function checkAssetName(project, assetId, name) {
  if (!name.trim())
    return 'empty';
  if (INVALID_NAME_REGEX.test(name) || name !== name.trim() || /\.$/.test(name) || name === '.' || name === '..')
    return 'invalid';
  const other = findAssetByName(project, name);
  return other && other.id !== assetId ? 'taken' : null;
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
  await _keepBytes(project, [asset]);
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
  if (hash && hash === asset.hash)
    return 'same';

  const mime = getMimeTypeByFileName(name) || blob.type || asset.mime;
  const bytes = blob.type === mime ? blob : new Blob([blob], { type: mime });
  const replaced = createAsset({ name: asset.name, mime, size: bytes.size, hash, previewType: asset.previewType });
  const type = replaced.previewType ?? detectAssetPreviewType(project, replaced);
  if (type === 'image')
    replaced.meta = (await readImageSize(bytes)) ?? {};
  else if (type === 'text' && asset.meta?.lang)
    replaced.meta = { lang: asset.meta.lang };

  await _keepBytes(project, [asset]);
  if (project !== getOpenProject() || !findAsset(project, assetId))
    return null;

  notifyOpenProjectChange(p => {
    p.assets.splice(p.assets.indexOf(asset), 1, replaced);
  }, 'assets');
  setAssetBlob(project, replaced.id, bytes);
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

  await _keepBytes(project, assets);
  if (project !== getOpenProject())
    return false;

  const removed = new Set(assets);
  notifyOpenProjectChange(p => {
    p.assets = p.assets.filter(asset => !removed.has(asset));
  }, 'assets');
  markAssetsRemoved(project, assets.map(asset => asset.id));
  return true;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Loads the bytes into memory and marks them unsaved: a save (also after undo) writes them again. */
async function _keepBytes(project, assets) {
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
