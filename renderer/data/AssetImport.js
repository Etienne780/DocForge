// Files that become assets of a project: dropped / pasted into the editor
// (importAssetFiles) or taken along with copied entries (clipboard).
//
// Same bytes (hash) as an asset of the project: that asset is used, nothing is added.
// A new asset gets its original file name (`logo (2).png` if taken, characters a file name
// can't have on every system as `_`), the detected
// preview type and the meta of that type (image: { width, height }, text: { lang }).

import { eventBus } from '@core/EventBus.js';
import { t, getUiLanguage } from '@core/i18n/I18n.js';
import { getMimeTypeByFileName, getExtensionByMimeType } from '@core/MimeTypes.js';
import { getFileExtension } from '@core/Path.js';
import { resolveEmbedType } from '@core/markdownParser/MarkdownParser.js';
import { findSyntaxDefinitionByName } from '@data/SyntaxDefinitionManager.js';
import { getOpenProject, notifyOpenProjectChange, flattenNodes } from '@data/ProjectManager.js';
import { toFileNameSafe } from '@common/Validations.js';
import {
  createAsset, findAsset, findAssetByName, findAssetLinks, getAssetBlob, setAssetBlob, rewriteAssetLinks,
} from '@data/AssetManager.js';

/**
 * @typedef {Object} AssetImportItem
 * @property {string}      name        - file name the asset gets (unique in the project)
 * @property {Blob}        blob
 * @property {string}      mime
 * @property {string|null} hash
 * @property {Object|null} existing    - asset (or earlier item of the same import) with the same bytes, used instead of a new one
 * @property {string}      detectedType - preview type detected from the file
 * @property {string}      previewType - chosen preview type (dialog)
 * @property {string|null} lang        - text: syntax definition name
 * @property {boolean}     large       - new file of LARGE_ASSET_SIZE or more (warning in the dialog)
 */

/** From this size (bytes) the import dialog warns about a file. */
export const LARGE_ASSET_SIZE = 50 * 1024 * 1024;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Size for the UI: `512 B`, `1,5 KB`, `12 MB`. */
export function formatAssetSize(bytes) {
  const format = (value, unit) => `${value.toLocaleString(getUiLanguage(), { maximumFractionDigits: 1 })} ${unit}`;
  if (!(bytes >= 1024))
    return format(bytes || 0, 'B');
  if (bytes < 1024 * 1024)
    return format(bytes / 1024, 'KB');
  return format(bytes / (1024 * 1024), 'MB');
}

