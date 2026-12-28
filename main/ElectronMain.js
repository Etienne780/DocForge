import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerIpcHandlers } from './ipc/Handlers.js';
import { setupLinkOpen } from './window/SetupLinkOpen.js'
import { setupAppMenu } from './window/SetupAppMenu.js';
import { loadWindowState, setupWindowState } from './window/WindowState.js';
import { getLogoPath } from './Common.js';
import { setupAutoUpdater } from './SetupAutoUpdater.js';
import {
  registerMacOpenFileHandler,
  collectStartupFiles,
  handleSecondInstance,
} from './fs/FileOpenManager.js';
import { tempFileManager } from './fs/TempFileManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;

const getMainWindow = () => mainWindow;

/** macOS: the app keeps running without a window, so this can run several times. */
async function createWindow() {
  const isMac = process.platform === 'darwin';
  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

  const savedState = loadWindowState();

  mainWindow = new BrowserWindow({
    width: savedState.width,
    height: savedState.height,
    x: savedState.x,
    y: savedState.y,
    minWidth: 700,
    minHeight: 400,
    icon: getLogoPath(), // Linux/Windows
    ...(isMac
      ? { titleBarStyle: 'hiddenInset' }
      : { frame: isDev ? false : false /* hides top tool bar, NEEDS to be false in release builds */ }),
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const win = mainWindow;
  win.on('closed', () => {
    if (mainWindow === win)
      mainWindow = null;
  });
  win.on('enter-full-screen', () => win.webContents.send('window:fullscreen-changed', true));
  win.on('leave-full-screen', () => win.webContents.send('window:fullscreen-changed', false));

  tempFileManager.start(); // stopped when the window closes
  setupWindowState(win);
  setupLinkOpen(win);

  if (isDev) {
    await mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const rendererPath = path.resolve(__dirname, '../renderer/dist/index.html');
    await mainWindow.loadFile(rendererPath);
  }
}

// Must be registered before whenReady, otherwise early mac open-file
// events on cold start (double-clicking a file) would be lost.
registerMacOpenFileHandler(getMainWindow, () => {
  if (app.isReady())
    createWindow();
});
collectStartupFiles(); // Windows/Linux: file argument on the very first launch

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (event, argv) => {
    handleSecondInstance(argv, mainWindow);
  });
}

app.whenReady().then(() => {
  setupAppMenu();
  setupAutoUpdater();
  registerIpcHandlers(getMainWindow);
  createWindow();

  // macOS: click on the dock icon
  app.on('activate', () => {
    if (!mainWindow)
      createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});