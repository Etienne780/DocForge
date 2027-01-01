import {
  PROJECT_SCHEMA_VERSION,
  PROJECT_TABS_DIR,
  THEME_SCHEMA_VERSION,
  SYNTAX_DEFINITION_SCHEMA_VERSION,
  LANGUAGE_STYLE_SCHEMA_VERSION,
  EXPORT_PROFILE_SCHEMA_VERSION,
} from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import {
  wrapEntity,
  unwrapEntity,
  isEnvelope,
  unwrapNestedEntity,
  assertFileNotNewer,
  findNewerEnvelope,
  NewerFileVersionError,
} from '@core/Envelope.js';
import { isPlatformWeb } from '@core/Platform.js';
import { watcherAPI } from '@core/PlatformFiles.js';
import { ElectronDocumentIOAdapter } from '@core/documentIO/ElectronDocumentIOAdapter.js';
import { WebDocumentIOAdapter } from '@core/documentIO/WebDocumentIOAdapter.js';
import { cleanSaveProject, wrapStoredProject, openProjectInEditor, generateTabId, generateNodeId, getOpenProject, flattenNodes, createProjectSession } from '@data/ProjectManager.js';
import { findNodeInProject } from '@data/LinkManager.js';
import { stripUnusedNodeTypeFields, normalizeNodeUpdatedAt } from '@data/NodeTypes.js';
import { stripDefaultNodeTagFields } from '@data/TagManager.js';
import { buildFormatGuide, isFormatGuideEnabled } from '@common/FormatGuideBuilder.js';
import { migrateProject } from '@migration/ProjectMigration.js';
import { migrateTheme } from '@migration/ThemeMigration.js';
import { migrateSyntaxDefinition } from '@migration/SyntaxDefinitionMigration.js';
import { readProjectArchive, writeProjectArchive } from '@core/ProjectArchive.js';
import {
  createAsset,
  findAssetByName,
  normalizeAssetList,
  setAssetBlob,
  loadAssetBlobs,
  getUnsavedAssets,
  markAssetsSaved,
  setKnownAssetFiles,
  isKnownAssetFile,
} from '@data/AssetManager.js';
import { getAssetCache, ASSET_PRIORITY } from '@data/AssetCache.js';
import { t } from '@core/i18n/I18n.js';
import { showAppLoading } from '@common/AppLoading.js';

// Handles opening/saving projects as a live file or folder on disk.
// This is a desktop-only concept: on web there is no persistent file reference -
// importing a project on web is a one-time read (see ImportHelper.js / HubToolbar.js) and the
// full project snapshot is what gets stored in `recentProjects`, not a reference to a file.

const documentIO = isPlatformWeb()
  ? new WebDocumentIOAdapter()
  : new ElectronDocumentIOAdapter();

/**
 * Writes a full copy of the project as a folder structure to an arbitrary
 * target path — used for one-off exports, unlike saveDocument() which writes
 * back to the project's own sourcePath and updates its dirty/deleted-state.
 * Does NOT touch project.sourcePath, or project.session.
 *
 * @param {Object} project
 * @param {string} targetFolderPath - absolute path to the folder to write into
 * @param {string} folderName - name of the folder
 * @returns {Promise<boolean>}
 */
export async function exportProjectAsFolder(project, targetFolderPath) {
  if (!project || !targetFolderPath)
    return false;

  if (!documentIO.supportsFolders()) {
    eventBus.emit('toast:show', { message: t('data.document.noFolderExport'), type: 'error' });
    return false;
  }

  const payload = JSON.stringify(serializeProject(project, 'folder'), null, 2);
  const assetFiles = (await loadAssetBlobs(project)).map(({ asset, blob }) => ({ name: asset.name, blob }));
  return documentIO.write(targetFolderPath, 'folder', payload, { assetFiles });
}

/**
 * The .dfproj bytes of a project: the stored project and the bytes of its assets.
 * @param {Object} project
 * @param {Object} storedProject - wrapStoredProject(cleanSaveProject / cleanExportProject)
 * @returns {Promise<Uint8Array>}
 */
export async function buildProjectFile(project, storedProject) {
  const assetFiles = (await loadAssetBlobs(project)).map(({ asset, blob }) => ({ name: asset.name, mime: asset.mime, blob }));
  return writeProjectArchive(storedProject, assetFiles);
}

/**
 * Reads the bytes of a .dfproj (ZIP or plain JSON from before 3.0.0).
 * @param {Uint8Array} bytes
 * @returns {Promise<{ parsed: Object, assetFiles: Map<string, Uint8Array> }>} parsed: the project envelope
 * @throws if the file is no valid project file
 */
export async function readProjectFile(bytes) {
  const { project, assetFiles } = await readProjectArchive(bytes);
  return { parsed: project, assetFiles };
}

/**
 * Puts the asset files of a .dfproj into the project's memory. Files without an
 * entry in project.assets become new assets.
 * @param {Object} project
 * @param {Map<string, Uint8Array>} assetFiles - name -> bytes
 * @param {Object} [options]
 * @param {boolean} [options.unsaved=false] - true: the project is saved somewhere else (import)
 */
