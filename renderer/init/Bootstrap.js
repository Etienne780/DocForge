import { settings } from '@core/Settings.js';
import { session } from '@core/SessionState.js';
import { isDevelopment } from '@core/Platform.js';
import { domObserver } from '@core/DOMObserver.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { initBackup } from '@core/BackupManager.js';
import { onAppClose, confirmAppSaveComplete, cancelAppClose, isPlatformWeb } from '@core/Platform.js';
import { viewManager } from '@core/ViewManager.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { blobManager } from '@core/BlobManager.js';
import { initSharedModals } from '@core/SharedModal.js';
import { updateManager } from '@core/UpdateManager.js';
import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';
import { setCodeHighlighter, setHtmlCodeLineSplitter } from '@core/markdownParser/MarkdownParser.js';
import { confirmLeaveOpenProject, initUnsavedChangesGuard } from '@common/UnsavedChangesGuard.js';
import { initAppThemes, initColorMode } from '@data/AppThemeManager.js';
import { initAssetCache } from '@data/AssetCache.js';
import { initAssetInfoSync } from '@data/AssetEdit.js';
import { initGitStatus } from '@data/GitStatus.js';
import { initConsole } from '@data/ConsoleManager.js';
import { initI18n } from '@core/i18n/I18n.js';
import { initTutorials } from '@common/tutorial/TutorialManager.js';

import { registerGlobalEvents } from './InitEvents.js';
import { registerPresets } from './InitPresets.js';
import { registerKeyboardShortcuts } from './InitHotkeys.js';
import { initCommands } from './InitCommands.js';
import { registerStorageKeys } from './InitStorage.js';

export async function bootstrap() {
  const isDev = Boolean(isDevelopment());
  session.set('isDev', isDev);

  await registerStorageKeys();
  initI18n(settings);
  await initBackup();

  if (!isPlatformWeb()) {
    onAppClose(async () => {
      // the window waits until the close is confirmed or canceled
      let canClose = true;
      try {
        canClose = await confirmLeaveOpenProject();
        if (canClose)
          await storageManager.saveNow();
      } catch (error) {
        console.error('[Bootstrap] failed to prepare app close:', error);
      }

      if (canClose)
        confirmAppSaveComplete();
      else
        cancelAppClose();
    });
  }

  domObserver.init();
  
  blobManager.init();
  shortcutManager.init();

  syntaxHighlighter.warmpUp();
  // the project: its own languages and styles are only found in it
  setCodeHighlighter(({ project, langId, styleId, text }) =>
    syntaxHighlighter.highlightTextAsHTML({ project, langId, styleId, text })
  );
  setHtmlCodeLineSplitter((htmlCodeStr) => 
    syntaxHighlighter.splitHighlightedHtmlIntoLines(htmlCodeStr)
  );

  viewManager.init(document.getElementById('app'));
  initUnsavedChangesGuard();
  initAssetCache();
  initAssetInfoSync();
  initConsole();
  initGitStatus();
  updateManager.init();
  
  initColorMode();
  await initAppThemes();
  
  registerGlobalEvents();
  registerKeyboardShortcuts();
  initCommands();
  await registerPresets();
  
  initSharedModals();
  initTutorials();
  
  if(isDev) {
    console.info(
      '%c[DocForge] Running in development environment',
      'color: #70e85b; font-weight: bold;'
    );
  }
}