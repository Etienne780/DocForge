// Files and dialogs of the platform: pick, read, save, folders, trash, file watcher
// (Electron through window.electronAPI / window.watcherAPI, browser fallbacks on web).

import { isPlatformWeb, warnNotSupportedInWeb } from '@core/Platform.js';
import { MARKDOWN_EXTENSIONS } from '@core/AppMeta.js';
import { combinePath, getFileExtension, getLastSegment } from '@core/Path.js';
import { blobManager } from '@core/BlobManager.js';
import { t } from '@core/i18n/I18n.js';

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
  const buildResult = (filePath, fileName, data) => {
    return {
      canceled: false,
      data,
      fileName,
      filePath,
      extension: getFileExtension(fileName)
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
    const fileName = getLastSegment(filePath);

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
 * A file that is read later.
 * @typedef {Object} SourceFile
 * @property {string} path - relative to its folder with `/`, loose files: the name
 * @property {() => Promise<string|null>} read
 * @property {() => Promise<Uint8Array|null>} readBytes
 */

/** More files than this are no documentation folder (e.g. a whole drive). */
const MAX_FOLDER_FILES = 20000;

/** @returns {boolean} by extension */
export function isMarkdownFile(name) {
  return MARKDOWN_EXTENSIONS.includes(getFileExtension(name));
}

/**
 * @param {string} absolutePath
 * @param {string} path - SourceFile.path
 * @returns {SourceFile} (desktop only)
 */
export const sourceFileFromPath = (absolutePath, path) => ({
  path,
  read: () => readTextFile(absolutePath),
  readBytes: () => readBinaryFile(absolutePath),
});

const _sourceFromFile = (file, path) => ({
  path,
  read: () => file.text(),
  readBytes: async () => new Uint8Array(await file.arrayBuffer()),
});

/** Hidden files / folders (.git, .obsidian) and installed packages are left out. */
const _isSkippedName = name => name.startsWith('.') || name === 'node_modules';

function _addFolderFile(files, file) {
  if (files.length >= MAX_FOLDER_FILES)
    throw new Error(t('data.platform.folderTooLarge', { max: MAX_FOLDER_FILES }));
  files.push(file);
}

/** Opens a file input (web). Resolves with an empty list when cancelled. */
function _pickWithInput(attributes) {
  return new Promise(resolve => {
    const input = Object.assign(document.createElement('input'), { type: 'file', ...attributes });
    input.addEventListener('change', () => resolve([...input.files]));
    input.addEventListener('cancel', () => resolve([]));
    input.click();
  });
}

/**
 * Opens a picker for several files, reads nothing yet.
 * @param {string[]} extensions
 * @returns {Promise<(SourceFile & { name: string, absolutePath: string|null })[]>} empty when cancelled
 */
export async function pickSourceFiles(extensions) {
  if (window.electronAPI) {
    const result = await window.electronAPI.openDialog({
      type: 'file',
      multiselect: true,
      filters: [{ name: t('data.platform.allowedFiles'), extensions }],
    });
    return result.canceled ? [] : result.filePaths.map(absolutePath => {
      const name = getLastSegment(absolutePath);
      return { name, absolutePath, ...sourceFileFromPath(absolutePath, name) };
    });
  }

  const files = await _pickWithInput({ multiple: true, accept: extensions.map(ext => `.${ext}`).join(',') });
  return files.map(file => ({ name: file.name, absolutePath: null, ..._sourceFromFile(file, file.name) }));
}

/**
 * Opens a folder picker, also on web. The files are listed when `list` is called.
 * @returns {Promise<{ name: string, path: string|null, list: () => Promise<SourceFile[]> }|null>} null when cancelled
 */
export async function pickSourceFolder() {
  if (window.electronAPI) {
    const path = await pickFolder();
    return path && { name: getLastSegment(path.replace(/[\\/]+$/, '')) || path, path, list: () => listFolderFiles(path) };
  }

  const picked = await _pickWithInput({ webkitdirectory: true });
  if (!picked.length)
    return null;
  return {
    name: picked[0].webkitRelativePath.split('/')[0],
    path: null,
    list: async () => {
      const files = [];
      for (const file of picked) {
        const segments = file.webkitRelativePath.split('/').slice(1);
        if (!segments.some(_isSkippedName))
          _addFolderFile(files, _sourceFromFile(file, segments.join('/')));
      }
      return files;
    },
  };
}

/**
 * All files below a folder (desktop only).
 * @param {string} folderPath
 * @returns {Promise<SourceFile[]>} throws if the folder can't be read or is too large
 */
export async function listFolderFiles(folderPath) {
  const files = [];
  const walk = async (absolutePath, prefix) => {
    const result = await window.electronAPI.readDir(absolutePath);
    if (!result.ok) {
      // a locked subfolder doesn't stop the import
      if (!prefix)
        throw new Error(result.error);
      return;
    }
    for (const { name, isDirectory } of result.entries) {
      if (_isSkippedName(name))
        continue;
      const path = combinePath(absolutePath, name);
      if (isDirectory)
        await walk(path, `${prefix}${name}/`);
      else
        _addFolderFile(files, sourceFileFromPath(path, prefix + name));
    }
  };
  await walk(folderPath, '');
  return files;
}

/**
 * All files below a dropped folder (web, on desktop use listFolderFiles).
 * @param {FileSystemDirectoryEntry} folder - of DataTransferItem.webkitGetAsEntry()
 * @returns {Promise<SourceFile[]>}
 */
export async function listDroppedFolderFiles(folder) {
  const files = [];
  const walk = async (directory, prefix) => {
    const reader = directory.createReader();
    for (;;) {
      // comes in parts, an empty one is the end
      const entries = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      if (!entries.length)
        return;
      for (const entry of entries) {
        if (_isSkippedName(entry.name))
          continue;
        if (entry.isDirectory)
          await walk(entry, `${prefix}${entry.name}/`);
        else
          _addFolderFile(files, _sourceFromFile(await new Promise((resolve, reject) => entry.file(resolve, reject)), prefix + entry.name));
      }
    }
  };
  await walk(folder, '');
  return files;
}

/**
 * Opens a folder picker (desktop only). Reads nothing: the content of a folder project comes from
 * `readFolderProjectData` in @core/DocumentManager.js.
 *
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {string} [options.buttonLabel]
 * @param {string} [options.defaultPath]
 * @param {boolean} [options.promptToCreate] - Windows: a typed folder may not exist yet
 * @returns {Promise<string|null>} path, null when cancelled / web
 */
export async function pickFolder({ title, buttonLabel, defaultPath, promptToCreate } = {}) {
  if (window.electronAPI) {
    const result = await window.electronAPI.openDialog({ type: 'folder', title, buttonLabel, defaultPath, promptToCreate });
    return result.canceled ? null : result.filePaths[0] ?? null;
  }

  warnNotSupportedInWeb('pickFolder');
  return null;
}

/**
 * Asks for the path of a new file without writing it (desktop only). To write the content right
 * away use exportWithSaveDialog / pickSaveTarget.
 *
 * @param {string} fileName - Suggested name without extension.
 * @param {string} extension - File extension including dot (e.g. ".dfproj").
 * @param {string} filterName - Name of the file type in the dialog.
 * @returns {Promise<string|null>} path, null when cancelled / web
 */
export async function pickSavePath(fileName, extension, filterName) {
  if (window.electronAPI) {
    const result = await window.electronAPI.saveDialog({
      defaultPath: fileName + extension,
      filters: [{ name: filterName, extensions: [extension.slice(1)] }],
    });
    return result.canceled ? null : result.filePath;
  }

  warnNotSupportedInWeb('pickSavePath');
  return null;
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

  warnNotSupportedInWeb('openFolder');
}

export async function showInFolder(path) {
  if(window.electronAPI) {
    await window.electronAPI.showInFolder(path);
    return;
  }

  warnNotSupportedInWeb('showInFolder');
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

  warnNotSupportedInWeb('trashPath');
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

  warnNotSupportedInWeb('readTextFile');
  return null;
}

/**
 * Writes a text file to an absolute path (desktop only).
 * @param {string} path
 * @param {string} text
 * @returns {Promise<boolean>} true on success
 */
export async function writeTextFile(path, text) {
  if (window.electronAPI) {
    const result = await window.electronAPI.writeFile(path, text);
    return !!result?.ok;
  }

  warnNotSupportedInWeb('writeTextFile');
  return false;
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

  warnNotSupportedInWeb('readBinaryFile');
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

  warnNotSupportedInWeb('getUserDataPath');
}

/**
 * Changed and new files of a folder in a git repository (saved state on disk, read only).
 * @param {string} folderPath
 * @param {string} subFolder - only files below it
 * @returns {Promise<{ path: string, status: 'new'|'changed' }[]|null>} paths relative to folderPath; null: no repository, no git, web
 */
export async function getGitStatus(folderPath, subFolder) {
  return await window.electronAPI?.gitStatus?.(folderPath, subFolder) ?? null;
}

export const watcherAPI = {
  watchProject(project) {
    if(window.watcherAPI) {
      window.watcherAPI.watchProject(project.id, project.sourcePath);
      return;
    }

    warnNotSupportedInWeb('watchProject');
  },

  unwatchProject(projectId) {
    if (window.watcherAPI) {
      return window.watcherAPI.unwatchProject(projectId);
    }

    warnNotSupportedInWeb('unwatchProject');
  },

  async ignoreNextChange(project) {
    if (window.watcherAPI) {
      await window.watcherAPI.ignoreNextChange(project.id, project.sourcePath);
      return;
    }

    warnNotSupportedInWeb('ignoreNextChange');
  },

  ignorePathTree(project) {
    if (window.watcherAPI) {
      window.watcherAPI.ignorePathTree(project.id, project.sourcePath);
      return;
    }

    warnNotSupportedInWeb('ignorePathTree');
  },

  releasePathTree(project) {
    if (window.watcherAPI) {
      window.watcherAPI.releasePathTree(project.id, project.sourcePath);
      return;
    }

    warnNotSupportedInWeb('releasePathTree');
  },

  isPathIgnored(project) {
    if (window.watcherAPI) {
      return window.watcherAPI.isPathIgnored(project.id, project.sourcePath);
    }

    warnNotSupportedInWeb('isPathIgnored');
  },

  isWatching(projectId) {
    if (window.watcherAPI) {
      return window.watcherAPI.isWatching(projectId);
    }

    warnNotSupportedInWeb('isWatching');
    return false;
  },

  onFileChanged(callback) {
    if (window.watcherAPI) {
      return window.watcherAPI.onFileChanged(callback);
    }

    warnNotSupportedInWeb('onFileChanged');
    return () => {};
  },

  onError(callback) {
    if (window.watcherAPI) {
      return window.watcherAPI.onError(callback);
    }

    warnNotSupportedInWeb('onError');
    return () => {};
  }
};