export function attachProjectFileAssets(project, assetFiles, { unsaved = false } = {}) {
  project.assets ??= [];
  for (const [name, bytes] of assetFiles) {
    let asset = findAssetByName(project, name);
    if (!asset) {
      asset = createAsset({ name, size: bytes.byteLength });
      project.assets.push(asset);
    }
    setAssetBlob(project, asset.id, new Blob([bytes], { type: asset.mime }), { unsaved });
  }
}

/**
 * The asset files of a .dfproj on disk (desktop), read completely.
 * @param {string} filePath
 * @returns {Promise<Map<string, Uint8Array>>} empty if the file can't be read
 */
export async function readProjectFileAssets(filePath) {
  try {
    const bytes = await documentIO.read(filePath, 'file');
    return bytes ? (await readProjectFile(bytes)).assetFiles : new Map();
  } catch (error) {
    console.warn('[DocumentManager] reading the assets of a project file failed:', error);
    return new Map();
  }
}

/**
 * Bytes of an asset of a folder project, null if missing (or on web).
 * @param {string} folderPath
 * @param {string} name
 * @returns {Promise<Blob|null>}
 */
export function readProjectAsset(folderPath, name) {
  return documentIO.readAsset(folderPath, name);
}

/**
 * Opens a file/folder picker (or a known path) and loads the project it contains.
 * Automatically opens the project in the editor (session + navigation) on success,
 * unless disabled via options.
 *
 * @param {string} kind - 'file' | 'folder'
 * @param {string|null} directPath - Optional: reopen a known path without showing a picker.
 * @param {Object} [options]
 * @param {boolean} [options.addToRecents] - Defaults to true for a fresh pick, false when reopening a known path.
 * @param {boolean} [options.openInEditor] - Defaults to true. Whether to open the project in the editor.
 * @returns {Promise<Object|null>} The loaded project, or null on failure/cancel.
 */
export async function openDocument(kind, directPath = null, options = {}) {
  // app overlay while reading (after the file dialog): large projects take a while
  const label = (options.openInEditor ?? true) ? t('common.openingProject') : undefined;
  let hide = directPath ? showAppLoading({ label }) : null;
  try {
    return await _openDocument(kind, directPath, options, () => { hide ??= showAppLoading({ label }); });
  } finally {
    hide?.();
  }
}

async function _openDocument(kind, directPath, options, onRead) {
  const addToRecents = options.addToRecents ?? !directPath;
  const openInEditor = options.openInEditor ?? true;

  const result = directPath
    ? { ref: directPath, kind, data: await documentIO.read(directPath, kind) }
    : await documentIO.open(kind);

  if (!result)
    return null;
  onRead();

  const sourceKind = result.kind ?? kind;
  let parsed;
  let assetFiles = new Map();
  try {
    if (sourceKind === 'folder')
      parsed = JSON.parse(result.data);
    else
      ({ parsed, assetFiles } = await readProjectFile(result.data));
  } catch (error) {
    eventBus.emit('toast:show', {
      message: t('data.document.invalidFile'),
      type: 'error'
    });
    return null;
  }

  try {
    assertFileNotNewer(parsed);
  } catch (error) {
    eventBus.emit('toast:show', { message: error.message, type: 'error' });
    return null;
  }

  const project = _deserializeProject(parsed, sourceKind);
  if (!project) {
    eventBus.emit('toast:show', {
      message: t('data.document.missingData'),
      type: 'error'
    });
    return null;
  }

  project.sourcePath = result.ref;
  project.sourceKind = sourceKind;
  if (sourceKind === 'folder')
    setKnownAssetFiles(project, parsed.__assetFiles ?? []);
  // a .dfproj can't be read in parts: its assets stay in memory
  attachProjectFileAssets(project, assetFiles);

  if (openInEditor)
    openProjectInEditor(project, { addToRecents });

  const unreadable = parsed.__unreadableFiles ?? [];
  if (unreadable.length) {
    const more = unreadable.length > 3 ? t('data.history.more', { count: unreadable.length - 3 }) : '';
    eventBus.emit('toast:show', {
      message: t('data.document.unreadableFiles', { files: unreadable.slice(0, 3).join(', ') + more }),
      type: 'warning'
    });
  }

  return project;
}

/**
 * Writes the project back to its known source (file or folder). No-op if the
 * project has no sourcePath (e.g. a web / in-memory project).
 *
 * For folder-kind projects, before writing, absorbs any content that was
 * added directly on disk since the project was last read (see
 * `_absorbNewDiskContent`) so that the write's orphan-cleanup never deletes
 * something the user just created outside the app - "editing the project
 * through the folder" only works if new files survive the next save.
 *
 * On success for a folder-kind project, also clears
 * `project.session.deletedTabIds`/`deletedNodeIds` - their contents were
 * already included in this save's payload (see `serializeProject`) and acted
 * on by the adapter, so they'd otherwise be re-sent (harmlessly, but
 * pointlessly) on every future save.
 *
 * Saves of the same path run one after another: overlapping ones would end the
 * file watcher pause of each other.
 *
 * @param {Object} project
 * @returns {Promise<boolean>}
 */
