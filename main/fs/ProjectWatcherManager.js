import FileWatcher from './FileWatcher.js';
import fs from 'fs';
import path from 'path';

const FORMAT_GUIDE_FILE = 'docforge.README.md';
// PROJECT_ASSETS_DIR in renderer/core/AppMeta.js
const PROJECT_ASSETS_DIR = 'assets';
// system files the app doesn't treat as assets (_isSystemFile in ElectronDocumentIOAdapter.js)
const SYSTEM_FILE_REGEX = /^(\.|thumbs\.db$|desktop\.ini$)/i;

class ProjectWatcherManager {
  constructor() {
    this._watchers = new Map();     // projectId -> FileWatcher
    this._ignoreOnce = new Map();   // "projectId::path" -> timeoutId (fallback)
    this._ignoreTrees = new Map();  // projectId -> Map<normalizedPath, releaseTimeoutId|null>
    this._saveTimes = new Map();    // projectId -> [{ dir, start, end }] of the last saves, end: Infinity while saving
  }

  // Extra buffer on top of the watcher's own awaitWriteFinish delay, to
  // absorb OS/disk scheduling jitter (chokidar's stability polling isn't
  // perfectly precise, especially on Windows).
  static RELEASE_GRACE_BUFFER_MS = 200;
  static MAX_SAVE_TIMES = 20;

  watchProject({ projectId, projectPath, onChangeCallback, onErrorCallback = null }) {
    if (!projectId || !projectPath || !onChangeCallback) {
      console.error(
        '[Electron][ProjectWatcherManager] watchProject: missing params',
        { projectId, projectPath, hasOnChangeCallback: !!onChangeCallback }
      );
      return;
    }

    if (this._watchers.has(projectId))
      return;

    // every file directly in assets/ of a folder project
    const assetsDir = path.resolve(projectPath, PROJECT_ASSETS_DIR).toLowerCase();
    const isAssetFile = (filePath) => {
      const resolved = path.resolve(filePath);
      return path.dirname(resolved).toLowerCase() === assetsDir && !SYSTEM_FILE_REGEX.test(path.basename(resolved));
    };

    const watcher = new FileWatcher(projectPath, {
      extensions: ['.md', '.dfproj', '.dftheme', '.dflang', 'docforge.config.json', 'docforge.exports.json'],
      matchFile: isAssetFile,
    });

    const handleEvent = (eventType) => (filePath) => {
      const normalized = path.resolve(filePath);

      // generated format guide (FORMAT_GUIDE_FILE in renderer/core/AppMeta.js), not part of the project data
      if (path.basename(normalized) === FORMAT_GUIDE_FILE)
        return;

      if (this._consumeIgnoreOnce(projectId, normalized))
        return;

      if (this._isInIgnoredTree(projectId, normalized))
        return;

      // events can come later than the grace period (many files, busy app)
      if (eventType !== 'unlink' && this._isWrittenBySave(projectId, normalized))
        return;

      onChangeCallback({ eventType, filePath, projectId });
    };

    watcher.on('change', handleEvent('change'));
    watcher.on('add', handleEvent('add'));
    watcher.on('unlink', handleEvent('unlink'));
    watcher.on('error', (err) => onErrorCallback?.({ projectId, error: err }));

    try {
      watcher.start();
      this._watchers.set(projectId, watcher);
    } catch (err) {
      if (!onErrorCallback)
        console.error(`[Electron][ProjectWatcherManager] watchProject: failed to watch project '${projectId}':`, err);
      onErrorCallback?.({ projectId, error: err });
    }
  }

  async unwatchProject(projectId) {
    const watcher = this._watchers.get(projectId);
    if (watcher) {
      await watcher.stop();
      this._watchers.delete(projectId);
    }

    for (const [key, timeoutId] of this._ignoreOnce) {
      if (key.startsWith(`${projectId}::`)) {
        clearTimeout(timeoutId);
        this._ignoreOnce.delete(key);
      }
    }

    const trees = this._ignoreTrees.get(projectId);
    if (trees) {
      for (const releaseTimeoutId of trees.values()) {
        if (releaseTimeoutId)
          clearTimeout(releaseTimeoutId);
      }
      this._ignoreTrees.delete(projectId);
    }
    this._saveTimes.delete(projectId);
  }

