import { blobManager } from '@core/BlobManager.js';
import { t } from '@core/i18n/I18n.js';

export const PLATFORM_WIN = 'win';
export const PLATFORM_LINUX = 'linux';
export const PLATFORM_MAC_OS = 'macOS';
export const PLATFORM_WEB = 'web';

/**
 * Returns the current platform as a string.
 * @returns {string} 'win', 'linux', 'macOS', 'web', 'unknown'.
 */
export function getPlatform() {
  if (window.electronAPI)
    return window.electronAPI.getPlatform();

  return PLATFORM_WEB;
}

/**
 * Returns the current platform detected from the web browser environment.
 *
 * This function is used when running outside of the Electron desktop app,
 * where the platform information is not available through the Electron API.
 *
 * @returns {string} 'win', 'linux', 'macOS', 'web' or null when no in web.
 */
export function getWebPlatform() {
  if (getPlatform() !== PLATFORM_WEB)
    return null;

  const platform = navigator.platform.toLowerCase();

  if (platform.includes('win'))
    return PLATFORM_WIN;
  
  if (platform.includes('mac'))
    return PLATFORM_MAC_OS;
  
  if (platform.includes('linux'))
    return PLATFORM_LINUX;
  
  return PLATFORM_WEB;
}

/**
 * Checks if a given string is a valid platform. (use the PLATFORM constants for better compatibility)
 * @param {string} platform - The platform string to check.
 * @returns {boolean} True if the platform is one of 'win', 'linux', 'macOS', or 'web'.
 */
export function isPlatform(platform) {
  return platform === PLATFORM_WIN || platform === PLATFORM_LINUX || 
    platform === PLATFORM_MAC_OS || platform === PLATFORM_WEB;
}

/**
 * Checks if the current platform is 'web'/PLATFORM_WEB.
 * @returns {boolean} True if the platform is 'web'/PLATFORM_WEB.
 */
export function isPlatformWeb() {
  return getPlatform() === PLATFORM_WEB;
}

/**
 * Checks if the current platform is 'macOS'.
 * @returns {boolean} True if the platform is 'macOS'.
 */
export function isPlatformMacOS() {
  return getPlatform() === PLATFORM_MAC_OS;
}

/**
 * Determines if the current platform matches a platform specification string.
 * Supports multiple platforms separated by spaces and negation with '!'.
 * Use isPlatform internally to validate the given platform.
 * 
 * Examples:
 *  - "win linux"   -> matches only if platform is 'win' or 'linux'
 *  - "!win linux"  -> matches if platform is not 'win' but is 'linux'
 *  - "!macOS !web" -> matches if platform is neither 'macOS' nor 'web'
 *  - "any" or ""   -> always matches
 *
 * @param {string} itemPlat - Platform specification string.
 * @returns {boolean} True if the current platform matches the specification.
 */
export function isPlatformMatch(itemPlat) {
  if (!itemPlat || itemPlat === 'any')
    return true;

  const plat = getPlatform();
  const items = itemPlat.split(' ');

  return items.some(i => {
    const negation = i.startsWith('!');
    const platform = i.slice(negation ? 1 : 0);

    if (!isPlatform(platform)) {
      console.warn(`Invalid platform '${platform}' skipped in 'isPlatformMatch'`);
      return false;
    }

    return negation ? plat !== platform : plat === platform;
  });
}

/**
 * Toggles the developer tools panel in an Electron environment.
 */
export function toggleDeveloperTools() {
  if (window.electronAPI)
    window.electronAPI.toggleDevTools();
}

/**
 * Zooms the app window one step (Electron only; the web version keeps the browser zoom).
 * @param {-1|0|1} step 1 in, -1 out, 0 reset to 100 %
 * @returns {boolean} false without Electron (the key is left to the browser)
 */
export function zoomWindow(step) {
  if (!window.electronAPI?.zoom)
    return false;
  window.electronAPI.zoom(step);
  return true;
}