export async function saveDocument(project) {
  if (!project || !project.sourcePath)
    return false;

  if (!documentIO.supportsLiveSave()) {
    eventBus.emit('toast:show', { message: t('data.document.noLiveSave'), type: 'error' });
    return false;
  }

  const path = project.sourcePath;
  const previous = _runningSaves.get(path);
  const save = (async () => {
    await previous?.catch(() => {});
    _saveCounts.set(path, getSaveCount(path) + 1);
    return _writeDocument(project);
  })();
  _runningSaves.set(path, save);
  try {
    return await save;
  } finally {
    if (_runningSaves.get(path) === save)
      _runningSaves.delete(path);
  }
}

const _runningSaves = new Map(); // path -> promise of the last started save
const _saveCounts = new Map();

/** Number of saves started for a path, to notice one that ran meanwhile. */
export function getSaveCount(path) {
  return _saveCounts.get(path) ?? 0;
}

/** Resolves when no save of this path is running. */
export async function waitForSaves(path) {
  while (_runningSaves.has(path))
    await _runningSaves.get(path).catch(() => {});
}

async function _writeDocument(project) {
  if (!isPlatformWeb())
    await watcherAPI.ignorePathTree(project);

  let ok = false;
  try {
    if (project.sourceKind === 'folder') {
      await _absorbNewDiskContent(project);
    }

    if (project.sourceKind === 'folder') {
      const payload = JSON.stringify({ ...serializeProject(project, 'folder'), __unreadNodes: project.session?.unreadNodes ?? {} }, null, 2);
      const unsaved = await loadAssetBlobs(project, getUnsavedAssets(project));
      const assetFiles = unsaved.map(({ asset, blob }) => ({ name: asset.name, blob }));
      ok = await documentIO.write(project.sourcePath, 'folder', payload, { assetFiles });
      if (ok) {
        markAssetsSaved(project, unsaved.map(({ asset }) => asset.id));
        // assets/ holds exactly the assets now
        setKnownAssetFiles(project, (project.assets ?? []).map(asset => asset.name));
      }
    } else {
      const assetIds = (project.assets ?? []).map(asset => asset.id);
      ok = await documentIO.write(project.sourcePath, project.sourceKind, await buildProjectFile(project, serializeProject(project, 'file')));
      if (ok)
        markAssetsSaved(project, assetIds);
    }
  } catch (error) {
    // a file of a newer app version appeared in the folder: saving would delete it as orphan
    if (!(error instanceof NewerFileVersionError))
      throw error;
    eventBus.emit('toast:show', { message: t('data.document.newerOnDisk'), type: 'error' });
    return false;
  } finally {
    if (!isPlatformWeb())
      await watcherAPI.releasePathTree(project);
  }

  if (ok && project.sourceKind === 'folder' && project.session) {
    project.session.deletedTabIds = {};
    project.session.deletedNodeIds = {};
    project.session.renamedTabIds = {};
    project.session.renamedNodeIds = {};
    project.session.deletedThemeIds = {};
    project.session.deletedLanguageIds = {};
  }

  return ok;
}

/**
 * Reads a folder project from disk and returns it as a single, fully-merged
 * project-shaped object (content inlined, theme/languages embedded) - the
 * same reconciliation openDocument('folder') uses internally, exposed
 * separately for callers that need the data without opening/registering the
 * project live (e.g. importing a folder project as a new, disconnected
 * project with fresh ids).
 *
 * @param {string} folderPath
 * @returns {Promise<Object>} migrated project: { name, settings, tabs, themes, languages, ... }
 * @throws {NewerFileVersionError} if the folder contains files of a newer app version
 */
export async function readFolderProjectData(folderPath) {
  const raw = await documentIO.read(folderPath, 'folder');
  const parsed = JSON.parse(raw);
  assertFileNotNewer(parsed);
  return _deserializeProject(parsed, 'folder');
}

export function getSaveCapabilities(project) {
  return {
    canSave: !!project.sourcePath && documentIO.supportsLiveSave(),
    canSaveAs: true,
    canSaveAsFolder: documentIO.supportsFolders(),
  };
}

