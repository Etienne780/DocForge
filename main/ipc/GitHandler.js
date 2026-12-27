import { ipcMain } from 'electron';
import { getGitStatus } from '../fs/GitStatus.js';

export function registerGitHandlers() {
  ipcMain.handle('git:status', (event, folderPath, subFolder) => getGitStatus(folderPath, subFolder));
}
