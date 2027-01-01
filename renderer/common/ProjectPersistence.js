import { RECENT_PROJECT_SOURCE_TYPE_FILE } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { state } from '@core/State.js';
import { isPlatformWeb } from '@core/Platform.js';
import {
  addRecentProject,
  getRecentProjectToDrop,
  MAX_NUMBER_OF_RECENT_PROJECTS,
  getOpenProject,
  findRecentProject,
  notifyOpenProjectChange,
  markProjectSaved,
  cloneProject,
} from '@data/ProjectManager.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { saveWebProjectAssets } from '@data/AssetManager.js';
import { settings } from '@core/Settings.js';
import { askChoice } from '@common/BaseModals.js';
import { t } from '@core/i18n/I18n.js';

let _runningSave = null; // { project, version, promise }
let _nextSave = null;    // promise of the one save that waits for the running one

/**
 * Saves the open project: to its file/folder (desktop) or its recents entry (web).
 * Emits `save:complete:openProject`.
 * Called again while a save is running: without new changes it is the same save, else one more
 * save follows, no matter how often it is called.
 * @returns {Promise<boolean>}
 */
export async function saveOpenProject() {
  const project = getOpenProject();
  if (!project)
    return false;

  // edits made while the write is running stay unsaved
  const version = project.session?.version ?? 0;

  if (!_runningSave) {
    const promise = _saveOpenProject(project, version).finally(() => { _runningSave = null; });
    _runningSave = { project, version, promise };
    return promise;
  }

  if (_runningSave.project === project && _runningSave.version === version)
    return _runningSave.promise;

  _nextSave ??= _runningSave.promise.catch(() => {}).then(() => {
    _nextSave = null;
    // closed or loaded again from disk meanwhile
    return getOpenProject() === project ? saveOpenProject() : false;
  });
  return _nextSave;
}

async function _saveOpenProject(project, version) {
  let ok;
  if (isPlatformWeb()) {
    ok = await _saveWebProject(project);
  } else {
    const { saveDocument } = await import('@core/DocumentManager.js');
    ok = await saveDocument(project);
  }

  if (ok)
    markProjectSaved(project, version);

  eventBus.emit('save:complete:openProject');
  return ok;
}

/**
 * Saves only some items of the open project (e.g. an edited language) on top of its last
 * saved state, the other changes of the open project are not written. The open project
 * stays as it is (still unsaved). Used when leaving a project with only some changes kept.
 * @param {Object} project - the open project
 * @param {{ list: 'themes'|'languages'|'languagesStyles', item: Object }[]} items
 * @returns {Promise<boolean>}
 */
export async function saveProjectItemsOnly(project, items) {
  if (!project)
    return false;

  const putItems = saved => items.forEach(({ list, item }) => {
    saved[list] ??= [];
    const index = saved[list].findIndex(entry => entry.id === item.id);
    const copy = structuredClone(item);
    if (index >= 0)
      saved[list][index] = copy;
    else
      saved[list].push(copy);
  });

  if (isPlatformWeb()) {
    const entry = findRecentProject(project.id);
    if (!entry?.project)
      return false;
    putItems(entry.project);
    const recentProjects = state.get('recentProjects');
    state.notify('recentProjects', { value: recentProjects, previousValue: recentProjects }, 'project');
    return storageManager.saveNow('recentProjects');
  }

  if (!project.sourcePath)
    return false;

  const { openDocument, saveDocument } = await import('@core/DocumentManager.js');
  const saved = await openDocument(project.sourceKind, project.sourcePath, { openInEditor: false, addToRecents: false });
  if (!saved)
    return false;
  putItems(saved);
  return saveDocument(saved);
}

async function _saveWebProject(project) {
  const entry = findRecentProject(project.id);
  if (!entry)
    return false;

  const assetsOk = await saveWebProjectAssets(project);
  entry.name = project.name;
  entry.project = cloneProject(project);

  const recentProjects = state.get('recentProjects');
  state.notify('recentProjects', { value: recentProjects, previousValue: recentProjects }, 'project');
  return await storageManager.saveNow('recentProjects') && assetsOk;
}

/**
 * Web: asks before a new project deletes the least recently opened one (project limit).
 * Call it before saveProject() and before confirmLeaveOpenProject().
 * @returns {Promise<boolean>} false if the user cancels
 */