/** SHA-256 of the bytes (hex), null if not available. */
export async function hashBlob(blob) {
  try {
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

/**
 * A name that no asset of the project has yet (case-insensitive): `logo (2).png`.
 * @param {Object} project
 * @param {string} name
 * @param {Set<string>} [taken] - more names (lower case), e.g. of the same import
 */
export function getUniqueAssetName(project, name, taken = new Set()) {
  const isTaken = candidate => !!findAssetByName(project, candidate) || taken.has(candidate.toLowerCase());
  if (!isTaken(name))
    return name;

  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})${ext}`;
    if (!isTaken(candidate))
      return candidate;
  }
}

/** Pixel size of an image, null if it can't be decoded. */
export async function readImageSize(blob) {
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    // e.g. SVG: through an <img>
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img.naturalWidth > 0 ? { width: img.naturalWidth, height: img.naturalHeight } : null;
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/** Preview type the embed of an asset gets without `as=` and without asset.previewType. */
export function detectAssetPreviewType(project, { name, mime }) {
  const target = { kind: 'asset', href: `assets/${name}`, name, ext: getFileExtension(name), mime, asset: { name, mime, previewType: null, meta: {} } };
  return resolveEmbedType(target, {}, { project }).id;
}

export { getEmbedTypeLabel } from '@core/markdownParser/EmbedTypes.js';

/** Syntax definition name of a text file from its extension, null if none fits. */
export function detectAssetLanguage(project, name) {
  const ext = getFileExtension(name);
  return ext ? findSyntaxDefinitionByName(ext, project?.languages)?.name ?? null : null;
}

/** Meta of an asset for its preview type. */
async function _buildMeta(item) {
  if (item.previewType === 'image') {
    const size = await readImageSize(item.blob);
    return size ?? {};
  }
  if (item.previewType === 'text')
    return item.lang ? { lang: item.lang } : {};
  return {};
}

// ─── Import ──────────────────────────────────────────────────────────────────

/**
 * Prepares files for the import: hash, existing asset with the same bytes,
 * unique name, detected preview type and language.
 * @param {Object} project
 * @param {{ name: string, blob: Blob }[]} files
 * @returns {Promise<AssetImportItem[]>}
 */
export async function prepareAssetImport(project, files) {
  const taken = new Set();
  const byHash = new Map();
  const items = [];

  for (const { name, blob } of files) {
    const mime = blob.type || getMimeTypeByFileName(name);
    const hash = await hashBlob(blob);
    const existing = (hash && (project.assets ?? []).find(asset => asset.hash === hash)) || (hash && byHash.get(hash)) || null;
    if (existing) {
      items.push({ name: existing.name, blob, mime, hash, existing, detectedType: null, previewType: null, lang: null, large: false });
      continue;
    }

    const unique = getUniqueAssetName(project, toFileNameSafe(name), taken);
    taken.add(unique.toLowerCase());
    const detectedType = detectAssetPreviewType(project, { name: unique, mime });
    const item = { name: unique, blob, mime, hash, existing: null, detectedType, previewType: detectedType, lang: detectAssetLanguage(project, unique), large: blob.size >= LARGE_ASSET_SIZE };
    if (hash)
      byHash.set(hash, item);
    items.push(item);
  }
  return items;
}

/**
 * Creates the assets of the prepared items without adding them to a project.
 * @param {AssetImportItem[]} items
 * @returns {Promise<Map<AssetImportItem, Object>>} only new ones; items with the same bytes share one
 */
export async function createImportedAssets(items) {
  const created = new Map();
  for (const item of items) {
    if (item.existing)
      continue;
    const asset = createAsset({
      name: item.name,
      mime: item.mime,
      size: item.blob.size,
      hash: item.hash,
      previewType: item.previewType !== item.detectedType ? item.previewType : null,
      meta: await _buildMeta(item),
    });
    created.set(item, asset);
  }
  return created;
}

/**
 * Adds the prepared items to the open project (one undo step) and keeps their bytes (unsaved).
 * @param {Object} project - the open project
 * @param {AssetImportItem[]} items
 * @returns {Promise<Object[]>} the asset of every item (new or existing), in order
 */
export async function addImportedAssets(project, items) {
  const created = await createImportedAssets(items);

  if (created.size) {
    notifyOpenProjectChange(p => {
      p.assets ??= [];
      p.assets.push(...created.values());
    }, 'assets');
    for (const [item, asset] of created)
      setAssetBlob(project, asset.id, item.blob);
  }

  return items.map(item => created.get(item) ?? created.get(item.existing) ?? item.existing);
}

/**
 * Imports files as assets of the open project. A single image is added right away (insert: true);
 * several files, one that is no image or a large one open the dialog (preview type, syntax definition, insert).
 * @param {{ name: string, blob: Blob }[]} files
 * @returns {Promise<{ assets: Object[], insert: boolean }|null>} the assets (new or existing), null if canceled
 */
export async function importAssetFiles(files) {
  const project = getOpenProject();
  if (!project || !files.length)
    return null;

  const items = await prepareAssetImport(project, files);
  const ask = items.length > 1 || items.some(item => !item.existing && (item.detectedType !== 'image' || item.large));
  const choice = ask ? await _askImportOptions(items) : { insert: true };
  if (!choice || project !== getOpenProject())
    return null;
  return { assets: await addImportedAssets(project, items), insert: choice.insert };
}

/** Opens the import dialog (ImportAssetsModal); resolves null if it was canceled. */
function _askImportOptions(items) {
  return new Promise(resolve => eventBus.emit('show:modal:importAssets', { items, resolve }));
}

/**
 * Name of a pasted file: `pasted-<date>-<time>.png` for files without a real
 * name (screenshots come as `image.png`), else its own name.
 * @param {File} file
 * @returns {string}
 */
export function getPastedFileName(file) {
  if (file.name && !/^image\.[a-z0-9]+$/i.test(file.name))
    return file.name;
  const ext = getFileExtension(file.name) || getExtensionByMimeType(file.type) || 'png';
  const pad = n => String(n).padStart(2, '0');
  const d = new Date();
  return `pasted-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
}

