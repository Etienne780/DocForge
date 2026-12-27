// Assets of a project (images and other files) and their bytes.
//
// Entries are stored in project.assets (see createAsset), Markdown links to them
// with the path `assets/<name>` (getAssetPath).
//
// The bytes are not part of the project object. At runtime they live in the session:
// - session.assetData:       Map assetId -> Blob, loaded or added bytes
// - session.unsavedAssetIds: Set of asset ids whose bytes are not at the project's own source yet
// - session.assetSources:    other places to read bytes from (AssetSource), e.g. the template
//                            a project was created from or the folder it was imported from
// The project's own source: file project -> the .dfproj (all bytes are loaded with the file),
// folder project -> <folder>/assets/<name>, web -> storage blobs `assets:<projectId>:<assetId>`.

import { PROJECT_ASSETS_DIR } from '@core/AppMeta.js';
import { isPlatformWeb } from '@core/Platform.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { readProjectAsset, readProjectFileAssets } from '@core/DocumentManager.js';
import { generateId } from '@common/Common.js';

/**
 * @typedef {Object} Asset
 * @property {string}      id
 * @property {string}      name        - file name with extension, unique in the project, path `assets/<name>`
 * @property {string}      mime        - '' if unknown
 * @property {number}      size        - bytes, 0 if unknown
 * @property {string|null} hash        - SHA-256 (hex) of the bytes, null if unknown
 * @property {string|null} previewType - chosen preview type, null = detected from the MIME type
 * @property {Object}      meta        - data of the effective preview type (images: { width, height })
 */

/**
 * @typedef {Object} AssetSource
 * @property {'storage'|'folder'|'file'|'assets'} type
 * @property {string} [prefix] - storage: blobs at `<prefix>:<assetId>`
 * @property {string} [path]   - folder: a project folder, bytes at `<path>/assets/<name>`;
 *                               file: a .dfproj, read completely on first use
 * @property {Asset[]} [assets] - assets: earlier assets of the project, an equal file under another id
 */

export function generateAssetId() {
  return 'asset_' + generateId();
}

/**
 * @param {Object} fields
 * @param {string} fields.name
 * @param {string} [fields.mime] - detected from the name if empty
 * @returns {Asset}
 */
export function createAsset({ name, mime = '', size = 0, hash = null, previewType = null, meta = {} }) {
  return {
    id: generateAssetId(),
    name,
    mime: mime || getMimeTypeByFileName(name),
    size,
    hash,
    previewType,
    meta,
  };
}

/**
 * A stored asset entry with every field, null if it has no name.
 * @param {*} raw
 * @returns {Asset|null}
 */
export function normalizeAsset(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string' || !raw.name)
    return null;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateAssetId(),
    name: raw.name,
    mime: typeof raw.mime === 'string' && raw.mime ? raw.mime : getMimeTypeByFileName(raw.name),
    size: Number.isFinite(raw.size) && raw.size >= 0 ? raw.size : 0,
    hash: typeof raw.hash === 'string' && raw.hash ? raw.hash : null,
    previewType: typeof raw.previewType === 'string' && raw.previewType ? raw.previewType : null,
    meta: raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta) ? raw.meta : {},
  };
}

/**
 * The asset list of a stored project, duplicate names dropped.
 * @param {*} list
 * @returns {Asset[]}
 */
export function normalizeAssetList(list) {
  if (!Array.isArray(list))
    return [];

  const names = new Set();
  return list.map(normalizeAsset).filter(asset => {
    const key = asset?.name.toLowerCase();
    if (!asset || names.has(key))
      return false;
    names.add(key);
    return true;
  });
}

/**
 * @param {Asset} asset
 * @returns {string} the path Markdown links use, URL-encoded, e.g. `assets/my%20logo.png`
 */
export function getAssetPath(asset) {
  return `${PROJECT_ASSETS_DIR}/${encodeAssetName(asset.name)}`;
}

