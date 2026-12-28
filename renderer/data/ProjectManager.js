import {
  PROJECT_SCHEMA_VERSION,
  THEME_SCHEMA_VERSION,
  SYNTAX_DEFINITION_SCHEMA_VERSION,
  LANGUAGE_STYLE_SCHEMA_VERSION,
  EXPORT_PROFILE_SCHEMA_VERSION,
  FILE_EXTENSION_PROJECT,
  FILE_EXTENSION_PROJECT_CONFIG,
  RECENT_PROJECT_SOURCE_TYPE_FILE,
  RECENT_PROJECT_SOURCE_TYPE_FOLDER,
  RECENT_PROJECT_SOURCE_TYPE_IN_APP
} from '@core/AppMeta.js';
import { state } from '@core/State.js';
import { getSettingNumber } from '@core/Settings.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { PROJECT_PRESETS } from '@core/presets/ProjectPresets.js';
import { isPlatformWeb, isDevelopment } from '@core/Platform.js';
import { openFolder, showInFolder, trashPath, pathExists } from '@core/PlatformFiles.js';
import { combinePath } from '@core/Path.js';
import { getPresetDocThemes } from '@data/DocThemeManager.js';
import { normalizeNodeType, normalizeNodeMergeMode, stripUnusedNodeTypeFields, stripUnknownNodeUpdatedAt } from '@data/NodeTypes.js';
import { normalizeNodeTagFields, stripDefaultNodeTagFields, normalizeTagList, getProjectTags, renameTagInProject, removeTagFromProject } from '@data/TagManager.js';
import { migrateProject } from '@migration/ProjectMigration.js';
import { wrapEntity, unwrapEntity } from '@core/Envelope.js';
import { removeNodeIdsFromLinkRefs } from '@data/LinkManager.js';
import { prepareHistoryStep, commitHistoryStep } from '@data/ProjectHistory.js';
import { addAssetSource, markAssetsUnsaved, copyAssetsToStorage, deleteWebProjectAssets } from '@data/AssetManager.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { generateId, isQueryMatchesBuiltIn, normalizeTabSize, getProjectTabSize, DEFAULT_TAB_SIZE } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';

export const MAX_NUMBER_OF_RECENT_PROJECTS = 10;

// ─── ID Generation ────────────────────────────────────────────────────────────

/**
 * Generates a short, collision-resistant unique ID for a project.
 * @returns {string}
 */
export function generateProjectId() {
  return 'project_' + generateId();
}

/**
 * Generates a short, collision-resistant unique ID for a tab.
 * @returns {string}
 */
export function generateTabId() {
  return 'tab_' + generateId();
}

/**
 * Generates a short, collision-resistant unique ID for a node.
 * @returns {string}
 */
export function generateNodeId() {
  return 'node_' + generateId();
}

// ─── Factory Functions ────────────────────────────────────────────────────────

/**
 * Creates a new project.
 * @param {string} name
 * @returns {Object} Project
 */
export function createProject(name) {
  return {
    id: generateProjectId(),
    name,
    createdAt: Date.now(),
    tabs: [createDefaultTab()],
    themes: [],
    languages: [],        // all custome langs
    languagesStyles: [],  // all custome language styles
    links: [],            // reference links, see @data/LinkManager.js
    exportProfiles: [],   // saved export settings, see @data/ExportProfileManager.js
    assets: [],           // images and other files, see @data/AssetManager.js
    // only a new project takes the tab size of the preferences, loaded ones keep theirs (or the default)
    settings: { ...createProjectSettings(), tabSize: normalizeTabSize(getSettingNumber('defaultTabSize')) },

    sourcePath: null,   // absolute path. is null on web
    sourceKind: null,   // 'file' | 'folder' | null

    // session attributes (att that will not be stored)
    session: createProjectSession(),

  };
}

/**
 * Creates the default "Documentation" tab with an empty node list.
 * @returns {Object} Tab
 */ 
export function createDefaultTab() {
  const nodeName = t('data.project.defaultEntry');
  return { id: generateTabId(), name: t('data.project.defaultTab'), nodes: [ { ...createNode(nodeName, `# ${nodeName}\n\n`), updatedAt: Date.now() } ] };
}

/**
 * Creates a tab within a project if project is not null
 * @param {Object} project
 * @param {string} name
 * @returns {Object} Tab
 */
export function createTab(tabname, project = null) {
  const tab = { id: generateTabId(), name: tabname, nodes: [] };
  project?.tabs.push(tab);
  return tab;
}

/**
 * Creates a new tree node object.
 * @param {string} name
 * @param {string} [content]
 * @param {Array} [children]
 * @param {Object} [options]
 * @param {string} [options.type] - see NODE_TYPE in @data/NodeTypes.js
 * @param {string} [options.mergeDescendants] - see NODE_MERGE_MODE in @data/NodeTypes.js
 * @param {string} [options.tagExpression] - tag fields, see @data/TagManager.js
 * @param {boolean} [options.inheritTags]
 * @param {boolean} [options.propagateTags]
 * @returns {Object}
 */