// ─── Absorbing disk-only additions before save ──────────────────────────────
//
// `saveDocument()` always overwrites the folder with exactly what's in
// memory, then deletes anything on disk that isn't part of that payload
// (orphan cleanup, see ElectronDocumentIOAdapter._removeOrphanedFiles /
// _removeOrphanedTabFolders). That's correct for content the app itself
// removed (tracked explicitly via session.deletedTabIds/deletedNodeIds), but
// it's destructive for content a user added *directly in the folder*
// (outside the app) since the project was last read - the in-memory project
// has no idea it exists, so it would look like an orphan and get deleted on
// the very next save.
//
// `_absorbNewDiskContent` closes that gap: right before a save, it re-reads
// the folder and pulls in anything present on disk but not yet known to the
// project - new tab folders, new node files inside known tabs, new theme/
// language files - so it survives the save instead of being wiped. Content
// the user just deleted *in the app* (and is about to be deleted on disk by
// this same save, via session.deletedTabIds/deletedNodeIds) is explicitly
// skipped, otherwise it would be "absorbed" back in a split second before
// being removed.
//
// This is intentionally a one-way absorption (disk -> memory), not a full
// re-sync: anything the project already knows about is left exactly as the
// in-memory state has it, even if its on-disk content differs (that's a
// conflict the app's own editor state should win, not something to silently
// merge here).

/**
 * @param {Object} project - mutated in place
 * @returns {Promise<Object>} the same project
 */
async function _absorbNewDiskContent(project) {
  if (project.sourceKind !== 'folder' || !project.sourcePath)
    return project;

  let disk;
  try {
    // also with a broken config: the save writes a new one, but must not delete new files
    disk = JSON.parse(await documentIO.read(project.sourcePath, 'folder', { knownTabs: project.tabs ?? [] }));
  } catch {
    return project;
  }

  // the save would delete a newer file it can't read as orphan -> stop the save
  const newer = findNewerEnvelope(disk);
  if (newer)
    throw new NewerFileVersionError(newer);

  // theme/language files come as stored (envelope)
  disk.themes = (disk.themes ?? []).map(entry => unwrapNestedEntity(entry, migrateTheme, THEME_SCHEMA_VERSION)).filter(Boolean);
  disk.languages = (disk.languages ?? []).map(entry => unwrapNestedEntity(entry, migrateSyntaxDefinition, SYNTAX_DEFINITION_SCHEMA_VERSION)).filter(Boolean);

  const nodeContentsByFolder = disk.__nodeContents ?? {};
  _restoreUnreadNodes(project, nodeContentsByFolder);

  const pendingDeletedFolders = new Set(Object.values(project.session?.deletedTabIds ?? {}));
  const pendingRenamedFolders = new Set(Object.values(project.session?.renamedTabIds ?? {}));

  const pendingDeletedNodeKeys = new Set(
    Object.values(project.session?.deletedNodeIds ?? {})
      .map(({ tabFolderName, fileName } = {}) => tabFolderName && fileName ? `${tabFolderName}/${fileName}` : null)
      .filter(Boolean)
  );
  const pendingRenamedNodeKeys = new Set(
    Object.values(project.session?.renamedNodeIds ?? {})
      .map(({ tabFolderName, fileName } = {}) => tabFolderName && fileName ? `${tabFolderName}/${fileName}` : null)
      .filter(Boolean)
  );

  project.tabs = project.tabs ?? [];
  const knownFolderNames = new Set(project.tabs.map(tab => tab.folderName));
  const usedIds = new Set(project.tabs.flatMap(tab => _collectNodeIds(tab.nodes)));

  // New tab folders found on disk that the project doesn't know about yet.
  for (const [folderName, folderContents] of Object.entries(nodeContentsByFolder)) {
    if (knownFolderNames.has(folderName) || pendingDeletedFolders.has(folderName) || pendingRenamedFolders.has(folderName))
      continue;

    const nodes = Object.entries(folderContents).map(([fileName, file]) => _createNodeFromFile(fileName, file, usedIds));

    project.tabs.push({ id: generateTabId(), name: folderName, folderName, nodes });
  }

  // New node files found inside tabs the project already knows about.
  for (const tab of project.tabs) {
    const folderContents = nodeContentsByFolder[tab.folderName];
    if (!folderContents)
      continue;

    const knownFileNames = new Set(_collectFileNames(tab.nodes));
    tab.nodes = tab.nodes ?? [];

    for (const [fileName, file] of Object.entries(folderContents)) {
      const key = `${tab.folderName}/${fileName}`;
      if (knownFileNames.has(fileName) || pendingDeletedNodeKeys.has(key) || pendingRenamedNodeKeys.has(key))
        continue;

      tab.nodes.push(_createNodeFromFile(fileName, file, usedIds));
    }
  }

  project.themes = project.themes ?? [];
  const knownThemeIds = new Set(project.themes.map(theme => theme.id));
  const pendingDeletedThemeIds = project.session?.deletedThemeIds ?? {};
  for (const theme of disk.themes ?? []) {
    if (!knownThemeIds.has(theme.id) && !pendingDeletedThemeIds[theme.id])
      project.themes.push(theme);
  }

  project.languages = project.languages ?? [];
  const knownLanguageIds = new Set(project.languages.map(lang => lang.id));
  const pendingDeletedLanguageIds = project.session?.deletedLanguageIds ?? {};
  for (const lang of disk.languages ?? []) {
    if (!knownLanguageIds.has(lang.id) && !pendingDeletedLanguageIds[lang.id])
      project.languages.push(lang);
  }

  // files put into assets/ outside the app (not the old file of an asset renamed / deleted here)
  project.assets = project.assets ?? [];
  for (const name of disk.__assetFiles ?? []) {
    if (findAssetByName(project, name) || isKnownAssetFile(project, name))
      continue;
    const asset = createAsset({ name });
    project.assets.push(asset);
    // its size etc. come with its bytes (syncAssetInfo)
    if (project === getOpenProject())
      getAssetCache(project).load(asset.id, ASSET_PRIORITY.background);
  }

  return project;
}

