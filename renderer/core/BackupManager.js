import { PROJECT_SCHEMA_VERSION } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { state } from '@core/State.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { STORAGE_CLASS } from '@core/storage/StorageAdapter.js';
import { isDevelopment } from '@core/Platform.js';
import { unwrapEntity } from '@core/Envelope.js';
import { generateId } from '@common/Common.js';
import { getOpenProject, hasUnsavedChanges, cleanSaveProject, wrapStoredProject, notifyProjectChange } from '@data/ProjectManager.js';
import { migrateProject } from '@migration/ProjectMigration.js';
import { replaceProjectContent, notifyProjectReplaced } from '@data/ProjectHistory.js';
import { getUnsavedAssets, copyAssetsToStorage, addAssetSource, markAssetsUnsaved, getProjectAssetSources } from '@data/AssetManager.js';
import { t } from '@core/i18n/I18n.js';

export const BACKUP_VERSION = 2;

const _INTERVAL_SEC = 60 * 5;
const _MAX_SLOTS_PER_PROJECT = 10;
const _SECONDS_TO_MILLISECONDS = 1000;
const _PRUNE_AFTER_DAYS = 30; // backups of projects no longer in the recents
const _DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const _INDEX_KEY = 'backups:index';
const _LEGACY_KEY = 'backup'; // version 1: every backup of every project in one slot
// backup files hold whole projects (web: IndexedDB)
const _FILE_OPTIONS = { storageClass: STORAGE_CLASS.large };

/**
 * Crash protection for the open project: while it has unsaved changes, a copy
 * is written every few minutes (only if it changed since the last backup).
 * Each project gets its own storage slot, `backups:index` lists them.
 * If the newest backup of a project was never followed by a save or a
 * "Don't save", the app most likely crashed and the backup can be restored.
 */

/**
 * @typedef {Object} BackupSlot
 * @property {string} id    - `"backup_<generateId()>"`
 * @property {string} date  - ISO 8601 creation timestamp
 * @property {string} label - e.g. `"Auto-Backup"`
 * @property {{ project: object }} data - `wrapEntity('project', …)` of the project (raw project in slots migrated from version 1)
 * @property {{ prefix: string, ids: string[] }} [assets] - assets that were not saved at the project's
 *   own source yet, their bytes are storage blobs `<prefix>:<assetId>` (see _assetPrefix)
 */

/**
 * @typedef {Object} BackupFile
 * @brief Stored under `backups:<fileId>`, one per project.
 * @property {number}       version  - @see BACKUP_VERSION
 * @property {BackupSlot[]} slots    - newest first (max: _MAX_SLOTS_PER_PROJECT)
 * @property {string[]}     assetIds - asset bytes stored for the slots (`<_assetPrefix>:<assetId>`)
 */

/**
 * @typedef {Object} BackupIndexEntry
 * @property {string}      fileId       - storage slot of the project's BackupFile
 * @property {string}      projectKey   - @see getBackupProjectKey
 * @property {string}      projectName  - name at the newest backup
 * @property {string|null} sourcePath
 * @property {string}      lastBackupAt - ISO date of the newest backup
 * @property {string|null} resolvedAt   - ISO date of the last save / discard after a backup
 */

/**
 * @typedef {Object} BackupIndex
 * @brief Stored under `backups:index`.
 * @property {number}             version  - @see BACKUP_VERSION
 * @property {BackupIndexEntry[]} projects
 */

/**
 * Identifies a project across app starts: its file/folder on desktop, its id on web.
 * @param {Object} project
 * @returns {string}
 */
export function getBackupProjectKey(project) {
  return project?.sourcePath
    ? `${project.sourceKind}:${project.sourcePath}`
    : `id:${project?.id}`;
}

/**
 * The project stored in a slot, migrated to the current project schema.
 * @param {BackupSlot} slot
 * @returns {Object|null}
 */
export function getSlotProject(slot) {
  return unwrapEntity(slot?.data?.project, migrateProject, PROJECT_SCHEMA_VERSION);
}

/**
 * Lets a project read the asset bytes a backup slot stored (the assets that were not saved yet).
 * @param {Object} project
 * @param {BackupSlot} slot
 * @param {Object} [options]
 * @param {boolean} [options.asCopy=false] - the project is saved somewhere new: the assets saved at
 *   the backed up project's location are read from there, every asset counts as unsaved
 */