export function createNode(name, content = '', children = [], { type, mergeDescendants, ...tagFields } = {}) {
  return {
    id: generateNodeId(),
    name,
    content,
    type: normalizeNodeType(type),
    mergeDescendants: normalizeNodeMergeMode(mergeDescendants),
    ...normalizeNodeTagFields(tagFields),
    updatedAt: null, // set by notifyProjectChange
    children,
  };
}

/**
 * Creates a new settings object
 * @returns {Object}
 */
export function createProjectSettings() {
  const presetId = getPresetDocThemes()[0]?.id ?? null;

  const defaultSettings = {
    isThemePreset: true,
    currentThemeId: presetId, // isThemePreset ? preset id : theme id
    formatGuide: createFormatGuideSettings(),
    tabSize: DEFAULT_TAB_SIZE, // createProject() sets the preferences value (defaultTabSize)
    tags: [],                  // known tags, see @data/TagManager.js
  }

  return defaultSettings;
}

/**
 * Sets the tab size of a project (see getProjectTabSize in @common/Common.js).
 * @param {Object} project
 * @param {number} size
 */
export function setProjectTabSize(project, size) {
  const tabSize = normalizeTabSize(size);
  if (getProjectTabSize(project) === tabSize && project.settings?.tabSize === tabSize)
    return;
  notifyProjectChange(project, p => {
    p.settings.tabSize = tabSize;
  }, 'settings');
}

/**
 * Settings of the generated format guide (docforge.README.md, see @common/FormatGuideBuilder.js)
 * @returns {{ enabled: boolean, preferences: string }}
 */
export function createFormatGuideSettings() {
  return {
    enabled: false,     // folder projects write the guide on every save
    preferences: '',    // author's documentation preferences, included in the guide
  };
}

/**
 * @param {Object} project
 * @param {{ enabled?: boolean, preferences?: string }} changes
 */
export function setFormatGuideSettings(project, changes) {
  notifyProjectChange(project, p => {
    p.settings.formatGuide = { ...createFormatGuideSettings(), ...p.settings.formatGuide, ...changes };
  }, 'settings');
}

/**
 * Sets settings.tags in one undo step, after the rename / remove operations on the content.
 * Emits `:settings` (+ `:tabs:nodes` if content changed).
 * @param {Object} project
 * @param {Array<{ id, name, color, description }>} tags
 * @param {Array<{ type: 'rename', oldName: string, newName: string } | { type: 'remove', name: string }>} [operations]
 */
export function setProjectTags(project, tags, operations = []) {
  const nextTags = normalizeTagList(tags);
  if (!operations.length && JSON.stringify(nextTags) === JSON.stringify(getProjectTags(project)))
    return;

  let changedEntries = 0;
  notifyProjectChange(project, p => {
    for (const operation of operations) {
      changedEntries += operation.type === 'rename'
        ? renameTagInProject(p, operation.oldName, operation.newName)
        : removeTagFromProject(p, operation.name);
    }
    p.settings.tags = nextTags;
  }, 'settings');

  // reload content in the views, no own undo step
  if (changedEntries)
    session.notify('openProject', { value: project, previousValue: project }, 'tabs:nodes');
}

/**
 * Creates a fresh, empty session object for a project.
 *
 * `deletedTabIds`/`deletedNodeIds` are populated by `removeTabById` /
 * `removeNodeById` whenever a tab/node is removed from a *folder*-kind
 * project, so DocumentManager knows which folder/file to explicitly delete
 * from disk on the next save - see `serializeProject` /
 * `ElectronDocumentIOAdapter._deleteExplicit`. Both maps are cleared again
 * once that save succeeds.
 *
 * @returns {Object}
 */
export function createProjectSession() {
  const defaultSession = {
    builtIn: false,
    codeBlockCache: new Map(),
    // desktop only
    deletedTabIds: {},  // { [tabId]: folderName }
    deletedNodeIds: {}, // { [nodeId]: { tabFolderName, fileName } }
    renamedTabIds: {},  // { [tabId]: folderName }
    renamedNodeIds: {}, // { [nodeId]: { tabFolderName, fileName } }
    deletedThemeIds: {},    // { [themeId]: true }
    deletedLanguageIds: {}, // { [langId]: true }
    unreadNodes: {},    // { [nodeId]: '<folder>/<file>' } lower case, file couldn't be read when loading (DocumentManager)
    version: 0,        // unique id of the current state, new on every tracked change (notifyProjectChange)
    savedVersion: 0,   // version at the last save, unsaved changes if they differ
    history: null,     // undo / redo steps (@data/ProjectHistory.js), created on the first change
    recoveryChecked: false, // DocEditorView offered the crash backup already
    // asset bytes, see @data/AssetManager.js
    assetData: new Map(),        // assetId -> Blob
    unsavedAssetIds: new Set(),  // bytes not at the project's own source yet
    assetSources: [],            // other places to read bytes from
    assetCache: null,            // loaded assets as object URLs (@data/AssetCache.js), created on first use
  };

  return defaultSession;
}

