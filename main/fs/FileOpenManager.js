import { app, ipcMain } from 'electron';
import { getFilesFromArgv, isOpenableFile } from './ProgrammArgs.js';

// Files collected on cold start (argv or early mac 'open-file' events),
// picked up by the renderer via a pull-based IPC call instead of relying
// on event ordering between main and renderer.
let pendingFiles = [];

// Windows whose renderer has fetched the pending files, so it listens to 'file:open' now
const listeningContents = new WeakSet();

/** Pushes the files to the window, or queues them until its renderer fetches them. */
function deliverFiles(win, files) {
  if (win && listeningContents.has(win.webContents))
    win.webContents.send('file:open', files);
  else
    pendingFiles.push(...files);
}

/**
 * Must be called BEFORE app.whenReady() so that early mac 'open-file' events
 * (cold start) are not missed.
 * @param {() => BrowserWindow|null} getMainWindow
 * @param {() => void} openWindow - called if there is no window (the app runs on without one)
 */
export function registerMacOpenFileHandler(getMainWindow, openWindow) {
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (!isOpenableFile(filePath))
      return;

    deliverFiles(getMainWindow(), [filePath]);
    if (!getMainWindow())
      openWindow();
  });
}

/**
 * For Windows/Linux: collect files from argv on the very first launch.
 */
export function collectStartupFiles() {
  pendingFiles.push(...getFilesFromArgv(process.argv));
}

/**
 * For an already running instance: evaluate the argv of the newly started
 * (second) instance and push the files straight to the existing window.
 */
export function handleSecondInstance(argv, mainWindow) {
  const files = getFilesFromArgv(argv);
  if (files.length === 0 || !mainWindow)
    return;

  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  deliverFiles(mainWindow, files);
}

/**
 * Registers the pull-based IPC handler. The renderer calls this once during
 * its own startup to fetch any files collected before it was ready to listen.
 * Returns and clears the queue.
 */
export function registerFileOpenIpcHandlers() {
  ipcMain.handle('file:getPendingFiles', (event) => {
    listeningContents.add(event.sender);
    const files = pendingFiles;
    pendingFiles = [];
    return files;
  });
}