/**
 * Changes how an asset is shown by default (its embeds without `as=`). The meta is
 * built again when the type changes (image: size, text: syntax definition).
 * @param {Object} project - the open project
 * @param {string} assetId
 * @param {{ previewType: string|null, lang: string|null }} choice - previewType null: detected
 * @returns {Promise<boolean>} false if nothing changed
 */
export async function updateAssetPreview(project, assetId, { previewType, lang }) {
  const asset = findAsset(project, assetId);
  if (!asset)
    return false;

  const detected = detectAssetPreviewType(project, asset);
  const stored = previewType && previewType !== detected ? previewType : null;
  const effective = stored ?? detected;
  const typeChanged = (asset.previewType ?? detected) !== effective;

  let meta = asset.meta ?? {};
  if (effective === 'text') {
    meta = typeChanged ? {} : { ...meta };
    delete meta.lang;
    if (lang)
      meta.lang = lang;
  } else if (typeChanged) {
    const blob = effective === 'image' ? await getAssetBlob(project, asset) : null;
    meta = blob ? (await readImageSize(blob)) ?? {} : {};
  }

  if (stored === asset.previewType && JSON.stringify(meta) === JSON.stringify(asset.meta ?? {}))
    return false;
  if (project !== getOpenProject())
    return false;
  notifyOpenProjectChange(() => {
    asset.previewType = stored;
    asset.meta = meta;
  }, 'assets');
  return true;
}

// ─── Copied entries ──────────────────────────────────────────────────────────

/** Bytes of the assets of the last copied entries: assetId -> Blob (lost when the app closes). */
let _copiedBlobs = new Map();

/**
 * Assets the entries link to (with their children).
 * @param {Object} project
 * @param {Object[]} nodes
 * @returns {Object[]}
 */
export function findNodeAssets(project, nodes) {
  const names = new Set();
  for (const node of flattenNodes(nodes))
    findAssetLinks(node.content).forEach(name => names.add(name.toLowerCase()));
  return (project.assets ?? []).filter(asset => names.has(asset.name.toLowerCase()));
}

/**
 * Keeps the bytes of copied assets, so a paste in another project can add them.
 * @param {Object} project
 * @param {Object[]} assets
 */
export async function rememberCopiedAssets(project, assets) {
  const blobs = new Map();
  for (const asset of assets) {
    const blob = await getAssetBlob(project, asset);
    if (blob)
      blobs.set(asset.id, blob);
  }
  _copiedBlobs = blobs;
}

/**
 * Adds the assets of pasted entries to the open project and fixes the links of
 * the entries when an asset got another name. Same bytes: the existing asset;
 * bytes not available (copied in another app session): skipped, the link stays.
 * @param {Object} project - the open project
 * @param {Object[]} assets - assets of the clip
 * @param {Object[]} nodes - pasted entries, their content is changed in place
 */
export async function addPastedNodeAssets(project, assets, nodes) {
  const files = [];
  const sources = [];
  const renamed = new Map(); // lower case old name -> new name

  for (const asset of assets) {
    const same = findAsset(project, asset.id);
    if (same && (!asset.hash || same.hash === asset.hash)) {
      if (same.name !== asset.name)
        renamed.set(asset.name.toLowerCase(), same.name);
      continue;
    }
    const byHash = asset.hash ? (project.assets ?? []).find(a => a.hash === asset.hash) : null;
    if (byHash) {
      if (byHash.name !== asset.name)
        renamed.set(asset.name.toLowerCase(), byHash.name);
      continue;
    }
    const blob = _copiedBlobs.get(asset.id);
    if (!blob)
      continue;
    files.push({ name: asset.name, blob: asset.mime && blob.type !== asset.mime ? new Blob([blob], { type: asset.mime }) : blob });
    sources.push(asset);
  }

  if (files.length) {
    const items = await prepareAssetImport(project, files);
    // keep the choices of the source project
    items.forEach((item, i) => {
      if (item.existing)
        return;
      item.previewType = sources[i].previewType ?? item.detectedType;
      item.lang = sources[i].meta?.lang ?? item.lang;
    });
    const added = await addImportedAssets(project, items);
    added.forEach((asset, i) => {
      if (asset && asset.name !== sources[i].name)
        renamed.set(sources[i].name.toLowerCase(), asset.name);
    });
  }

  if (!renamed.size)
    return;
  for (const node of flattenNodes(nodes))
    node.content = rewriteAssetLinks(node.content, name => renamed.get(name.toLowerCase()) ?? null);
}