export async function confirmProjectLimit() {
  const dropped = isPlatformWeb() ? getRecentProjectToDrop() : null;
  if (!dropped || settings.get('hideWebProjectLimitWarn'))
    return true;

  const choice = await askChoice({
    title: t('common.projectLimit.title'),
    message: t('common.projectLimit.message', { max: MAX_NUMBER_OF_RECENT_PROJECTS, name: dropped.name }),
    choices: [
      { id: 'cancel', label: t('common.cancel') },
      { id: 'delete', label: t('common.projectLimit.confirm'), style: 'danger' },
    ],
  });
  return choice === 'delete';
}

/**
 * Saves a project to disk (desktop) or to memory (web) and registers it
 * in the recent-projects list. Shared by CreateProjectModal and
 * ImportProjectModal so the persistence logic only lives in one place.
 * @param {Object} project - The project object to save
 * @returns {Promise<string>} The id the project was registered under
 */
export async function saveProject(project) {
  // ─── Desktop: Write to the known source path via DocumentManager ──
  if (!isPlatformWeb() && project.sourcePath) {
    const { saveDocument } = await import('@core/DocumentManager.js');
    const success = await saveDocument(project);
    if (!success) {
      throw new Error('Failed to write project file');
    }
  }

  // ─── Web: the asset bytes go to storage ────────────────────
  if (isPlatformWeb() && !(await saveWebProjectAssets(project)))
    throw new Error('Failed to store the project assets');

  // ─── Web & Desktop: Add to recents (saves in state) ──────────
  const projectId = addRecentProject(project);

  // ─── Persist storage ──────────────────────────────────────────
  await storageManager.saveNow('recentProjects');
  return projectId;
}

/**
 * Renames a project from the recent-projects list (or the open project) and
 * saves it. Only the project name changes, not the file/folder on disk.
 * @param {string} projectId
 * @param {string} newName
 * @returns {Promise<boolean>}
 */
export async function renameRecentProject(projectId, newName) {
  const project = await loadTargetProject(projectId);
  if (!project)
    return false;

  const entry = findRecentProject(projectId);
  if (entry)
    entry.name = newName;

  const ok = await commitTargetProject(project, p => { p.name = newName; }, 'name');

  const recentProjects = state.get('recentProjects');
  state.notify('recentProjects', { value: recentProjects, previousValue: recentProjects });
  return ok;
}

/**
 * Returns every project an element (theme, language, style) can be imported
 * into: the open project first, followed by the recent projects.
 * @returns {{ id: string, name: string, isOpen: boolean }[]}
 */
export function getImportTargetProjects() {
  const openProject = getOpenProject();
  const targets = openProject ? [{ id: openProject.id, name: openProject.name, isOpen: true }] : [];

  (state.get('recentProjects') ?? []).forEach(entry => {
    if (entry.id === openProject?.id || (!entry.project && !entry.sourcePath))
      return;
    targets.push({ id: entry.id, name: entry.name, isOpen: false });
  });

  return targets;
}

/**
 * Loads a project from `getImportTargetProjects()` without opening it in the
 * editor. On desktop a recent project is read from its source path.
 * @param {string} projectId
 * @returns {Promise<Object|null>}
 */
export async function loadTargetProject(projectId) {
  const openProject = getOpenProject();
  if (openProject?.id === projectId)
    return openProject;

  const entry = findRecentProject(projectId);
  if (!entry)
    return null;

  if (entry.project)
    return entry.project;

  const { openDocument } = await import('@core/DocumentManager.js');
  return openDocument(entry.sourceKind || RECENT_PROJECT_SOURCE_TYPE_FILE, entry.sourcePath, {
    openInEditor: false,
    addToRecents: false,
  });
}

/**
 * Applies `mutateFn` to a project loaded via `loadTargetProject()` and
 * persists it. The open project goes through notifyOpenProjectChange().
 * @param {Object} project
 * @param {(project: Object) => void} mutateFn
 * @param {string} extension - change event extension, e.g. 'themes'
 * @returns {Promise<boolean>}
 */
export async function commitTargetProject(project, mutateFn, extension) {
  if (project === getOpenProject()) {
    notifyOpenProjectChange(mutateFn, extension);
    eventBus.emit('save:request');
    return true;
  }

  mutateFn(project);

  if (!isPlatformWeb() && project.sourcePath) {
    const { saveDocument } = await import('@core/DocumentManager.js');
    return saveDocument(project);
  }

  const recentProjects = state.get('recentProjects');
  state.notify('recentProjects', { value: recentProjects, previousValue: recentProjects }, 'project');
  return storageManager.saveNow('recentProjects');
}