export function createRecentProject(project) {
  if (isPlatformWeb()) {
    project.sourceKind = RECENT_PROJECT_SOURCE_TYPE_IN_APP;
    return {
      id: project.id,
      name: project.name,
      lastOpenedAt: Date.now(),
      // differs from desktop
      project: project,
      sourceKind: RECENT_PROJECT_SOURCE_TYPE_IN_APP,
    };
  } else {
    return {
      id: project.id,
      name: project.name,
      lastOpenedAt: Date.now(),
      // differs from web
      sourcePath: project.sourcePath,
      sourceKind: project.sourceKind,
    };
  }
}

/**
 * Removes internal runtime fields from a project object
 * and returns a clean save-safe version.
 *
 * This function strips:
 * - internal IDs
 * - timestamps
 * - session
 *
 * @param {Object} project - The project object to clean
 * @returns {Object} Clean project ready for save
 */
export function cleanSaveProject(project) {
  const { session, tabs, ...rest } = project;
  return {
    ...rest,
    tabs: (tabs ?? []).map(tab => ({
      ...tab,
      nodes: (tab.nodes ?? []).map(node => _cleanNode(node)),
    })),
  };
}

/**
 * Wraps the nested entries of a (cleaned) project in their own envelope, as they
 * are stored in every persisted project (.dfproj, export, backups, recents, presets).
 * Read back by migrateProject(). Does not change the given object.
 * @param {Object} project - result of cleanSaveProject / cleanExportProject
 * @returns {Object}
 */
export function wrapProjectEntries(project) {
  return {
    ...project,
    themes:          (project.themes ?? []).map(theme => wrapEntity('theme', THEME_SCHEMA_VERSION, theme)),
    languages:       (project.languages ?? []).map(lang => wrapEntity('language', SYNTAX_DEFINITION_SCHEMA_VERSION, lang)),
    languagesStyles: (project.languagesStyles ?? []).map(style => wrapEntity('highlightStyle', LANGUAGE_STYLE_SCHEMA_VERSION, style)),
    exportProfiles:  (project.exportProfiles ?? []).map(profile => wrapEntity('exportProfile', EXPORT_PROFILE_SCHEMA_VERSION, profile)),
  };
}

/**
 * The stored form of a whole project: its envelope with wrapped nested entries.
 * @param {Object} project - result of cleanSaveProject / cleanExportProject
 * @returns {Object}
 */
export function wrapStoredProject(project) {
  return wrapEntity('project', PROJECT_SCHEMA_VERSION, wrapProjectEntries(project));
}

/**
 * Removes internal runtime fields from a project object
 * and returns a clean export-safe version.
 *
 * This function strips:
 * - internal IDs
 * - timestamps
 * - session
 *
 * It also deeply cleans all tabs and node structures.
 *
 * @param {Object} project - The project object to clean
 * @returns {Object} Clean project ready for export
 */
export function cleanExportProject(project) {
  const {
    id,
    session,
    createdAt,
    tabs,
    sourcePath,
    sourceKind,
    ...rest
  } = project;

  return {
    ...rest,
    tabs: (tabs ?? []).map(tab => {
      const { nodes, ...tabRest } = tab;

      return {
        ...tabRest,
        nodes: (nodes ?? []).map(node => _cleanNode(node))
      };
    })
  };
}

function _cleanNode(node) {
  const rest = stripUnknownNodeUpdatedAt(stripDefaultNodeTagFields(stripUnusedNodeTypeFields(node)));

  return {
    ...rest,
    children: (node.children ?? []).map(child => _cleanNode(child))
  };
}

/**
 * A node with its children as stored, without its file (fileName) and last change, e.g. for the clipboard.
 * @param {Object} node
 * @returns {Object}
 */
export function cleanCopyNode(node) {
  const { fileName, updatedAt, children, ...rest } = _cleanNode(node);
  return { ...rest, children: (node.children ?? []).map(child => cleanCopyNode(child)) };
}

/**
 * The least recently opened project, which the next new one replaces.
 * @returns {Object|null} recents entry, null while there is room
 */
export function getRecentProjectToDrop() {
  const recentProjects = state.get('recentProjects');
  if (!Array.isArray(recentProjects) || recentProjects.length < MAX_NUMBER_OF_RECENT_PROJECTS)
    return null;
  return recentProjects.reduce((oldest, entry) => (entry.lastOpenedAt < oldest.lastOpenedAt ? entry : oldest));
}

export function addRecentProject(project) {
  let recentProjects = state.get('recentProjects');

  if (!Array.isArray(recentProjects))
    recentProjects = [];

  for(let i = 0; i < recentProjects.length; i++) {
    const curr = recentProjects[i];
    if (curr.sourceKind === project.sourceKind &&
      curr.sourcePath === project.sourcePath) {
      return curr.id;
    }
  }

  const dropped = getRecentProjectToDrop();
  if (dropped) {
    recentProjects.splice(recentProjects.indexOf(dropped), 1);
    _deleteRecentProjectAssets(dropped);
  }

  recentProjects.push(
    createRecentProject(project)
  );
  state.set('recentProjects', recentProjects);
  return recentProjects[recentProjects.length - 1].id;
}