/** docforge.exports.json -> profile envelopes (migrated by migrateProject); none without the file. */
function _unpackExportProfiles(file) {
  if (!isEnvelope(file) || !Array.isArray(file.data?.profiles))
    return [];
  return file.data.profiles.map(profile => wrapEntity('exportProfile', file.storageVersion, profile));
}

/**
 * Remembers the entries whose file couldn't be read (e.g. locked): they are empty, but the save
 * must not overwrite or delete their file.
 * @param {Object} project - just loaded
 * @param {string[]} unreadableFiles - of the folder read
 */
function _markUnreadNodes(project, unreadableFiles) {
  const unreadable = new Set(unreadableFiles.map(path => path.toLowerCase()));
  if (!unreadable.size)
    return;

  project.session ??= createProjectSession();
  for (const tab of project.tabs ?? []) {
    for (const node of flattenNodes(tab.nodes)) {
      const path = `${tab.folderName}/${node.fileName}`.toLowerCase();
      if (!node.content && (unreadable.has(`${PROJECT_TABS_DIR}/${tab.folderName}`.toLowerCase()) || unreadable.has(`${PROJECT_TABS_DIR}/${path}.md`)))
        project.session.unreadNodes[node.id] = path;
    }
  }
}

/**
 * Before a save: entries that couldn't be read when loading get their content now if their file is
 * readable again. Edited or deleted ones are saved like any other.
 * @param {Object} project - mutated in place
 * @param {Object} nodeContentsByFolder - as on disk, the files of these entries are taken out
 */
function _restoreUnreadNodes(project, nodeContentsByFolder) {
  const unread = project.session?.unreadNodes ?? {};
  let isRestored = false;

  for (const [nodeId, path] of Object.entries(unread)) {
    const node = findNodeInProject(project, nodeId)?.node;
    if (!node || node.content) {
      delete unread[nodeId];
      continue;
    }

    const folderName = Object.keys(nodeContentsByFolder).find(name => path.startsWith(`${name.toLowerCase()}/`));
    const folder = nodeContentsByFolder[folderName];
    const fileName = Object.keys(folder ?? {}).find(name => `${folderName}/${name}`.toLowerCase() === path);
    if (fileName !== undefined) {
      node.content = folder[fileName].content;
      node.updatedAt = normalizeNodeUpdatedAt(folder[fileName].updatedAt);
      delete folder[fileName];
      delete unread[nodeId];
      isRestored = true;
    }
    // the old folder of a renamed tab is no new tab
    if (folder && !Object.keys(folder).length && !project.tabs.some(tab => tab.folderName === folderName))
      delete nodeContentsByFolder[folderName];
  }

  if (!isRestored)
    return;
  // the undo steps still have the empty content
  project.session.history = null;
  eventBus.emit('history:change', { project });
  if (project === getOpenProject())
    session.notify('openProject', { value: project, previousValue: project }, 'tabs:nodes');
}

function _collectFileNames(nodes) {
  return (nodes ?? []).flatMap(node => [node.fileName ?? node.name, ..._collectFileNames(node.children)]);
}

/**
 * The tabs of the config by their folder. A tab without a folder takes the unknown folder with
 * most of its files (renamed outside the app), including the new name.
 * @param {Object[]} configTabs
 * @param {Object} nodeContentsByFolder
 * @returns {Map<string, Object>}
 */
function _matchTabFolders(configTabs, nodeContentsByFolder) {
  const folderOf = tab => tab.folderName ?? tab.name;
  const known = new Set(configTabs.map(folderOf));
  const free = new Set(Object.keys(nodeContentsByFolder).filter(folderName => !known.has(folderName)));

  return new Map(configTabs.map(tab => {
    if (nodeContentsByFolder[folderOf(tab)])
      return [folderOf(tab), tab];

    const ids = new Set(_collectNodeIds(tab.nodes));
    let folderName = null;
    let most = 0;
    for (const candidate of free) {
      const count = Object.values(nodeContentsByFolder[candidate]).filter(file => ids.has(file.id)).length;
      if (count > most)
        [folderName, most] = [candidate, count];
    }
    if (!folderName)
      return [folderOf(tab), tab];

    free.delete(folderName);
    return [folderName, { ...tab, name: folderName, folderName }];
  }));
}

function _collectNodeIds(nodes) {
  return (nodes ?? []).flatMap(node => [node.id, ..._collectNodeIds(node.children)]);
}

