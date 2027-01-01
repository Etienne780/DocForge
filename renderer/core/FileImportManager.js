import {
  FILE_EXTENSION_PROJECT,
  FILE_EXTENSION_DOCTHEME,
  FILE_EXTENSION_SYNTAXDEFINITION,
  FILE_EXTENSION_LANGUAGE_STYLE,
  FILE_EXTENSION_APP_THEME,
  RECENT_PROJECT_SOURCE_TYPE_FILE,
} from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { isPlatformWeb } from '@core/Platform.js';
import { getPendingFiles, readTextFile, readBinaryFile, isMarkdownFile } from '@core/PlatformFiles.js';
import { onModalClose } from '@core/ModalBuilder.js';
import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { getFileExtension, getLastSegment } from '@core/Path.js';
import { closeProject, getOpenProject } from '@data/ProjectManager.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js';
import { t } from '@core/i18n/I18n.js';

// Single entry point for files that come into the app from outside: dropped
// onto the window (FileDrop component) or opened via the OS (double-click /
// "open with", see main/fs/FileOpenManager.js). Files are handled one after
// another; each import modal has to be closed before the next file is shown.
//
// An incoming file: { name, path, read, readBytes, isFolder?, list? } - path is null on web,
// read() resolves with the file content as string, readBytes() as Uint8Array (null on failure).
// Folders (isFolder) have list(), which resolves with their files (SourceFile[]).
//
// Folders and Markdown files open the Markdown import. Other files dropped together with
// Markdown files go along with them (e.g. their images).
//
// Other files (no DocForge file) go to the asset handler (setAssetFileHandler, the doc
// editor while an entry is open): they become assets of the open project.

const _handlers = {
  [FILE_EXTENSION_PROJECT]:          _handleProject,
  [FILE_EXTENSION_DOCTHEME]:         file => _showImportModal('importDocTheme', file),
  [FILE_EXTENSION_SYNTAXDEFINITION]: file => _showImportModal('importLanguage', file),
  [FILE_EXTENSION_LANGUAGE_STYLE]:   file => _showImportModal('importLanguageStyle', file),
  [FILE_EXTENSION_APP_THEME]:        _handleAppTheme,
};

const _queue = [];
let _ready = false;
let _processing = false;

/** @type {((files: Array<{ name: string, blob: Blob }>) => boolean)|null} */
let _assetFileHandler = null;

/**
 * Receiver of files that are no DocForge files. It returns false if it can't
 * take them now (they are reported as unsupported).
 * @param {((files: Array<{ name: string, blob: Blob }>) => boolean)|null} handler - null removes it
 */
export function setAssetFileHandler(handler) {
  _assetFileHandler = handler;
}

/**
 * Marks the app as ready (loader done) and handles everything queued so far,
 * including the files the app was started with (desktop).
 */
export async function startFileImports() {
  if (_ready)
    return;

  _ready = true;
  importFilePaths(await getPendingFiles());
}

/**
 * Queues files by absolute path (desktop).
 * @param {string[]} paths
 */
export function importFilePaths(paths) {
  importFiles((paths ?? []).map(path => ({
    name: getLastSegment(path),
    path,
    read: () => readTextFile(path),
    readBytes: () => readBinaryFile(path),
  })));
}

/**
 * Queues incoming files, see the file shape above.
 * @param {Array<{ name: string, path: string|null, read: Function, readBytes: Function }>} files
 */
export function importFiles(files) {
  const markdownSources = files.filter(file => file.isFolder);
  files = files.filter(file => !file.isFolder);
  if (files.some(file => isMarkdownFile(file.name))) {
    markdownSources.push({ files: files.filter(file => !isImportableFile(file.name)) });
    files = files.filter(file => isImportableFile(file.name));
  }
  _queue.push(...markdownSources.map(source => ({ name: source.name, markdownSource: source })));

  // every other file is an asset, it needs an open entry
  const assetFiles = files.filter(file => !isImportableFile(file.name));
  if (assetFiles.length) {
    if (_assetFileHandler)
      _importAssetFiles(assetFiles);
    else
      _reportNeedEntry(assetFiles.length);
    files = files.filter(file => isImportableFile(file.name));
  }
  _queue.push(...files);
  _processQueue();
}