/**
 * @brief Determines whether the current runtime is in development mode.
 *
 * This function provides a unified way to detect development mode across
 * different environments:
 *
 * - **Vite (Renderer / Browser)**:
 *   Uses `import.meta.env.DEV`, which is statically replaced at build time
 *   by the Vite bundler.
 *
 * - **Node.js / Electron (Fallback)**:
 *   Falls back to `process.env.NODE_ENV === 'development'` when Vite-specific
 *   environment variables are not available.
 *
 * If neither environment indicator is present, the function safely defaults
 * to `false`.
 *
 * @return {boolean} `true` if running in development mode, otherwise `false`.
 */
export function isDevelopment() {
  // Vite environment (renderer / browser)
  if(typeof import.meta !== 'undefined' && import.meta.env) {
    return !!import.meta.env.DEV;
  }

  // Node / Electron fallback
  if(typeof process !== 'undefined') {
    return process.env.NODE_ENV === 'development';
  }

  return false;
}

export async function onAppClose(callback) {
  if(window.electronAPI) {
    window.electronAPI.onBeforeClose(async () => {
      callback();
    });
    return;
  }

  _displayNotSupportedInWebWarn('onAppClose');
}


export function confirmAppSaveComplete() {
  if(window.electronAPI) {
    window.electronAPI.confirmSaveComplete();
    return;
  }

  _displayNotSupportedInWebWarn('onAppClose');
}

/** Keeps the app open after onAppClose (e.g. the user canceled the unsaved changes dialog). */
export function cancelAppClose() {
  if(window.electronAPI) {
    window.electronAPI.cancelClose();
    return;
  }

  _displayNotSupportedInWebWarn('cancelAppClose');
}

/**
 * Opens a file picker and returns the file content.
 *
 * @param {string[]} extensions Allowed extensions (e.g. ['json']). Use ['*'] for all files.
 * @param {Object} [options]
 * @param {boolean} [options.binary=false] - data as Uint8Array instead of text
 *
 * @returns {Promise<{ canceled: boolean, data: string|Uint8Array|null, fileName?: string, filePath?: string, filePaths?: string[], extension?: string }>}
 */
export async function pickImportFile(extensions = ['*'], { binary = false } = {}) {
  const getExtension = (fileName) => {
    const index = fileName.lastIndexOf('.');
    return index !== -1 ? fileName.substring(index + 1) : '';
  };

  const buildResult = (filePath, fileName, data) => {
    return {
      canceled: false,
      data,
      fileName,
      filePath,
      extension: getExtension(fileName)
    };
  };

  // Electron
  if (!isPlatformWeb() && window.electronAPI?.openDialog) {
    const result = await window.electronAPI.openDialog({
      type: 'file',
      multiselect: false,
      filters: extensions[0] === '*'
        ? undefined
        : [{ name: t('data.platform.allowedFiles'), extensions }]
    });

    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, data: null };
    }

    const filePaths = result.filePaths;
    const filePath = filePaths[0];
    const fileName = filePath.split(/[\\/]/).pop();

    if (binary) {
      const bytes = await readBinaryFile(filePath);
      return bytes
        ? buildResult(filePath, fileName, bytes)
        : { canceled: false, data: null, error: t('data.platform.readFailed') };
    }

    const loadedData = await window.electronAPI.readFile(filePath);
    if (!loadedData.ok) {
      return { canceled: false, data: null, error: t('data.platform.readFailed') };
    }

    const fileContent = loadedData.data;

    let data;
    if (typeof fileContent === 'string') {
      data = fileContent;
    } else if (fileContent instanceof ArrayBuffer) {
      data = new TextDecoder('utf-8').decode(fileContent);
    } else if (typeof fileContent === 'object' && fileContent !== null) {
      data = JSON.stringify(fileContent);
    } else {
      data = null;
    }

    return buildResult(filePath, fileName, data);
  }

  // Web
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';

    if (extensions[0] !== '*') {
      input.accept = extensions.map(ext => `.${ext}`).join(',');
    }

    input.onchange = async () => {
      const file = input.files?.[0];

      if (!file) {
        resolve({ canceled: true, data: null });
        return;
      }

      const arrayBuffer = await file.arrayBuffer();
      const data = binary ? new Uint8Array(arrayBuffer) : new TextDecoder('utf-8').decode(arrayBuffer);

      resolve(buildResult(null, file.name, data));
    };

    input.click();
  });
}