/** Name of an entry whose file was copied or renamed outside the app: its frontmatter still has the old one. */
function _nameFromFile(fileName, file) {
  return slugify(file.name) === fileName ? file.name : fileName;
}

/**
 * Entry for a file the project doesn't know yet. A copy of a known file has its ID, it gets an own one.
 * @param {string} fileName
 * @param {Object} file - of `__nodeContents`
 * @param {Set<string>} usedIds - every node ID of the project, the new one is added
 * @returns {Object}
 */
function _createNodeFromFile(fileName, file, usedIds) {
  const isCopy = usedIds.has(file.id);
  const id = isCopy ? generateNodeId() : file.id ?? generateNodeId();
  usedIds.add(id);
  return {
    id,
    name: isCopy ? _nameFromFile(fileName, file) : file.name,
    fileName,
    content: file.content ?? '',
    updatedAt: normalizeNodeUpdatedAt(file.updatedAt),
    children: [],
  };
}

// ─── Filesystem-safe naming ─────────────────────────────────────────────────
//
// Folder-project tabs/nodes (and, the same way, themes/languages - see
// ElectronDocumentIOAdapter._writeThemes/_writeLanguages) are written to disk
// under human-readable names instead of their internal ids, so the resulting
// project folder is browsable and diffable on its own (e.g. in git) instead
// of being a pile of `tab_a1b2c3/node_x9y8z7.md`-style paths.
//
// Since names aren't unique or filesystem-safe by nature (two tabs/nodes/
// themes/languages can share a name, or contain characters that aren't valid
// in a path), each name is turned into a disambiguated "slug" via
// `uniqueSlug()` - that slug is what actually becomes the folder/file name on
// disk, while `id` stays the stable internal identifier used everywhere else
// (tree structure, selection state, etc.). For tabs/nodes the chosen slug is
// persisted alongside the id in the config (`tabs[].folderName`,
// `...nodes[].fileName`) so re-reading a folder can match disk entries back
// to the right tree position even across renames or same-name collisions -
// see `_reconcileFolderProject`. Themes/languages don't need that: their id
// is embedded in the file itself (via wrapEntity/unwrapEntity), so the
// filename is purely cosmetic and can be recomputed fresh on every save.

const INVALID_FS_CHARS = /[<>:"/\\|?*\x00-\x1f]/g;

/** Device names on Windows, also with an extension (CON.md): git and other programs can't open such files. */
const RESERVED_FS_NAME = /^(con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])(?=\s*(?:\.|$))/i;

/**
 * Turns an arbitrary tab/node/theme/language name into a filesystem-safe
 * base name. Falls back to a generic name if nothing usable remains (e.g. a
 * name made up entirely of invalid characters).
 * @param {string} name
 * @returns {string}
 */
export function slugify(name) {
  const cleaned = (name ?? '')
    .replace(INVALID_FS_CHARS, '')
    .trim()
    .replace(/\.+$/, '') // trailing dots are invalid/stripped on Windows
    .replace(RESERVED_FS_NAME, '$1_');

  return cleaned || 'Unnamed';
}

/**
 * Picks a filesystem-safe name for `name` that is unique within `usedNames`,
 * appending " (2)", " (3)", … on collision (e.g. two tabs both named "Setup"
 * become "Setup" and "Setup (2)"). Mutates `usedNames` as a side effect.
 * @param {string} name
 * @param {Set<string>} usedNames - lower-cased names already taken in this scope.
 * @returns {string}
 */