export function removeRecentProject(projectId) {
  let recentProjects = state.get('recentProjects');

  if (!Array.isArray(recentProjects))
    return;

  for (let i = 0; i < recentProjects.length; i++) {
    if (recentProjects[i].id === projectId) {
      const [removed] = recentProjects.splice(i, 1);
      _deleteRecentProjectAssets(removed);
      break;
    }
  } 

  state.set('recentProjects', recentProjects);
}

/** Web: the project of a recents entry only lives there, its assets go with it. */
function _deleteRecentProjectAssets(entry) {
  if (entry?.project && entry.id)
    deleteWebProjectAssets(entry.id);
}

/**
 * Opens a project of the recents by id and navigates to the DocEditor.
 *
 * - Web entries hold the whole project (`entry.project`).
 * - Desktop entries hold `sourcePath`/`sourceKind` and are read again by openDocument().
 * - If the file/folder can't be opened (e.g. drive not connected, Git conflict), a toast
 *   shows why and the entry stays, only the user removes it (Hub).
 *
 * @param {string} projectId
 * @returns {Promise<void>}
 */
export async function openRecentProject(projectId) {
  const recentProjects = state.get('recentProjects');
  const entry = recentProjects.find(p => p.id === projectId);

  if (!entry) {
    eventBus.emit('toast:show', { message: t('data.project.notInRecents'), type: 'error' });
    return;
  }

  if (entry.project) {
    entry.project.id = projectId;
    openProjectInEditor(entry.project, { addToRecents: false });
    return;
  }

  if (!entry.sourcePath) {
    eventBus.emit('toast:show', { message: t('data.project.invalidEntry'), type: 'error' });
    return;
  }

  try {
    const { pathExists } = await import('@core/PlatformFiles.js');
    if (!(await pathExists(entry.sourcePath))) {
      eventBus.emit('toast:show', { message: t('data.project.sourceMissing', { path: entry.sourcePath }), type: 'error' });
      return;
    }

    const { openDocument } = await import('@core/DocumentManager.js');

    // openDocument navigates itself on success; reopening a known path never
    // re-adds it to recents.
    const result = await openDocument(entry.sourceKind || RECENT_PROJECT_SOURCE_TYPE_FILE, entry.sourcePath);
    // null: openDocument has shown the error
    if (result)
      result.id = projectId;
  } catch (error) {
    eventBus.emit('toast:show', {
      message: t('data.project.openFailed', { message: error.message }),
      type: 'error'
    });
  }
}

/**
 * Opens a project
 *
 * @param {Object} project - The project object to open.
 * @param {Object} options - Optional parameters.
 * @param {boolean} options.addToRecents - Whether the project should be added to the recent projects list (default: true).
 */
export function openProject(project, options = { addToRecents: true }) {
  if (!project) {
    eventBus.emit('toast:show', { 
      message: t('data.project.invalidData'),
      type: 'error' 
    });
    return;
  }

  // web: the recents entry holds the saved state, the editor works on a copy
  // so unsaved changes can be discarded
  let projToOpen = isPlatformWeb() ? cloneProject(project) : project;
  if (options.addToRecents) {
    const projectId = addRecentProject(project);
    if (projectId !== projToOpen.id) {
      openRecentProject(projectId);
      return;
    } 
  }

  session.set('previewTagFilter', null);
  session.set('openProject', projToOpen);
  eventBus.emit('navigate:docEditor');
}

/**
 * Opens a project and navigates to the DocEditor.
 *
 * @param {Object} project - The project object to open.
 * @param {Object} options - Optional parameters.
 * @param {boolean} options.addToRecents - Whether the project should be added to the recent projects list (default: true).
 */
export function openProjectInEditor(project, options = { addToRecents: true }) {
  openProject(project, options);
}

/**
 * Closes a current open project
 */
export function closeProject() {
  eventBus.emit('save:request');
  session.set('openProject', null);
  session.set('activeTabId', null);
  session.set('activeNodeId', null);
  session.set('previewTagFilter', null);
  eventBus.emit('navigate:projectHub');
}

export function revealOpenProject() {
  _revealProjectSource(getOpenProject());
}

export function revealRecentProject(projectId) {
  _revealProjectSource(findRecentProject(projectId));
}

/**
 * True if the recent project has a file or folder on disk that can be moved to the trash.
 * @param {Object} recentProject
 * @returns {boolean}
 */
export function hasTrashableProjectSource(recentProject) {
  if (isPlatformWeb() || !recentProject?.sourcePath)
    return false;
  return recentProject.sourceKind === RECENT_PROJECT_SOURCE_TYPE_FILE
    || recentProject.sourceKind === RECENT_PROJECT_SOURCE_TYPE_FOLDER;
}

/**
 * Moves the project's .dfproj file or project folder to the OS trash.
 * Only touches paths that are clearly a DocForge project: a file with the
 * project extension, or a folder that holds the project config.
 * @param {string} projectId
 * @returns {Promise<boolean>} true if it was moved
 */