/**
 * Opens a folder picker and returns the selected folder's path.
 *
 * Desktop only - there is no reliable, permission-free directory picker in
 * the web build, so this resolves with `canceled: true` there (same pattern
 * as openFolder/showInFolder below). Unlike pickImportFile this does NOT read
 * any content - a folder project has to be read via the structured
 * documentIO folder reader (see `readFolderProjectData` in
 * @core/DocumentManager.js), not a flat file read.
 *
 * @returns {Promise<{ canceled: boolean, filePath: string|null }>}
 */
export async function pickImportFolder() {
  if (!isPlatformWeb() && window.electronAPI?.openDialog) {
    const result = await window.electronAPI.openDialog({
      type: 'folder',
      multiselect: false,
    });

    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, filePath: null };
    }

    return { canceled: false, filePath: result.filePaths[0] };
  }

  _displayNotSupportedInWebWarn('pickImportFolder');
  return { canceled: true, filePath: null };
}

 /**
  * Opens the native file save dialog (if supported) and writes the provided content
  * to the selected file location. Falls back to Blob-based download if the File System
  * Access API is not available or the user cancels the dialog.
  *
  * @param {BlobPart} content - The data to be written to the file (string, Blob, or ArrayBuffer).
  * @param {string} fileName - Base file name without extension.
  * @param {string} extension - File extension including dot (e.g. ".json").
  * @param {string} mimeType - MIME type of the file content (e.g. "application/json").
  *
  * @returns {Promise<boolean>} written (false when cancelled or failed)
  */
export async function exportWithSaveDialog(content, fileName, extension, mimeType) {
  const target = await pickSaveTarget(fileName, extension, mimeType);
  return target ? target.write(content) : false;
}

/**
 * Asks where to save first, writes later (e.g. after a long export in the background).
 * Without the File System Access API the writer downloads the file instead.
 *
 * @param {string} fileName - Base file name without extension.
 * @param {string} extension - File extension including dot (e.g. ".pdf").
 * @param {string} mimeType
 * @returns {Promise<{ write: (content: BlobPart) => Promise<boolean> }|null>} null: cancelled
 */
export async function pickSaveTarget(fileName, extension, mimeType) {
  const download = async content => {
    try {
      await blobManager.downloadOnce(content, mimeType, fileName, extension);
      return true;
    } catch (fallbackError) {
      console.warn('[ExportHelper] Fallback download failed:', fallbackError);
      return false;
    }
  };

  let handle;
  try {
    handle = await window.showSaveFilePicker({
      suggestedName: fileName + extension,
      types: [{ description: t('data.platform.exportFile'), accept: { [mimeType]: [extension] } }],
    });
  } catch (error) {
    // User cancelled the dialog on purpose - do NOT fall back to a forced download
    if (error.name === 'AbortError')
      return null;
    return { write: download };
  }

  return {
    write: async content => {
      try {
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return true;
      } catch (error) {
        console.warn('[ExportHelper] Writing the file failed:', error);
        return download(content);
      }
    },
  };
}

export async function openFolder(path) {
  if(window.electronAPI) {
    await window.electronAPI.openFolder(path);
    return;
  }

  _displayNotSupportedInWebWarn('openFolder');
}

export async function showInFolder(path) {
  if(window.electronAPI) {
    await window.electronAPI.showInFolder(path);
    return;
  }

  _displayNotSupportedInWebWarn('showInFolder');
}

/**
 * Moves a file or folder to the OS trash / recycle bin (desktop only).
 * @param {string} path
 * @returns {Promise<boolean>} true on success
 */
export async function trashPath(path) {
  if(window.electronAPI) {
    const result = await window.electronAPI.trashPath(path);
    return !!result?.ok;
  }

  _displayNotSupportedInWebWarn('trashPath');
  return false;
}