export function addBackupAssetSources(project, slot, { asCopy = false } = {}) {
  if (slot?.assets?.prefix)
    addAssetSource(project, { type: 'storage', prefix: slot.assets.prefix });

  if (!asCopy) {
    markAssetsUnsaved(project, slot?.assets?.ids ?? []);
    return;
  }

  const slotProject = getSlotProject(slot);
  for (const source of slotProject ? getProjectAssetSources(slotProject) : [])
    addAssetSource(project, source);
  markAssetsUnsaved(project);
}

/**
 * Replaces the content of the open project with a backup, in place (id, location
 * and session stay). The result counts as unsaved until the user saves it and is
 * one undo step ("Restore backup").
 * @param {BackupSlot} slot
 * @returns {boolean}
 */
export function restoreBackupIntoOpenProject(slot) {
  const project = getOpenProject();
  const backupProject = getSlotProject(slot);
  if (!project || !backupProject)
    return false;

  addBackupAssetSources(project, slot);
  // the backup can have the same files under other ids
  const current = [...(project.assets ?? [])];
  const currentIds = new Set(current.map(asset => asset.id));
  const otherIds = (backupProject.assets ?? []).map(asset => asset.id).filter(id => !currentIds.has(id));
  if (current.length && otherIds.length) {
    addAssetSource(project, { type: 'assets', assets: current });
    markAssetsUnsaved(project, otherIds);
  }
  notifyProjectChange(project, p => replaceProjectContent(p, cleanSaveProject(backupProject)), null, {
    history: { label: t('data.history.restoreBackup') },
  });
  notifyProjectReplaced(project);
  return true;
}

class BackupManager {
  constructor() {
    this._initCalled = false;
    /** @type {BackupIndex} */
    this._index = { version: BACKUP_VERSION, projects: [] };
    /** @type {Map<string, BackupFile>} fileId -> loaded file */
    this._files = new Map();
    /** project -> version of its newest backup */
    this._backedUpVersions = new WeakMap();
    this._timer = null;
  }

  async init(intervalSec = _INTERVAL_SEC) {
    if (this._initCalled) {
      console.warn('[BackupManager] init() called more than once - ignoring.');
      return;
    }
    this._initCalled = true;

    await this._loadIndex();
    await this._migrateLegacyBackup();
    await this._pruneOrphans();

    this._timer = setInterval(() => this.backupOpenProject(), intervalSec * _SECONDS_TO_MILLISECONDS);

    // saved -> the backups are no longer needed for a recovery
    eventBus.on('project:unsavedChange', ({ project, unsaved }) => {
      if (!unsaved)
        this.markResolved(project);
    });
  }

  /**
   * Backs up the open project if it has unsaved changes that aren't backed up yet.
   * @returns {Promise<boolean>} true if a backup was written
   */
  async backupOpenProject() {
    const project = getOpenProject();
    if (!hasUnsavedChanges(project))
      return false;

    const version = project.session.version;
    if (this._backedUpVersions.get(project) === version)
      return false;

    const ok = await this._createSlot(project);
    if (ok)
      this._backedUpVersions.set(project, version);
    return ok;
  }

  /**
   * Projects that have backups, newest backup first.
   * @returns {BackupIndexEntry[]}
   */
  getProjects() {
    return [...this._index.projects]
      .sort((a, b) => b.lastBackupAt.localeCompare(a.lastBackupAt));
  }

  /**
   * @param {string} fileId
   * @returns {Promise<BackupSlot[]>} newest first
   */
  async loadSlots(fileId) {
    const file = await this._loadFile(fileId);
    return file.slots;
  }

  /**
   * Removes a single backup slot and persists the change. Removes the project
   * from the index once its last slot is gone.
   * @param {string} fileId
   * @param {string} slotId
   * @returns {Promise<boolean>} true if the slot was found and removed
   */
  async removeSlot(fileId, slotId) {
    const file = await this._loadFile(fileId);
    const slots = file.slots.filter(s => s.id !== slotId);
    if (slots.length === file.slots.length)
      return false;

    file.slots = slots;
    if (slots.length === 0)
      return this.removeProject(fileId);

    await this._pruneAssets(fileId, file);
    const ok = await storageManager.saveOnce(this._fileKey(fileId), file, _FILE_OPTIONS);
    eventBus.emit('backupManager:change');
    return ok;
  }