export async function trashRecentProjectSource(projectId) {
  const recentProject = findRecentProject(projectId);
  if (!hasTrashableProjectSource(recentProject))
    return false;

  const { sourcePath, sourceKind } = recentProject;
  if (sourceKind === RECENT_PROJECT_SOURCE_TYPE_FILE && !sourcePath.toLowerCase().endsWith(FILE_EXTENSION_PROJECT))
    return false;
  if (sourceKind === RECENT_PROJECT_SOURCE_TYPE_FOLDER && !(await pathExists(combinePath(sourcePath, FILE_EXTENSION_PROJECT_CONFIG))))
    return false;

  return trashPath(sourcePath);
}

function _revealProjectSource(project) {
  if (!project?.sourcePath)
    return;

  if (project.sourceKind === RECENT_PROJECT_SOURCE_TYPE_FILE) {
    showInFolder(project.sourcePath);
  } else if (project.sourceKind === RECENT_PROJECT_SOURCE_TYPE_FOLDER) {
    openFolder(project.sourcePath);
  }
}

// ─── Active Project/Tab Accessors ─────────────────────────────────────────────

/**
 * Returns the currently open project object, or null if none is opend.
 * @returns {Object|null}
 */
export function getOpenProject() {
  return session.get('openProject');
}

/**
 * Returns the doc theme object of the currently active project.
 * Falls back to an null if no project is selected or the project has no falid theme.
 * @returns {Object} DocTheme
 */
export function getOpenProjectTheme() {
  const project = getOpenProject();
  return project ? project.theme : null
}

/**
 * Returns the active tab data ({ nodes: [] }) for the current project and tab.
 * @returns {Object|null}
 */
export function getActiveTab() {
  const project = getOpenProject();
  if (!project) 
    return null;

  const activeTabID = session.get('activeTabId');
  if (activeTabID === null)
    return null;
  
  return project.tabs.find(t => t.id === activeTabID) ?? null;
}

export function notifyOpenProjectChange(mutateFn, extension = null, options = {}) {
  const project = getOpenProject();
  if (!project)
    return false;

  return notifyProjectChange(
    project,
    mutateFn,
    extension,
    options
  );
}

/**
 * @param {Object} project
 * @param {(project: Object) => void} mutateFn
 * @param {string|null} [extension]
 * @param {object} [options]
 * @param {boolean} [options.trackChange=true] - false for changes the user didn't make
 *        (e.g. recomputed link usages); they don't count as unsaved changes and can't be undone.
 * @param {{ key?: string }} [options.history] - undo history (@data/ProjectHistory.js): changes with the
 *        same key in quick succession are one undo step (e.g. typing: 'content:<nodeId>')
 */
export function notifyProjectChange(project, mutateFn, extension = null, { trackChange = true, history = null } = {}) {
  const previousProject = { ...project };
  const wasUnsaved = hasUnsavedChanges(project);
  project.session ??= createProjectSession();
  const historyStep = trackChange && project === getOpenProject()
    ? prepareHistoryStep(project, extension, history)
    : null;
  const previousNodes = trackChange ? _snapshotNodeContents(project) : null;

  mutateFn(project);

  if (trackChange) {
    _stampChangedNodes(project, previousNodes);
    project.session.version = _nextProjectVersion();
    commitHistoryStep(project, historyStep);
  }

  session.notify('openProject', { value: project, previousValue: previousProject }, (extension ? extension : ''));
  _emitUnsavedChange(project, wasUnsaved);
  return true;
}

/** @returns {Map<string, { content: string, updatedAt: number|null }>} by node id */
function _snapshotNodeContents(project) {
  const nodes = (project.tabs ?? []).flatMap(tab => flattenNodes(tab.nodes));
  return new Map(nodes.map(node => [node.id, { content: node.content, updatedAt: node.updatedAt ?? null }]));
}

/** Sets updatedAt of new entries and of entries with changed content, unless the change set it itself (backup). */
function _stampChangedNodes(project, previousNodes) {
  const now = Date.now();
  for (const node of (project.tabs ?? []).flatMap(tab => flattenNodes(tab.nodes))) {
    const previous = previousNodes.get(node.id);
    const changed = previous
      ? previous.content !== node.content && previous.updatedAt === (node.updatedAt ?? null)
      : !node.updatedAt;
    if (changed)
      node.updatedAt = now;
  }
}

// versions are unique (not counted per project), so a state that undo brings back
// is "saved" again only if it really is the saved one
let _lastProjectVersion = 0;
function _nextProjectVersion() {
  return ++_lastProjectVersion;
}

/**
 * Sets the version after undo / redo restored a state (@data/ProjectHistory.js).
 * @param {Object} project
 * @param {number} version
 */
export function setProjectVersion(project, version) {
  if (!project?.session)
    return;
  const wasUnsaved = hasUnsavedChanges(project);
  project.session.version = version;
  _emitUnsavedChange(project, wasUnsaved);
}

// ─── Unsaved Changes ──────────────────────────────────────────────────────────

/**
 * True if the project changed since it was last saved (or opened).
 * @param {Object|null} project
 * @returns {boolean}
 */
export function hasUnsavedChanges(project) {
  const projectSession = project?.session;
  return !!projectSession && projectSession.version !== projectSession.savedVersion;
}

