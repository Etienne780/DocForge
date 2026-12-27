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
import {
  addAssetSource, generateAssetId, getAssetBlob, getProjectAssetSources, loadAssetBlobs,
  markAssetsRemoved, markAssetsUnsaved, setAssetBlob,
} from '@data/AssetManager.js';
import { keepAssetBytes } from '@data/AssetEdit.js';
import { hashBlob } from '@data/AssetImport.js';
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
 * @property {{ prefix: string, files: Object<string, string> }} [assets] - assetId -> key of its bytes,
 *   storage blobs `<prefix>:<key>` (see _assetPrefix)
 */

/**
 * @typedef {Object} BackupFile
 * @brief Stored under `backups:<fileId>`, one per project.
 * @property {number}       version  - @see BACKUP_VERSION
 * @property {BackupSlot[]} slots    - newest first (max: _MAX_SLOTS_PER_PROJECT)
 * @property {string[]}     assetKeys - asset bytes stored for the slots (`<_assetPrefix>:<key>`), each
 *   file once: the key is the hash of its bytes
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
 * For a backup restored as a new project: its asset bytes are read from the backup, else from where
 * the backed up project is saved. Every asset counts as unsaved.
 * @param {Object} project
 * @param {BackupSlot} slot
 */
export function addBackupAssetSources(project, slot) {
  if (slot?.assets)
    addAssetSource(project, { type: 'storage', prefix: slot.assets.prefix, keys: slot.assets.files });

  const slotProject = getSlotProject(slot);
  for (const source of slotProject ? getProjectAssetSources(slotProject) : [])
    addAssetSource(project, source);
  markAssetsUnsaved(project);
}

/** blob -> hash, blobs never change */
const _blobHashes = new WeakMap();

async function _getBlobKey(asset, blob) {
  if (!_blobHashes.has(blob))
    _blobHashes.set(blob, await hashBlob(blob));
  return _blobHashes.get(blob) ?? asset.id;
}

/** Equal bytes: by hash, without one by name and size. */
function _isSameFile(a, b) {
  return a.hash && b.hash
    ? a.hash === b.hash
    : a.size === b.size && a.name.toLowerCase() === b.name.toLowerCase();
}

/**
 * Loads the bytes of the backup's assets into the open project. An asset whose bytes changed since
 * the backup gets a new id, so undo still finds the current ones.
 * @returns {Promise<Object[]>} the assets to restore
 */
async function _loadBackupAssets(project, slot, assets) {
  const current = [...(project.assets ?? [])];
  const restored = [];
  for (const asset of assets) {
    const key = slot.assets?.files?.[asset.id];
    const own = current.find(item => item.id === asset.id);
    const ownBlob = own ? await getAssetBlob(project, own) : null;
    if (ownBlob && (!key || key === await _getBlobKey(own, ownBlob))) {
      // folder: the file has the other name
      if (own.name !== asset.name)
        markAssetsUnsaved(project, [asset.id]);
      restored.push(asset);
      continue;
    }

    let blob = key ? await storageManager.loadBlob(`${slot.assets.prefix}:${key}`) : null;
    if (!blob) {
      const same = current.find(item => _isSameFile(item, asset));
      blob = same ? await getAssetBlob(project, same) : null;
    }
    const id = blob && ownBlob ? generateAssetId() : asset.id;
    if (blob)
      setAssetBlob(project, id, new Blob([blob], { type: asset.mime }));
    restored.push({ ...asset, id });
  }

  // undo after a save writes them again
  const restoredIds = new Set(restored.map(asset => asset.id));
  const dropped = current.filter(asset => !restoredIds.has(asset.id));
  await keepAssetBytes(project, dropped);
  markAssetsRemoved(project, dropped.map(asset => asset.id));
  return restored;
}

/**
 * Replaces the content of the open project with a backup, in place (id, location
 * and session stay). The result counts as unsaved until the user saves it and is
 * one undo step ("Restore backup").
 * @param {BackupSlot} slot
 * @returns {Promise<boolean>}
 */
export async function restoreBackupIntoOpenProject(slot) {
  const project = getOpenProject();
  const backupProject = getSlotProject(slot);
  if (!project || !backupProject)
    return false;

  const assets = await _loadBackupAssets(project, slot, backupProject.assets ?? []);
  if (getOpenProject() !== project)
    return false;

  notifyProjectChange(project, p => replaceProjectContent(p, cleanSaveProject({ ...backupProject, assets })), null, {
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
   * Stores the bytes of the assets that the file doesn't have yet.
   * @returns {Promise<{ prefix: string, files: Object<string, string> }|null>} the slot's `assets`, null without assets
   */
  async _storeAssets(fileId, file, project, assets) {
    if (!assets.length)
      return null;

    const prefix = this._assetPrefix(fileId);
    const stored = new Set(file.assetKeys);
    const files = {};
    for (const { asset, blob } of await loadAssetBlobs(project, assets)) {
      const key = await _getBlobKey(asset, blob);
      if (!stored.has(key) && !(await storageManager.saveBlob(`${prefix}:${key}`, blob)))
        continue;
      stored.add(key);
      files[asset.id] = key;
    }
    file.assetKeys = [...stored];
    return { prefix, files };
  }

  /** Removes the stored asset bytes no slot of the file uses anymore. */
  async _pruneAssets(fileId, file) {
    const used = new Set(file.slots.flatMap(slot => Object.values(slot.assets?.files ?? {})));
    const prefix = this._assetPrefix(fileId);
    for (const key of file.assetKeys.filter(key => !used.has(key)))
      await storageManager.deleteBlob(`${prefix}:${key}`);
    file.assetKeys = file.assetKeys.filter(key => used.has(key));
  }

  /** Deletes the file and its asset bytes; the index is saved by the caller. */
  async _removeFile(fileId) {
    this._index.projects = this._index.projects.filter(e => e.fileId !== fileId);
    this._files.delete(fileId);
    await storageManager.clearOnce(this._fileKey(fileId), _FILE_OPTIONS);
    await storageManager.deleteBlobs(this._assetPrefix(fileId));
  }

  /**
   * Removes the backups of projects that are no longer in the recents (dropped because of the limit)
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

    const content = structuredClone(cleanSaveProject(project));
    /** @type {BackupSlot} */
    const slot = {
      id:    'backup_' + generateId(),
      date:  new Date().toISOString(),
      label: 'Auto-Backup',
      data:  { project: wrapStoredProject(content) },
    };
    const assets = await this._storeAssets(entry.fileId, file, project, content.assets ?? []);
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
        assetKeys: Array.isArray(data?.assetKeys) ? data.assetKeys : [],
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