  /**
   * Removes all backups of a project and its index entry.
   * @param {string} fileId
   * @returns {Promise<boolean>}
   */
  async removeProject(fileId) {
    await this._removeFile(fileId);
    const ok = await this._saveIndex();
    eventBus.emit('backupManager:change');
    return ok;
  }

  /**
   * Removes all backups of a project or recents entry (matched by getBackupProjectKey()).
   * @param {Object} project
   * @returns {Promise<boolean>} true if there were none or they were removed
   */
  async removeBackupsOf(project) {
    const entry = this._findEntry(getBackupProjectKey(project));
    return entry ? this.removeProject(entry.fileId) : true;
  }

  /**
   * The newest backup of the project if it was never followed by a save or a
   * discard, i.e. the app was most likely closed by a crash.
   * @param {Object} project
   * @returns {Promise<BackupSlot|null>}
   */
  async findRecoverySlot(project) {
    const entry = this._findEntry(getBackupProjectKey(project));
    if (!entry || (entry.resolvedAt && entry.resolvedAt >= entry.lastBackupAt))
      return null;

    const slots = await this.loadSlots(entry.fileId);
    return slots[0] ?? null;
  }

  /**
   * Marks the project's backups as handled (saved, discarded or recovery declined),
   * so no recovery is offered for them. The backups themselves are kept.
   * @param {Object} project
   */
  async markResolved(project) {
    const entry = this._findEntry(getBackupProjectKey(project));
    if (!entry || (entry.resolvedAt && entry.resolvedAt >= entry.lastBackupAt))
      return;

    entry.resolvedAt = new Date().toISOString();
    await this._saveIndex();
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  _fileKey(fileId) {
    return `backups:${fileId}`;
  }

  /** Storage key segment of the asset bytes of a backup file. */
  _assetPrefix(fileId) {
    return `backupAssets:${fileId}`;
  }

  /**
   * Stores the bytes of the project's unsaved assets that the file doesn't have yet.
   * @returns {Promise<{ prefix: string, ids: string[] }|null>} the slot's `assets`, null without unsaved assets
   */
  async _storeUnsavedAssets(fileId, file, project) {
    const unsaved = getUnsavedAssets(project);
    if (!unsaved.length)
      return null;

    const prefix = this._assetPrefix(fileId);
    const stored = new Set(file.assetIds);
    const { written } = await copyAssetsToStorage(project, prefix, unsaved.filter(asset => !stored.has(asset.id)));
    written.forEach(id => stored.add(id));
    file.assetIds = [...stored];
    return { prefix, ids: unsaved.map(asset => asset.id).filter(id => stored.has(id)) };
  }

  /** Removes the stored asset bytes no slot of the file uses anymore. */
  async _pruneAssets(fileId, file) {
    const used = new Set(file.slots.flatMap(slot => slot.assets?.ids ?? []));
    const prefix = this._assetPrefix(fileId);
    for (const id of file.assetIds.filter(id => !used.has(id)))
      await storageManager.deleteBlob(`${prefix}:${id}`);
    file.assetIds = file.assetIds.filter(id => used.has(id));
  }

  /** Deletes the file and its asset bytes; the index is saved by the caller. */
  async _removeFile(fileId) {
    this._index.projects = this._index.projects.filter(e => e.fileId !== fileId);
    this._files.delete(fileId);
    await storageManager.clearOnce(this._fileKey(fileId), _FILE_OPTIONS);
    await storageManager.deleteBlobs(this._assetPrefix(fileId));
  }

  /**
   * Removes the backups of projects that are no longer in the recents (e.g. their file is gone)
   * once their newest backup is older than _PRUNE_AFTER_DAYS.
   */
  async _pruneOrphans() {
    const recents = state.get('recentProjects');
    const kept = new Set((Array.isArray(recents) ? recents : []).map(getBackupProjectKey));
    const cutoff = new Date(Date.now() - _PRUNE_AFTER_DAYS * _DAY_MILLISECONDS).toISOString();
    const old = this._index.projects.filter(e => !kept.has(e.projectKey) && e.lastBackupAt < cutoff);
    if (!old.length)
      return;

    for (const entry of old)
      await this._removeFile(entry.fileId);
    await this._saveIndex();
  }

  _findEntry(projectKey) {
    return this._index.projects.find(e => e.projectKey === projectKey) ?? null;
  }

  _getOrCreateEntry(project) {
    const projectKey = getBackupProjectKey(project);
    let entry = this._findEntry(projectKey);
    if (!entry) {
      entry = {
        fileId: 'project_' + generateId(),
        projectKey,
        projectName: project.name,
        sourcePath: project.sourcePath ?? null,
        lastBackupAt: '',
        resolvedAt: null,
      };
      this._index.projects.push(entry);
    }
    return entry;
  }

  async _createSlot(project) {
    const entry = this._getOrCreateEntry(project);
    const file = await this._loadFile(entry.fileId);

    /** @type {BackupSlot} */
    const slot = {
      id:    'backup_' + generateId(),
      date:  new Date().toISOString(),
      label: 'Auto-Backup',
      data:  { project: wrapStoredProject(structuredClone(cleanSaveProject(project))) },
    };
    const assets = await this._storeUnsavedAssets(entry.fileId, file, project);
    if (assets)
      slot.assets = assets;

    file.slots = [slot, ...file.slots].slice(0, _MAX_SLOTS_PER_PROJECT);
    await this._pruneAssets(entry.fileId, file);
    entry.projectName = project.name;
    entry.sourcePath = project.sourcePath ?? null;
    entry.lastBackupAt = slot.date;

    const ok = await storageManager.saveOnce(this._fileKey(entry.fileId), file, _FILE_OPTIONS) && await this._saveIndex();

    if (isDevelopment())
      eventBus.emit('toast:show', { message: `(dev): created backup of '${project.name}'`, type: 'info' });

    eventBus.emit('backupManager:change');
    return ok;
  }

  /** @returns {Promise<BackupFile>} */
  async _loadFile(fileId) {
    if (!this._files.has(fileId)) {
      const data = await storageManager.loadOnce(this._fileKey(fileId), _FILE_OPTIONS);
      this._files.set(fileId, {
        version: BACKUP_VERSION,
        slots: Array.isArray(data?.slots) ? data.slots : [],
        assetIds: Array.isArray(data?.assetIds) ? data.assetIds : [],
      });
    }
    return this._files.get(fileId);
  }

  async _loadIndex() {
    const data = await storageManager.loadOnce(_INDEX_KEY);
    if (Array.isArray(data?.projects))
      this._index = { version: BACKUP_VERSION, projects: data.projects };
  }

  _saveIndex() {
    return storageManager.saveOnce(_INDEX_KEY, this._index);
  }

  /**
   * Version 1 kept every backup of every project in the `backup` slot.
   * Moves them into per-project files and removes the old slot. They never
   * trigger a recovery prompt.
   */
  async _migrateLegacyBackup() {
    const legacy = await storageManager.loadOnce(_LEGACY_KEY, _FILE_OPTIONS);
    if (!Array.isArray(legacy?.slots))
      return;

    const touched = new Set();
    // oldest first, so the newest ends up on top
    for (const slot of [...legacy.slots].reverse()) {
      const project = slot?.data?.project;
      if (!project)
        continue;

      const entry = this._getOrCreateEntry(project);
      const file = await this._loadFile(entry.fileId);
      file.slots = [slot, ...file.slots].slice(0, _MAX_SLOTS_PER_PROJECT);

      entry.projectName = project.name ?? entry.projectName;
      if (slot.date > entry.lastBackupAt)
        entry.lastBackupAt = slot.date;
      entry.resolvedAt = entry.lastBackupAt;
      touched.add(entry.fileId);
    }

    let ok = true;
    for (const fileId of touched)
      ok = await storageManager.saveOnce(this._fileKey(fileId), this._files.get(fileId), _FILE_OPTIONS) && ok;
    ok = await this._saveIndex() && ok;

    if (ok)
      await storageManager.clearOnce(_LEGACY_KEY, _FILE_OPTIONS);
    else
      console.warn('[BackupManager] failed to migrate the old backups, keeping them.');
  }
}

export const backupManager = new BackupManager();

export async function initBackup() {
  await backupManager.init();
}