/**
 * Marks the project as saved up to `version`.
 * @param {Object} project
 * @param {number} [version] - the version that was written, defaults to the current one
 */
export function markProjectSaved(project, version = project?.session?.version) {
  if (!project?.session)
    return;

  const wasUnsaved = hasUnsavedChanges(project);
  project.session.savedVersion = version;
  _emitUnsavedChange(project, wasUnsaved);
}

/**
 * Deep copy of a project with a fresh session (nothing unsaved).
 * @param {Object} project
 * @returns {Object}
 */
export function cloneProject(project) {
  const session = createProjectSession();
  // asset bytes are immutable blobs: the copy can share them
  if (project.session?.assetData instanceof Map)
    session.assetData = new Map(project.session.assetData);
  if (project.session?.unsavedAssetIds instanceof Set)
    session.unsavedAssetIds = new Set(project.session.unsavedAssetIds);
  if (Array.isArray(project.session?.assetSources))
    session.assetSources = [...project.session.assetSources];
  if (project.session?.knownAssetFiles instanceof Set)
    session.knownAssetFiles = new Set(project.session.knownAssetFiles);
  return { ...structuredClone(cleanSaveProject(project)), session };
}

function _emitUnsavedChange(project, wasUnsaved) {
  const unsaved = hasUnsavedChanges(project);
  if (unsaved !== wasUnsaved)
    eventBus.emit('project:unsavedChange', { project, unsaved });
}

export function updateProjectLastOpenedAt(projectId, lastOpenedAt = null) {
  const recentProjects = state.get('recentProjects');
  if (!recentProjects)
    return false;

  const project = recentProjects.find((a) => a.id === projectId);
  if (!project)
      return false;

  const previous = recentProjects.map(p => p === project ? { ...p } : p);
  project.lastOpenedAt = lastOpenedAt ?? Date.now();

  state.notify('recentProjects', { value: recentProjects, previousValue: previous }, 'lastOpenedAt');
  return true;
}

export function findRecentProject(projectId) {
  const recentProjects = state.get('recentProjects');
  if (!recentProjects)
    return null;
  return recentProjects.find((a) => a.id === projectId);
}

/**
 * Finds a tab by ID within the given tab list (defaults to active project's tabs).
 * @param {string} tabID
 * @param {Array|null} [tabs]
 * @returns {Object|null}
 */
export function findTab(tabID, tabs = null) {
  if(tabID === null)
    return null;

  const searchTabs = tabs ?? (getOpenProject()?.tabs ?? []);
  if (!searchTabs)
    return null;
  return searchTabs.find(t => t.id === tabID) ?? null;
}

export function renameTabById(tabID, project, newName) {
  if (tabID === null || !project || newName == null)
    return false;

  const tab = findTab(tabID, project.tabs);
  if (!tab)
    return false;

  project.session ??= createProjectSession();
  project.session.renamedTabIds[tabID] = tab.folderName ?? tab.name;
  tab.name = newName;

  return true;
}

/**
 * Removes the tab with the specified ID from the given array of tabs.
 * Changes the active tab if the removed tab was active. Records the tab's
 * on-disk folder name in `project.session.deletedTabIds` (folder-kind
 * projects only really care, but it's harmless to always record) so
 * DocumentManager can explicitly delete the folder on the next save,
 * independent of the regular orphan-cleanup diff - see
 * `ElectronDocumentIOAdapter._deleteExplicit`.
 * @param {string} tabID
 * @param {Object} project
 * @returns {boolean} true if the tab was found and removed, false otherwise. Emits session:change:openProject:tabs
 */
export function removeTabById(tabID, project) {
  if (tabID === null || !project)
    return false;

  const tab = findTab(tabID, project.tabs);
  if (!tab)
    return false;

  project.tabs.splice(project.tabs.indexOf(tab), 1);

  project.session ??= createProjectSession();
  project.session.deletedTabIds[tabID] = tab.folderName ?? tab.name;
  removeNodeIdsFromLinkRefs(project, flattenNodes(tab.nodes).map(n => n.id));

  const activeID = session.get('activeTabId');
  if (activeID === tabID) {
    const newID = project.tabs.length > 0 ? project.tabs[0].id : null;
    session.set('activeNodeId', null);
    session.set('activeTabId', newID);
  }

  return true;
}

/**
 * Returns true if the recent project match the (lowercase) search query.
 * @param {Object} recentProject
 * @param {string} query - Should already be lowercased
 * @returns {boolean}
 */
export function recentProjectMatchesSearch(recentProject, query) {
  if (!query)
    return true;
  return recentProject.name.toLowerCase().includes(query);
}

/**
 * Returns true if the project preset match the (lowercase) search query.
 * @param {Object} projectPreset
 * @param {string} query - Should already be lowercased
 * @returns {boolean}
 */
export function projectPresetMatchesSearch(projectPreset, query) {
  if (!query) 
    return true;
  if(isQueryMatchesBuiltIn(query) && projectPreset.builtIn)
    return true;
  return projectPreset.name.toLowerCase().includes(query);
}