/** A file name for a link: URL-encoded, also `(` / `)` (they would end the link). */
export function encodeAssetName(name) {
  return encodeURIComponent(name).replace(/[()]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** A file name from a link (URL-decoded if possible). */
export function decodeAssetName(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * Embed of an asset as Markdown.
 * @param {Asset} asset
 * @param {string} [alt] - default: the name without extension
 * @returns {string} `![alt](assets/<name>)`
 */
export function buildAssetEmbed(asset, alt = null) {
  const text = (alt ?? asset.name.replace(/\.[^.]+$/, '')).replace(/[[\]\\]/g, '\\$&');
  return `![${text}](${getAssetPath(asset)})`;
}

/** @returns {Asset|null} */
export function findAsset(project, assetId) {
  return project?.assets?.find(asset => asset.id === assetId) ?? null;
}

/** @returns {Asset|null} case-insensitive, like file names on Windows / macOS */
export function findAssetByName(project, name) {
  const key = name?.toLowerCase();
  return project?.assets?.find(asset => asset.name.toLowerCase() === key) ?? null;
}

// ─── Links in folder projects ────────────────────────────────────────────────
//
// In the app every entry links to `assets/<name>`. The .md files of a folder project
// lie in tabs/<tab>/, so they link to `../../assets/<name>` and work in other
// Markdown viewers too. Rewritten on save (toFolderAssetLinks) and load (fromFolderAssetLinks).

const _INLINE_PROJECT = /(\]\(\s*<?)assets\//g;
const _INLINE_FOLDER = /(\]\(\s*<?)\.\.\/\.\.\/assets\//g;
const _DEFINITION_PROJECT = /^( {0,3}\[[^\]\n]+\]:[ \t]*<?)assets\//gm;
const _DEFINITION_FOLDER = /^( {0,3}\[[^\]\n]+\]:[ \t]*<?)\.\.\/\.\.\/assets\//gm;

/** @param {string} content - entry content as in the app */
export function toFolderAssetLinks(content) {
  return (content ?? '')
    .replace(_INLINE_PROJECT, `$1../../${PROJECT_ASSETS_DIR}/`)
    .replace(_DEFINITION_PROJECT, `$1../../${PROJECT_ASSETS_DIR}/`);
}

/** @param {string} content - content of an .md file of a folder project */
export function fromFolderAssetLinks(content) {
  return (content ?? '')
    .replace(_INLINE_FOLDER, `$1${PROJECT_ASSETS_DIR}/`)
    .replace(_DEFINITION_FOLDER, `$1${PROJECT_ASSETS_DIR}/`);
}

// prefix | target: <assets/name> (name as written) | assets/name (URL-encoded)
const _LINK_TARGET = String.raw`(<${PROJECT_ASSETS_DIR}\/([^>\n]+)>|${PROJECT_ASSETS_DIR}\/([^\s)]+))`;
const _INLINE_ASSET = new RegExp(String.raw`(\]\(\s*)` + _LINK_TARGET, 'g');
const _DEFINITION_ASSET = new RegExp(String.raw`^( {0,3}\[[^\]\n]+\]:[ \t]*)` + _LINK_TARGET, 'gm');

/**
 * Names of the assets a Markdown text links to (`](assets/<name>` and reference
 * definitions), without duplicates. Names in `<...>` may hold spaces, others are URL-decoded.
 * @param {string} content
 * @returns {string[]}
 */
export function findAssetLinks(content) {
  const names = new Set();
  for (const regex of [_INLINE_ASSET, _DEFINITION_ASSET]) {
    for (const match of (content ?? '').matchAll(regex))
      names.add(match[3] ?? decodeAssetName(match[4]));
  }
  return [...names];
}

// [text](assets/name) without the `!` of an embed
const _PLAIN_ASSET_LINK = new RegExp(String.raw`(?<![!\\])\[(?:\\.|[^\]\n\\])*\]\(\s*` + _LINK_TARGET, 'g');

/**
 * Names of the assets a Markdown text links to with a normal link (no embeds, no reference definitions).
 * @param {string} content
 * @returns {string[]}
 */
export function findPlainAssetLinks(content) {
  const names = new Set();
  for (const match of (content ?? '').matchAll(_PLAIN_ASSET_LINK))
    names.add(match[2] ?? decodeAssetName(match[3]));
  return [...names];
}

/**
 * Changes the asset links of a Markdown text (e.g. an asset got another name).
 * @param {string} content
 * @param {(name: string) => string|null} rename - new name, null / same name: unchanged
 * @returns {string}
 */
export function rewriteAssetLinks(content, rename) {
  const replace = (match, prefix, target, angled, plain) => {
    const name = angled ?? decodeAssetName(plain);
    const next = rename(name);
    return next && next !== name ? `${prefix}${PROJECT_ASSETS_DIR}/${encodeAssetName(next)}` : match;
  };
  return (content ?? '').replace(_INLINE_ASSET, replace).replace(_DEFINITION_ASSET, replace);
}

// ─── Bytes ───────────────────────────────────────────────────────────────────

/** The asset fields of the session, created when missing. */
function _assetSession(project) {
  project.session ??= {};
  const session = project.session;
  if (!(session.assetData instanceof Map))
    session.assetData = new Map();
  if (!(session.unsavedAssetIds instanceof Set))
    session.unsavedAssetIds = new Set();
  if (!Array.isArray(session.assetSources))
    session.assetSources = [];
  if (!(session.removedAssetIds instanceof Set))
    session.removedAssetIds = new Set();
  return session;
}

/** Storage key of an asset of a web project. */
export function getWebAssetKey(projectId, assetId) {
  return `${getWebAssetPrefix(projectId)}:${assetId}`;
}

/** Storage key segment of all assets of a web project. */
export function getWebAssetPrefix(projectId) {
  return `assets:${projectId}`;
}

/**
 * Keeps the bytes of an asset in memory.
 * @param {Object} project
 * @param {string} assetId
 * @param {Blob} blob
 * @param {Object} [options]
 * @param {boolean} [options.unsaved=true] - false: the bytes are at the project's own source already
 */
export function setAssetBlob(project, assetId, blob, { unsaved = true } = {}) {
  const session = _assetSession(project);
  session.assetData.set(assetId, blob);
  session.assetCache?.invalidate(assetId);
  if (unsaved)
    session.unsavedAssetIds.add(assetId);
}

/**
 * Forgets the bytes of an asset in memory, e.g. its file changed outside the app: the next
 * read takes them from the source again. Unsaved bytes stay (the app's version is newer).
 * @param {Object} project
 * @param {string} assetId
 * @returns {boolean} false if the bytes are unsaved
 */
export function forgetAssetBlob(project, assetId) {
  const session = _assetSession(project);
  if (session.unsavedAssetIds.has(assetId))
    return false;
  session.assetData.delete(assetId);
  session.assetCache?.invalidate(assetId);
  return true;
}

/**
 * Marks assets as not at the project's own source yet, e.g. after the project
 * got a new source (save as, import, created from a template).
 * @param {Object} project
 * @param {string[]|null} [assetIds] - null = all assets
 */
export function markAssetsUnsaved(project, assetIds = null) {
  const session = _assetSession(project);
  for (const id of assetIds ?? (project.assets ?? []).map(asset => asset.id))
    session.unsavedAssetIds.add(id);
}

/** @param {string[]} assetIds - now written to the project's own source */
export function markAssetsSaved(project, assetIds) {
  const session = _assetSession(project);
  for (const id of assetIds)
    session.unsavedAssetIds.delete(id);
}

/**
 * Assets removed from the project (deleted, replaced): the next web save deletes their
 * stored bytes if they are no asset again by then (undo). Folder / file saves drop them anyway.
 * @param {Object} project
 * @param {string[]} assetIds
 */
/**
 * Files in assets/ of a folder project at the last read or save. A file that isn't an asset
 * but was there is no new file from outside (an asset renamed or deleted in the app).
 * @param {Object} project
 * @param {string[]} names
 */
export function setKnownAssetFiles(project, names) {
  _assetSession(project).knownAssetFiles = new Set(names.map(name => name.toLowerCase()));
}

/** @returns {boolean} the file was in assets/ at the last read or save (setKnownAssetFiles) */
export function isKnownAssetFile(project, name) {
  return !!project.session?.knownAssetFiles?.has(name.toLowerCase());
}

export function markAssetsRemoved(project, assetIds) {
  const session = _assetSession(project);
  for (const id of assetIds)
    session.removedAssetIds.add(id);
}

/** @returns {Asset[]} assets whose bytes are not at the project's own source yet */
export function getUnsavedAssets(project) {
  const unsaved = _assetSession(project).unsavedAssetIds;
  return (project.assets ?? []).filter(asset => unsaved.has(asset.id));
}

/**
 * Another place to read asset bytes from, checked after the project's own source.
 * @param {Object} project
 * @param {AssetSource} source
 */
export function addAssetSource(project, source) {
  _assetSession(project).assetSources.push(source);
}

/**
 * The bytes of an asset: from memory, the project's own source or another source
 * (see addAssetSource). Loaded bytes stay in memory.
 * @param {Object} project
 * @param {Asset} asset
 * @returns {Promise<Blob|null>} with the asset's MIME type, null if not found
 */
export async function getAssetBlob(project, asset) {
  const session = _assetSession(project);
  const cached = session.assetData.get(asset.id);
  if (cached)
    return cached;

  let blob = await _readOwnSource(project, asset);
  for (const source of session.assetSources) {
    if (blob)
      break;
    blob = await _readSource(project, source, asset);
  }
  if (!blob)
    return null;

  if (asset.mime && blob.type !== asset.mime)
    blob = new Blob([blob], { type: asset.mime });
  session.assetData.set(asset.id, blob);
  return blob;
}

/**
 * The bytes of several assets.
 * @param {Object} project
 * @param {Asset[]} [assets] - default: all assets of the project
 * @returns {Promise<{ asset: Asset, blob: Blob }[]>} only the assets that were found
 */
export async function loadAssetBlobs(project, assets = project.assets ?? []) {
  const result = [];
  for (const asset of assets) {
    const blob = await getAssetBlob(project, asset);
    if (blob)
      result.push({ asset, blob });
    else
      console.warn(`[AssetManager] bytes of asset "${asset.name}" not found`);
  }
  return result;
}

async function _readOwnSource(project, asset) {
  if (isPlatformWeb())
    return project.id ? storageManager.loadBlob(getWebAssetKey(project.id, asset.id)) : null;
  if (project.sourceKind === 'folder' && project.sourcePath)
    return readProjectAsset(project.sourcePath, asset.name);
  return null;
}

/** @returns {boolean} equal bytes: by hash, without one by name and size */
function _isSameFile(a, b) {
  return a.hash && b.hash
    ? a.hash === b.hash
    : a.size === b.size && a.name.toLowerCase() === b.name.toLowerCase();
}

async function _readSource(project, source, asset) {
  if (source?.type === 'assets') {
    for (const other of source.assets.filter(item => _isSameFile(item, asset))) {
      const blob = _assetSession(project).assetData.get(other.id) ?? await _readOwnSource(project, other);
      if (blob)
        return blob;
    }
    return null;
  }
  if (source?.type === 'storage' && source.prefix)
    return storageManager.loadBlob(`${source.prefix}:${asset.id}`);
  if (source?.type === 'folder' && source.path)
    return readProjectAsset(source.path, asset.name);
  if (source?.type === 'file' && source.path) {
    if (!_fileSourceFiles.has(source))
      _fileSourceFiles.set(source, readProjectFileAssets(source.path));
    const bytes = (await _fileSourceFiles.get(source)).get(asset.name);
    return bytes ? new Blob([bytes]) : null;
  }
  return null;
}

/** file source -> Promise<Map name -> bytes>, read once, freed with the source */
const _fileSourceFiles = new WeakMap();

/**
 * Sources of the assets of a project as it is stored at its own location
 * (e.g. the project of a backup, to read the assets that were saved already).
 * @param {Object} project - with id, sourcePath and sourceKind
 * @returns {AssetSource[]}
 */
export function getProjectAssetSources(project) {
  if (isPlatformWeb())
    return project?.id ? [{ type: 'storage', prefix: getWebAssetPrefix(project.id) }] : [];
  if (!project?.sourcePath)
    return [];
  return [{ type: project.sourceKind === 'folder' ? 'folder' : 'file', path: project.sourcePath }];
}

// ─── Storage copies (web projects, templates, backups) ───────────────────────

/**
 * Writes the bytes of assets to storage blobs `<prefix>:<assetId>`. Assets whose
 * bytes are not found are skipped (warning), they don't count as failed.
 * @param {Object} project
 * @param {string} prefix
 * @param {Asset[]} [assets] - default: all assets
 * @returns {Promise<{ written: string[], ok: boolean }>} ids of the written assets, ok = no write failed
 */
export async function copyAssetsToStorage(project, prefix, assets = project.assets ?? []) {
  const written = [];
  let ok = true;
  for (const { asset, blob } of await loadAssetBlobs(project, assets)) {
    if (await storageManager.saveBlob(`${prefix}:${asset.id}`, blob))
      written.push(asset.id);
    else
      ok = false;
  }
  return { written, ok };
}

/**
 * Web: writes the unsaved assets of a project to its storage blobs.
 * @param {Object} project - with its final id
 * @returns {Promise<boolean>} false if an asset could not be written
 */
export async function saveWebProjectAssets(project) {
  const { written, ok } = await copyAssetsToStorage(project, getWebAssetPrefix(project.id), getUnsavedAssets(project));
  markAssetsSaved(project, written);

  const removed = _assetSession(project).removedAssetIds;
  for (const id of [...removed]) {
    if (!findAsset(project, id))
      await storageManager.deleteBlob(getWebAssetKey(project.id, id));
    removed.delete(id);
  }
  return ok;
}

/** Web: removes every stored asset of a project. */
export function deleteWebProjectAssets(projectId) {
  return storageManager.deleteBlobs(getWebAssetPrefix(projectId));
}