/**
 * @param {string} path
 * @returns {Promise<boolean>} false on web
 */
export async function pathExists(path) {
  if(window.electronAPI) {
    const result = await window.electronAPI.pathExists(path);
    return !!result?.exists;
  }

  return false;
}

/**
 * Reads a text file from an absolute path (desktop only).
 * @param {string} path
 * @returns {Promise<string|null>} null on failure / web
 */
export async function readTextFile(path) {
  if(window.electronAPI) {
    const result = await window.electronAPI.readFile(path);
    return result?.ok ? result.data : null;
  }

  _displayNotSupportedInWebWarn('readTextFile');
  return null;
}

/**
 * Reads a file as bytes from an absolute path (desktop only).
 * @param {string} path
 * @returns {Promise<Uint8Array|null>} null on failure / web
 */
export async function readBinaryFile(path) {
  if (window.electronAPI) {
    const result = await window.electronAPI.readBinaryFile(path);
    return result?.ok ? result.data : null;
  }

  _displayNotSupportedInWebWarn('readBinaryFile');
  return null;
}

/**
 * Absolute path of a dropped File (desktop only).
 * @param {File} file
 * @returns {string|null} null on web
 */
export function getPathForFile(file) {
  return window.electronAPI?.getPathForFile(file) || null;
}

/**
 * Files the app was started with (double-click / "open with"). Returns and
 * clears the queue in main, so only call it once.
 * @returns {Promise<string[]>} empty on web
 */
export async function getPendingFiles() {
  if(window.electronAPI)
    return await window.electronAPI.getPendingFiles();

  return [];
}

export async function getUserDataPath() {
  if(window.electronAPI) {
    return await window.electronAPI.getUserDataPath();
  }

  _displayNotSupportedInWebWarn('getUserDataPath');
}

export const watcherAPI = {
  watchProject(project) {
    if(window.watcherAPI) {
      window.watcherAPI.watchProject(project.id, project.sourcePath);
      return;
    }

    _displayNotSupportedInWebWarn('watchProject');
  },

  unwatchProject(projectId) {
    if (window.watcherAPI) {
      return window.watcherAPI.unwatchProject(projectId);
    }

    _displayNotSupportedInWebWarn('unwatchProject');
  },

  async ignoreNextChange(project) {
    if (window.watcherAPI) {
      await window.watcherAPI.ignoreNextChange(project.id, project.sourcePath);
      return;
    }

    _displayNotSupportedInWebWarn('ignoreNextChange');
  },

  ignorePathTree(project) {
    if (window.watcherAPI) {
      window.watcherAPI.ignorePathTree(project.id, project.sourcePath);
      return;
    }

    _displayNotSupportedInWebWarn('ignorePathTree');
  },

  releasePathTree(project) {
    if (window.watcherAPI) {
      window.watcherAPI.releasePathTree(project.id, project.sourcePath);
      return;
    }

    _displayNotSupportedInWebWarn('releasePathTree');
  },

  isPathIgnored(project) {
    if (window.watcherAPI) {
      return window.watcherAPI.isPathIgnored(project.id, project.sourcePath);
    }

    _displayNotSupportedInWebWarn('isPathIgnored');
  },

  isWatching(projectId) {
    if (window.watcherAPI) {
      return window.watcherAPI.isWatching(projectId);
    }

    _displayNotSupportedInWebWarn('isWatching');
    return false;
  },

  onFileChanged(callback) {
    if (window.watcherAPI) {
      return window.watcherAPI.onFileChanged(callback);
    }

    _displayNotSupportedInWebWarn('onFileChanged');
    return () => {};
  },

  onError(callback) {
    if (window.watcherAPI) {
      return window.watcherAPI.onError(callback);
    }

    _displayNotSupportedInWebWarn('onError');
    return () => {};
  }
};

function _displayNotSupportedInWebWarn(funcName) {
  console.warn(`${funcName} is not supported in web mode`);
}