async function _importAssetFiles(files) {
  const loaded = [];
  for (const file of files) {
    const bytes = await Promise.resolve().then(() => file.readBytes()).catch(() => null);
    if (bytes)
      loaded.push({ name: file.name, blob: new Blob([bytes], { type: getMimeTypeByFileName(file.name) }) });
    else
      eventBus.emit('toast:show', { message: t('data.fileImport.openFailed', { name: file.name, error: '-' }), type: 'error' });
  }
  if (!loaded.length)
    return;
  if (!_assetFileHandler?.(loaded))
    _reportNeedEntry(loaded.length);
}

function _reportNeedEntry(count) {
  eventBus.emit('toast:show', { message: t('data.fileImport.needEntry', { count }), type: 'error' });
}

/**
 * @param {string} fileName
 * @returns {boolean} true if the file type can be imported
 */
export function isImportableFile(fileName) {
  return !!_handlers[_getExtension(fileName)];
}

// ─── Private ──────────────────────────────────────────────────────

async function _processQueue() {
  if (!_ready || _processing)
    return;

  _processing = true;
  try {
    while (_queue.length) {
      await _waitForOpenModal();
      const file = _queue.shift();
      try {
        await _handleFile(file);
      } catch (error) {
        eventBus.emit('toast:show', { message: t('data.fileImport.openFailed', { name: file.name, error: error.message ?? error }), type: 'error' });
      }
    }
  } finally {
    _processing = false;
  }
}

async function _handleFile(file) {
  if (file.markdownSource) {
    const { files, name, path, list } = file.markdownSource;
    eventBus.emit('show:modal:importMarkdown', files
      ? { files: files.map(({ name: fileName, path: absolutePath, read, readBytes }) => ({ name: fileName, path: fileName, absolutePath, read, readBytes })) }
      : { folder: { name, path, list } });
    return;
  }

  const handler = _handlers[_getExtension(file.name)];
  if (!handler) {
    eventBus.emit('toast:show', { message: t('data.fileImport.unsupported', { name: file.name }), type: 'error' });
    return;
  }

  await handler(file);
}

async function _handleProject(file) {
  // web: there is no live file, the project gets imported as a copy
  if (isPlatformWeb()) {
    await _showImportModal('importProject', file, { binary: true });
    return;
  }

  const openProject = getOpenProject();
  if (openProject) {
    if (openProject.sourcePath === file.path) {
      eventBus.emit('toast:show', { message: t('data.fileImport.alreadyOpen', { name: openProject.name }), type: 'info' });
      return;
    }

    if (!(await confirmLeaveOpenProject()))
      return;
    closeProject();
  }

  // adds the path to recents, a known path reopens its recents entry
  const { openDocument } = await import('@core/DocumentManager.js');
  await openDocument(RECENT_PROJECT_SOURCE_TYPE_FILE, file.path, { addToRecents: true });
}

/** App theme: added as a custom theme and selected (no modal). */
async function _handleAppTheme(file) {
  const data = await file.read();
  const { importAppThemeFromText, setActiveAppTheme } = await import('@data/AppThemeManager.js');
  const theme = data == null ? null : importAppThemeFromText(data);
  if (!theme) {
    eventBus.emit('toast:show', { message: t('data.fileImport.invalidAppTheme', { name: file.name }), type: 'error' });
    return;
  }
  setActiveAppTheme(theme.id);
  eventBus.emit('toast:show', { message: t('data.fileImport.appThemeImported', { name: theme.name }), type: 'success' });
}

async function _showImportModal(modalName, file, { binary = false } = {}) {
  const data = await (binary ? file.readBytes() : file.read());
  if (data == null) {
    eventBus.emit('toast:show', { message: t('data.fileImport.readFailed', { name: file.name }), type: 'error' });
    return;
  }

  eventBus.emit(`show:modal:${modalName}`, {
    projectId: getOpenProject()?.id ?? null,
    data,
    filePath: file.path,
  });
}

/** Resolves once no modal is open anymore. */
function _waitForOpenModal() {
  const modal = document.querySelector('.modal-overlay--open');
  if (!modal)
    return Promise.resolve();

  return new Promise(resolve => {
    const stop = onModalClose(modal, () => {
      stop();
      resolve(_waitForOpenModal());
    });
  });
}

/** '.dfproj' etc., the keys of _handlers */
function _getExtension(fileName) {
  const extension = getFileExtension(fileName);
  return extension ? `.${extension}` : '';
}