/**
 * Returns a combined list of all available project presets.
 * - Built-in presets (from PROJECT_PRESETS) with builtIn: true
 * - User-defined presets (from state.projectPresets) with builtIn: false
 *
 * Each preset has the following structure:
 * {
 *   id: string,
 *   name: string,
 *   description?: string,
 *   builtIn: boolean,
 *   factory: () => Object   // creates a new project object
 * }
 */
export function getAllProjectPresets() {
  const builtInPresets = PROJECT_PRESETS
    .filter(p => !p.devOnly || isDevelopment())
    .map(p => ({
      ...p,
      builtIn: true,
      factory: p.factory,
    }));

  const userPresets = state.get('projectPresets') || [];
  const userMapped = userPresets.map(p => {
    return {
      id: p.id,
      name: p.name || t('data.project.unnamedPreset'),
      description: p.description || t('data.project.userPreset'),
      builtIn: false,
      factory: () => {
        // templates keep the project schema they were saved with (in their envelope)
        const projectSnapshot = unwrapEntity(JSON.parse(JSON.stringify(p.project)), migrateProject, PROJECT_SCHEMA_VERSION);

        const newProject = {
          ...projectSnapshot,
          id: generateProjectId(),
          createdAt: Date.now(),
          lastOpenedAt: Date.now(),
          session: createProjectSession(),
        };

        // the asset bytes stay with the template until the new project is saved
        addAssetSource(newProject, { type: 'storage', prefix: getPresetAssetPrefix(p.id) });
        markAssetsUnsaved(newProject);
        return newProject;
      }
    };
  });

  return [...builtInPresets, ...userMapped];
}

/** Storage key segment of the asset bytes of a user template. */
export function getPresetAssetPrefix(presetId) {
  return `presetAssets:${presetId}`;
}

/**
 * Saves a copy of the project as a user template (state.projectPresets).
 * Everything is kept except ids, paths, session data (see cleanExportProject) and the last changes.
 * The asset bytes are stored as blobs (getPresetAssetPrefix).
 * @param {Object} project
 * @param {Object} options
 * @param {string} options.name
 * @param {string} [options.description]
 * @returns {Promise<Object>} the new preset entry
 */
export async function createProjectPreset(project, { name, description = '' }) {
  const stored = JSON.parse(JSON.stringify(wrapStoredProject(cleanExportProject(project))));
  stored.data.tabs.flatMap(tab => flattenNodes(tab.nodes)).forEach(node => delete node.updatedAt);

  const preset = {
    id: generateId(),
    name,
    description,
    createdAt: Date.now(),
    project: stored,
  };

  await copyAssetsToStorage(project, getPresetAssetPrefix(preset.id));
  state.set('projectPresets', [...(state.get('projectPresets') ?? []), preset]);
  return preset;
}

export function renameProjectPreset(presetId, newName) {
  const presets = state.get('projectPresets') ?? [];
  if (!presets.some(p => p.id === presetId))
    return false;

  state.set('projectPresets', presets.map(p => p.id === presetId ? { ...p, name: newName } : p));
  return true;
}

export function removeProjectPreset(presetId) {
  const presets = state.get('projectPresets') ?? [];
  state.set('projectPresets', presets.filter(p => p.id !== presetId));
  storageManager.deleteBlobs(getPresetAssetPrefix(presetId));
}

// ─── Node Tree Operations ─────────────────────────────────────────────────────

/**
 * Recursively finds a node by ID and returns its context.
 * @param {string} nodeId
 * @param {Array} nodes - The node list to search in
 * @param {Object|null} parentNode
 * @returns {{ node: Object, parentNode: Object|null, siblings: Array } | null}
 */
export function findNodeContext(nodeId, nodes, parentNode = null) {
  if (nodeId === null || nodes === null)
    return null

  for (const node of nodes) {
    if (node.id === nodeId) {
      return {
        node,
        parentNode,
        siblings: parentNode ? parentNode.children : nodes,
      };
    }
    const found = findNodeContext(nodeId, node.children, node);
    if (found) 
      return found;
  }
  return null;
}

/**
 * Finds a node by ID within the given node list (defaults to active tab's nodes).
 * @param {string} nodeId
 * @param {Array|null} [nodes]
 * @returns {Object|null}
 */
export function findNode(nodeId, nodes = null) {
  if (nodeId === null)
    return null;

  const rootNodes = nodes ?? (getActiveTab()?.nodes ?? []);
  return findNodeContext(nodeId, rootNodes)?.node ?? null;
}

/**
 * Returns the path (array of nodes) from the root down to the target node.
 * @param {string} nodeId
 * @param {Array|null} [nodes]
 * @param {Array} [currentPath]
 * @returns {Array|null}
 */
export function getNodePath(nodeId, nodes = null, currentPath = []) {
  if (nodeId === null)
    return null;

  const rootNodes = nodes ?? (getActiveTab()?.nodes ?? []);
  for (const node of rootNodes) {
    if (node.id === nodeId) 
      return [...currentPath, node];
    const found = getNodePath(nodeId, node.children, [...currentPath, node]);
    if (found) 
      return found;
  }
  return null;
}

