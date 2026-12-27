import { state } from '@core/State.js'
import { settings } from '@core/Settings.js'
import { storageManager } from '@core/storage/StorageManager.js'
import { isPlatformWeb } from '@core/Platform.js'
import { STORAGE_CLASS } from '@core/storage/StorageAdapter.js'
import { eventBus } from '@core/EventBus.js'
import { saveOpenProject } from '@common/ProjectPersistence.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js'

/**
 * Inits the storage manager with the base sub events
 */
export async function registerStorageKeys() {
  storageManager.init();

  storageManager.subscribe('state', {
    save: () => state.uiStateSnapshot(),
    load: (data) => state.load(data),
    reset: () => state.uiStateReset(),
    merge: null,
  });

  // own file: <userData>/data/settings.json (web: docforge:settings)
  storageManager.subscribe('settings', {
    save: () => settings.snapshot(),
    load: (data) => settings.load(data),
    reset: () => settings.reset(),
    merge: null,
  });

  storageManager.subscribe('recentProjects', {
    save: () => state.recentProjectsSnapshot(),
    load: (data) => state.loadRecentProjects(data),
    reset: () => state.resetRecentProjects(),
    merge: null,
  }, { storageClass: STORAGE_CLASS.large }); // web: holds whole projects

  storageManager.subscribe('projectPresets', {
    save: () => state.projectPresetsSnapshot(),
    load: (data) => state.loadProjectPresets(data),
    reset: () => state.resetProjectPresets(),
    merge: null,
  }, { storageClass: STORAGE_CLASS.large }); // whole projects

  storageManager.subscribe('themePresets', {
    save: () => state.themePresetsSnapshot(),
    load: (data) => state.loadThemePresets(data),
    reset: () => state.resetThemePresets(),
    merge: null,
  });

  // The open project is not a storage key: it is only written on an explicit
  // save (Ctrl+S / Save All), never by the auto-save.
  eventBus.on('save:request:openProject', () => saveOpenProject());

  window.addEventListener('keydown', async (e) => {
    // Ctrl+Shift+R too, on web it stays the hard reload of the browser (asks via beforeunload)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'r' && !(e.shiftKey && isPlatformWeb())) {
      e.preventDefault();
      if (!(await confirmLeaveOpenProject()))
        return;

      await storageManager.saveNow();
      window.location.reload();
    }
  });

  await storageManager.loadNow();
  // settings of the app state before 3.0.0, if there was no settings slot
  settings.finishLoad();
}