export function uniqueSlug(name, usedNames) {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${base} (${suffix})`;
    suffix++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

// ─── Serialization ──────────────────────────────────────────────────────────
//
// 'file' projects are stored as a single, id-less JSON document - identical to the
// .dfproj import/export format. Re-opening a file always regenerates fresh internal ids.
//
// 'folder' projects are split across several files/folders on disk - see the
// layout comment in @core/AppMeta.js. Tree structure (nesting, order) is kept
// in the config via `id`, but the actual folder/file each tab/node is written
// to is named after it (`folderName` / `fileName`, see "Filesystem-safe
// naming" above) rather than after its id, so saves can still be reconciled
// against what's already there instead of blindly overwriting everything.

/**
 * Builds the JSON-serializable payload for `documentIO.write`.
 * @param {Object} project
 * @param {string} kind - 'file' | 'folder'
 * @returns {Object}
 */
export function serializeProject(project, kind) {
  if (kind !== 'folder')
    return wrapStoredProject(cleanSaveProject(project));

  const nodeContents = {};
  const usedTabNames = new Set();

  const stripContent = (nodes, tabFolderName, usedNodeNames) => (nodes ?? []).map(node => {
    const fileName = uniqueSlug(node.name, usedNodeNames);
    node.fileName = fileName;
    nodeContents[tabFolderName][fileName] = { id: node.id, name: node.name, content: node.content ?? '', updatedAt: node.updatedAt ?? null };
    const { type, mergeDescendants } = stripUnusedNodeTypeFields(node);
    const { tagExpression, inheritTags, propagateTags } = stripDefaultNodeTagFields(node);
    return {
      id: node.id,
      name: node.name,
      fileName,
      type,
      ...(mergeDescendants !== undefined ? { mergeDescendants } : {}),
      ...(tagExpression !== undefined ? { tagExpression } : {}),
      ...(inheritTags !== undefined ? { inheritTags } : {}),
      ...(propagateTags !== undefined ? { propagateTags } : {}),
      children: stripContent(node.children, tabFolderName, usedNodeNames),
    };
  });

  const tabs = (project.tabs ?? []).map(tab => {
    const folderName = uniqueSlug(tab.name, usedTabNames);
    tab.folderName = folderName;
    nodeContents[folderName] = {};
    const usedNodeNames = new Set();
    return {
      id: tab.id,
      name: tab.name,
      folderName,
      nodes: stripContent(tab.nodes, folderName, usedNodeNames),
    };
  });

  // the config file is the project envelope; themes/languages get their own files (wrapped by the adapter)
  const config = {
    id: project.id,
    name: project.name,
    settings: project.settings,
    languagesStyles: (project.languagesStyles ?? []).map(style => wrapEntity('highlightStyle', LANGUAGE_STYLE_SCHEMA_VERSION, style)),
    links: project.links ?? [],
    assets: project.assets ?? [],
    tabs,
  };

  return {
    project: wrapEntity('project', PROJECT_SCHEMA_VERSION, config),
    themes: project.themes ?? [],
    languages: project.languages ?? [],
    __nodeContents: nodeContents,
    __deletedTabFolders: Object.values(project.session?.deletedTabIds ?? {}),
    __deletedNodeFiles: Object.values(project.session?.deletedNodeIds ?? {}),
    // null -> the adapter removes a previously generated guide
    __formatGuide: isFormatGuideEnabled(project) ? buildFormatGuide(project) : null,
    // docforge.exports.json, the profiles in the file's version
    exportProfiles: wrapEntity('exportProfiles', EXPORT_PROFILE_SCHEMA_VERSION, { profiles: project.exportProfiles ?? [] }),
    // assets/: every other file there is removed
    __assetNames: (project.assets ?? []).map(asset => asset.name),
  };
}

/**
 * Reconstructs a runtime project from a payload previously built by `serializeProject`.
 * @param {Object} parsed
 * @param {string} kind - 'file' | 'folder'
 * @returns {Object|null}
 */
function _deserializeProject(parsed, kind) {
  if (kind !== 'folder')
    return unwrapEntity(parsed, migrateProject, PROJECT_SCHEMA_VERSION);

  // config files without envelope (before project schema 5) run every step
  const configIsEnvelope = isEnvelope(parsed.project);
  const config = configIsEnvelope ? parsed.project.data : parsed.project;
  const storedVersion = configIsEnvelope ? parsed.project.storageVersion : 0;
  if (!config || typeof config !== 'object')
    return null;

  const project = migrateProject(_reconcileFolderProject({ ...parsed, project: config }), storedVersion);
  _markUnreadNodes(project, parsed.__unreadableFiles ?? []);
  return project;
}

/**
 * Reconciles the config file's project (hierarchy/names only, no content) with
 * what the active documentIO adapter's `_readFolder()` actually found on disk:
 * - fills in node content from `__nodeContents`, matched by `fileName`/
 *   `folderName` (the actual on-disk name) rather than by id - a node/tab
 *   keeps its `id` (and therefore its selection/session state etc.) even if
 *   its file was renamed on disk between reads, as long as the config still
 *   lists it
 * - a node whose file was deleted is dropped, unless it still has children
 * - any node file that exists but isn't referenced anywhere in a tab's node
 *   tree is appended flat at the root of the tab it was found in. Its id is
 *   recovered from the file's frontmatter (`__nodeContents[...].id`) when
 *   present, so it survives across reads instead of getting a new one every
 *   time the same orphan is re-discovered; only truly new files (no
 *   frontmatter id, e.g. hand-created on disk) get a freshly generated one,
 *   and copies of another file (its id is already in use)
 * - a node whose file is missing takes the unreferenced file of its tab with
 *   the same id (renamed outside the app); if that file is in another tab, the
 *   node moves there
 * - any tab folder that exists on disk but isn't in the config file's tab
 *   list becomes a new tab (folder name used as name, fresh id generated)
 * - `themes` / `languages` are taken as-is from their own files, never from
 *   the config - a project can have multiple user-created themes; which one
 *   is active is tracked separately in `project.settings.currentThemeId`
 *
 * This is deliberately folder-structure-driven rather than config-path-driven,
 * so manually adding a node file, tab folder, or language file and reopening
 * the project is enough for it to show up - see @core/AppMeta.js.
 *
 * (This is the "read time" counterpart to `_absorbNewDiskContent` above,
 * which does the equivalent job right before a *save* so disk-only additions
 * survive a write even without the user reopening the project first.)
 *
 * @param {Object} parsed - { project, theme, languages, __nodeContents }, as
 *                           returned by documentIO.read(path, 'folder')
 * @returns {Object} project (still needs migrateProject() applied)
 */
function _reconcileFolderProject(parsed) {
  const nodeContentsByFolder = parsed.__nodeContents ?? {};
  const configTabs = parsed.project.tabs ?? [];
  const configTabsByFolder = _matchTabFolders(configTabs, nodeContentsByFolder);

  // Every folder found on disk (incl. ones the config file doesn't know
  // about yet) drives the tab list - not just what's listed in the config.
  const allFolderNames = new Set([...configTabsByFolder.keys(), ...Object.keys(nodeContentsByFolder)]);

  const usedIds = new Set();

  const newFileIds = new Set([...allFolderNames].flatMap(folderName => {
    const known = new Set(_collectFileNames(configTabsByFolder.get(folderName)?.nodes));
    return Object.entries(nodeContentsByFolder[folderName] ?? {}).filter(([fileName]) => !known.has(fileName)).map(([, file]) => file.id);
  }));
  // files that are there but can't be read are not deleted; no tab folder at all: an incomplete copy, nothing is dropped
  const unreadable = new Set((parsed.__unreadableFiles ?? []).map(path => path.toLowerCase()));
  const isDeleted = (folderName, fileName) => Object.keys(nodeContentsByFolder).length > 0
    && ![folderName, `${folderName}/${fileName}.md`].some(path => unreadable.has(`${PROJECT_TABS_DIR}/${path}`.toLowerCase()));
  const movedNodes = new Map(); // node ID -> config node whose file is in another tab folder now

  const tabs = Array.from(allFolderNames).map(folderName => {
    const configTab = configTabsByFolder.get(folderName);
    const folderContents = nodeContentsByFolder[folderName] ?? {};

    const usedFileNames = new Set(_collectFileNames(configTab?.nodes));
    const newFileNames = Object.keys(folderContents).filter(fileName => !usedFileNames.has(fileName));
    const mergeTree = (nodes) => (nodes ?? []).flatMap(node => {
      let fileName = node.fileName ?? node.name;
      let file = folderContents[fileName];
      const renamed = file ? undefined : newFileNames.find(name => folderContents[name].id === node.id && !usedFileNames.has(name));
      if (renamed !== undefined) {
        fileName = renamed;
        file = { ...folderContents[renamed], name: _nameFromFile(renamed, folderContents[renamed]) };
        usedFileNames.add(renamed);
      }

      const isMoved = !file && newFileIds.has(node.id);
      if (isMoved)
        movedNodes.set(node.id, node);
      // older versions could save the same ID twice
      const id = isMoved || usedIds.has(node.id) ? generateNodeId() : node.id;
      usedIds.add(id);

      const children = mergeTree(node.children);
      // stays (empty) only as the parent of the entries that are still here
      if (!children.length && (isMoved || (!file && isDeleted(folderName, fileName))))
        return [];

      return {
        id,
        name: file?.name ?? node.name,
        fileName,
        content: file?.content ?? '',
        type: node.type,
        mergeDescendants: node.mergeDescendants,
        tagExpression: node.tagExpression,
        inheritTags: node.inheritTags,
        propagateTags: node.propagateTags,
        updatedAt: file?.updatedAt,
        children,
      };
    });

    return {
      id: configTab?.id ?? generateTabId(),
      name: configTab?.name ?? folderName,
      folderName,
      nodes: mergeTree(configTab?.nodes),
      newFileNames: newFileNames.filter(fileName => !usedFileNames.has(fileName)),
    };
  });

  // Node files not referenced anywhere in the tree -> flat at the tab root. After all
  // trees, so that a copy in an earlier tab doesn't take the ID of its original.
  for (const tab of tabs) {
    for (const fileName of tab.newFileNames) {
      const node = _createNodeFromFile(fileName, nodeContentsByFolder[tab.folderName][fileName], usedIds);
      const { type, mergeDescendants, tagExpression, inheritTags, propagateTags } = movedNodes.get(node.id) ?? {};
      tab.nodes.push({ ...node, type, mergeDescendants, tagExpression, inheritTags, propagateTags });
    }
    delete tab.newFileNames;
  }

  // assets: the entries of the config whose file is there, plus a new one for every other file in assets/
  // (size, hash, image size: syncAssetInfo when the bytes load)
  let assets = normalizeAssetList(parsed.project.assets);
  if (Array.isArray(parsed.__assetFiles)) {
    const files = new Set(parsed.__assetFiles.map(name => name.toLowerCase()));
    assets = assets.filter(asset => files.has(asset.name.toLowerCase()));
    for (const name of parsed.__assetFiles) {
      if (!findAssetByName({ assets }, name))
        assets.push(createAsset({ name }));
    }
  }

  return {
    ...parsed.project,
    tabs,
    themes: parsed.themes ?? [],
    languages: parsed.languages ?? [],
    exportProfiles: _unpackExportProfiles(parsed.exportProfiles),
    assets,
  };
}