/**
 * Returns true if the node or any of its descendants match the (lowercase) search query.
 * @param {Object} node
 * @param {string} query - Should already be lowercased
 * @returns {boolean}
 */
export function nodeMatchesSearch(node, query) {
  if (!node || !query) 
    return true;

  if (node.name.toLowerCase().includes(query)) 
    return true;
  
  return node.children.some(child => nodeMatchesSearch(child, query));
}

export function renameNodeById(nodeId, nodes, project, tabFolderName, newName) {
  if (nodeId === null || !nodes || newName == null)
    return false;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];

    if (node.id === nodeId) {
      if (project) {
        project.session ??= createProjectSession();

        project.session.renamedNodeIds[nodeId] = {
          tabFolderName,
          fileName: node.fileName ?? node.name,
        };
      }

      node.name = newName;

      return true;
    }

    if (renameNodeById(
      nodeId,
      node.children,
      project,
      tabFolderName,
      newName
    )) {
      return true;
    }
  }

  return false;
}

/**
 * Removes a node (and all its descendants) from the tree by ID.
 *
 * When `project` is supplied, also records the removed node's on-disk file
 * name in `project.session.deletedNodeIds` (keyed by `tabFolderName` -
 * pass the owning tab's `folderName`) so DocumentManager can explicitly
 * delete the file on the next save, independent of the regular
 * orphan-cleanup diff - see `ElectronDocumentIOAdapter._deleteExplicit`.
 * `project`/`tabFolderName` are optional so existing call sites that don't
 * care about disk cleanup (e.g. in-memory-only manipulation) keep working.
 *
 * @param {string} nodeId
 * @param {Array} nodes
 * @param {Object|null} [project]
 * @param {string|null} [tabFolderName]
 * @returns {boolean} true if the node was found and removed. Emits session:change:openProject
 */
export function removeNodeById(nodeId, nodes, project = null, tabFolderName = null) {
  if (nodeId === null || !nodes)
    return false;

  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === nodeId) {
      const [removed] = nodes.splice(i, 1);

      if (project) {
        project.session ??= createProjectSession();
        flattenNodes([removed]).forEach(node => {
          project.session.deletedNodeIds[node.id] = {
            tabFolderName,
            fileName: node.fileName ?? node.name,
          };
        });
        removeNodeIdsFromLinkRefs(project, flattenNodes([removed]).map(n => n.id));
      }

      return true;
    }
    if (removeNodeById(nodeId, nodes[i].children, project, tabFolderName))
      return true;
  }

  return false;
}

/**
 * Moves a node (with its children) to another tab, at the end of the top level
 * or of `targetParentId`'s children. Also works inside the same tab.
 * Folder projects: the files in the old tab folder are deleted on the next
 * save (session.deletedNodeIds), the new tab gets new ones.
 * Emits session:change:openProject:tabs.
 * @param {Object} project
 * @param {string} nodeId
 * @param {string} targetTabId
 * @param {string|null} [targetParentId]
 * @param {object} [options]
 * @param {string|null} [options.afterNodeId] - sibling (child of targetParentId) to insert after, instead of the end
 * @returns {boolean} false if the move is not possible (e.g. into itself)
 */
export function moveNodeToTab(project, nodeId, targetTabId, targetParentId = null, { afterNodeId = null } = {}) {
  const sourceTab = project?.tabs?.find(tab => getNodePath(nodeId, tab.nodes));
  const targetTab = project?.tabs?.find(tab => tab.id === targetTabId);
  if (!sourceTab || !targetTab)
    return false;

  const node = findNode(nodeId, sourceTab.nodes);
  const parent = targetParentId ? findNode(targetParentId, targetTab.nodes) : null;
  if (!node || (targetParentId && !parent))
    return false;
  // not into itself or one of its children
  if (parent && flattenNodes([node]).some(n => n.id === parent.id))
    return false;

  notifyProjectChange(project, p => {
    removeNodeById(nodeId, sourceTab.nodes);
    if (sourceTab.id !== targetTab.id) {
      p.session ??= createProjectSession();
      flattenNodes([node]).forEach(n => {
        const pending = p.session.deletedNodeIds[n.id];
        // moved back before saving: its file in this folder must stay
        if (pending && pending.tabFolderName === targetTab.folderName)
          delete p.session.deletedNodeIds[n.id];
        else if (!pending)
          p.session.deletedNodeIds[n.id] = {
            tabFolderName: sourceTab.folderName,
            fileName: n.fileName ?? n.name,
          };
      });
    }
    const list = parent ? parent.children : targetTab.nodes;
    const after = afterNodeId ? list.findIndex(n => n.id === afterNodeId) : -1;
    list.splice(after === -1 ? list.length : after + 1, 0, node);
  }, 'tabs');

  return true;
}

/**
 * Collects all nodes in depth-first order (for export).
 * @param {Array} nodes
 * @returns {Array}
 */
export function flattenNodes(nodes) {
  if (!nodes)
    return [];

  const result = [];
  function walk(list) {
    list.forEach(node => {
      result.push(node);
      if (node.children.length) 
        walk(node.children);
    });
  }
  walk(nodes);
  return result;
}