  async unwatchAll() {
    for (const [projectId] of this._watchers) {
      await this.unwatchProject(projectId);
    }
  }

  isWatching(projectId) {
    return this._watchers.has(projectId);
  }

  getWatchedProjects() {
    return Array.from(this._watchers.keys());
  }

  ignoreNextChange(projectId, filePath, durationMs = 2000) {
    if (!this._watchers.has(projectId))
      return;

    const normalized = path.resolve(filePath);
    const key = this._ignoreKey(projectId, normalized);

    const existing = this._ignoreOnce.get(key);
    if (existing)
      clearTimeout(existing);

    const timeoutId = setTimeout(() => this._ignoreOnce.delete(key), durationMs);
    this._ignoreOnce.set(key, timeoutId);
  }

  _consumeIgnoreOnce(projectId, normalizedPath) {
    const key = this._ignoreKey(projectId, normalizedPath);
    const timeoutId = this._ignoreOnce.get(key);
    if (timeoutId === undefined)
      return false;

    clearTimeout(timeoutId);
    this._ignoreOnce.delete(key);
    return true;
  }

  ignorePathTree(projectId, directoryPath) {
    if (!this._watchers.has(projectId))
      return;

    const normalized = path.resolve(directoryPath);

    if (!this._ignoreTrees.has(projectId))
      this._ignoreTrees.set(projectId, new Map());

    const trees = this._ignoreTrees.get(projectId);

    // If a delayed release is currently pending for this same path, cancel it -
    // we're back in the "actively ignored" state.
    const pendingRelease = trees.get(normalized);
    if (pendingRelease)
      clearTimeout(pendingRelease);

    trees.set(normalized, null); // null = active, no release scheduled

    const saves = this._saveTimes.get(projectId) ?? [];
    saves.push({ dir: normalized, start: Date.now(), end: Infinity });
    this._saveTimes.set(projectId, saves.slice(-ProjectWatcherManager.MAX_SAVE_TIMES));
  }

  /**
   * Doesn't remove the ignore entry immediately, but only after a grace
   * period derived from the watcher's own awaitWriteFinish config. Necessary
   * because chokidar fires the change event well after the actual fs write
   * completes.
   */
  releasePathTree(projectId, directoryPath) {
    const normalized = path.resolve(directoryPath);
    const trees = this._ignoreTrees.get(projectId);
    if (!trees || !trees.has(normalized))
      return;

    const save = this._saveTimes.get(projectId)?.find(entry => entry.dir === normalized && entry.end === Infinity);
    if (save)
      save.end = Date.now();

    const existingTimeout = trees.get(normalized);
    if (existingTimeout)
      clearTimeout(existingTimeout);

    const watcher = this._watchers.get(projectId);
    const graceMs = (watcher?.getAwaitWriteFinishDelay() ?? 0) + ProjectWatcherManager.RELEASE_GRACE_BUFFER_MS;

    const timeoutId = setTimeout(() => {
      trees.delete(normalized);
      if (trees.size === 0)
        this._ignoreTrees.delete(projectId);
    }, graceMs);

    trees.set(normalized, timeoutId);
  }

  isPathIgnored(projectId, directoryPath) {
    return this._isInIgnoredTree(projectId, path.resolve(directoryPath));
  }

  _isInIgnoredTree(projectId, normalizedPath) {
    const trees = this._ignoreTrees.get(projectId);
    if (!trees)
      return false;

    for (const ignoredPath of trees.keys()) {
      if (
        normalizedPath === ignoredPath ||
        normalizedPath.startsWith(`${ignoredPath}${path.sep}`)
      ) {
        return true;
      }
    }
    return false;
  }

  /** The file was last changed while the app saved the project. */
  _isWrittenBySave(projectId, normalizedPath) {
    const saves = this._saveTimes.get(projectId);
    if (!saves?.length)
      return false;

    let changedAt;
    try {
      changedAt = fs.statSync(normalizedPath).mtimeMs;
    } catch {
      return false;
    }
    return saves.some(({ dir, start, end }) => changedAt >= start && changedAt <= end
      && (normalizedPath === dir || normalizedPath.startsWith(`${dir}${path.sep}`)));
  }

  _ignoreKey(projectId, normalizedPath) {
    return `${projectId}::${normalizedPath}`;
  }
}

export default new ProjectWatcherManager();