import { shortcutManager } from '@core/ShortcutManager.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { requestCloseModals, runModalSaveHandler } from '@core/ModalBuilder.js';
import { toggleDeveloperTools, zoomWindow, isPlatformWeb, isPlatformMacOS } from '@core/Platform.js';
import { storageManager } from '@core/storage/StorageManager.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { undoProjectChange, redoProjectChange } from '@data/ProjectHistory.js';
import { settings } from '@core/Settings.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js';
import { openPreferences } from '@common/PreferencesNav.js';
import { openAppearanceManager } from '@common/AppearanceNav.js';
import { PROJECT_VIEWS } from '@core/CommandRegistry.js';
import { viewManager } from '@core/ViewManager.js';
import { t } from '@core/i18n/I18n.js';

/** Description of a shortcut, read when shown (current UI language): hotkeys.shortcuts.<name> */
const desc = name => () => t(`hotkeys.shortcuts.${name}`);

const TEXT_INPUT_TYPES = ['text', 'search', 'email', 'url', 'number', 'password', 'tel'];

/** A focused field with its own (browser) undo. */
function _isTextFieldFocused() {
  const element = document.activeElement;
  if (!element)
    return false;
  if (element.isContentEditable || element.tagName === 'TEXTAREA')
    return true;
  return element.tagName === 'INPUT' && TEXT_INPUT_TYPES.includes((element.type || 'text').toLowerCase());
}

async function _reloadApp() {
  if (!(await confirmLeaveOpenProject()))
    return;
  await storageManager.saveNow();
  window.location.reload();
}

/** shortcuts of the entry / tab search: one global key, only active in the views with a project */
const QUICK_OPEN_SEARCH = ['Navigate:quickOpen', 'Navigate:quickOpenTabs', 'Navigate:quickOpenEntries'];

export function registerKeyboardShortcuts() {
  // user keys from the settings (migrated when loaded), applied by register(); changes are saved right away
  shortcutManager.setOverrides(settings.get('shortcutOverrides'));
  shortcutManager.onChange(overrides => settings.set('shortcutOverrides', overrides));

    // ─── global ──────────────────────────────────────────────────────────────
  // Ctrl+shift+S - Save everything (app state and the open project)
  shortcutManager.register('ctrl+shift+s', () => {
    eventBus.emit('save:request');
    eventBus.emit('save:request:openProject');
  }, {
    context: 'global',
    name: 'Save',
    description: desc('Save'),
  });

  // Escape - Close modal. An open select picker closes first (on its own)
  shortcutManager.register('escape', () => {
    if (document.querySelector('select:open'))
      return false;
    requestCloseModals();
  }, {
    context: 'global',
    name: 'closemodal',
    description: desc('closemodal'),
  });

  // Toggle Dev tools
  shortcutManager.register('ctrl+shift+i', () => toggleDeveloperTools(), {
    context: 'global',
    name: 'toggleDeveloperTools',
    description: desc('toggleDeveloperTools'),
  });

  // Ctrl+R / Ctrl+Shift+R - Reload the app, asks about unsaved changes. On web Ctrl+Shift+R stays
  // the hard reload of the browser (asks via beforeunload).
  const reloadShortcuts = [['ctrl+r', 'Reload']];
  if (!isPlatformWeb())
    reloadShortcuts.push(['ctrl+shift+r', 'ReloadAlt']);
  for (const [combo, name] of reloadShortcuts) {
    shortcutManager.register(combo, () => { _reloadApp(); }, {
      context: 'global',
      name,
      description: desc(name),
    });
  }

  // Zoom of the app window (Electron, main process: window:zoom). Ctrl+= for US keyboards,
  // where + needs Shift. In the web version they return false, the browser zooms.
  const zoomShortcuts = [
    ['ctrl+plus', 'zoomIn',     1],
    ['ctrl+=',    'zoomInAlt',  1],
    ['ctrl+-',    'zoomOut',   -1],
    ['',          'zoomReset',  0],
  ];
  for (const [combo, name, step] of zoomShortcuts) {
    shortcutManager.register(combo, () => zoomWindow(step), {
      context: 'global',
      name,
      description: desc(name),
    });
  }

  // Ctrl+, - Preferences
  shortcutManager.register('ctrl+,', () => {
    if (document.querySelector('.modal-overlay--open'))
      return false;
    openPreferences();
  }, {
    context: 'global',
    name: 'OpenPreferences',
    description: desc('OpenPreferences'),
  });

  // Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z - Undo / redo project changes (@data/ProjectHistory.js).
  // Text fields keep their own undo (the doc editor input has a text history per entry and
  // stops these keys itself), and nothing happens behind an open modal.
  const projectHistoryShortcuts = [
    ['ctrl+z',       'Edit:undo',    undoProjectChange],
    ['ctrl+y',       'Edit:redo',    redoProjectChange],
    ['ctrl+shift+z', 'Edit:redoAlt', redoProjectChange],
  ];
  for (const [combo, name, run] of projectHistoryShortcuts) {
    shortcutManager.register(combo, event => {
      // only modals that update themselves on project changes allow it (data-history-aware)
      if (event && (_isTextFieldFocused() || document.querySelector('.modal-overlay--open:not([data-history-aware])')))
        return false;
      run();
    }, { context: 'global', name, description: desc(name) });
  }

  // F2 - Rename what is selected in the current view (rename:request with the shortcut context):
  // the open entry in the doc editor, the open tab in the tab manager, the selected state / rule
  // in the language editor. Not while a text field has the focus (the editor input is fine) or a
  // modal is open (the tab manager itself excepted).
  shortcutManager.register('f2', () => {
    const element = document.activeElement;
    if (element?.tagName === 'INPUT' && TEXT_INPUT_TYPES.includes((element.type || 'text').toLowerCase()))
      return false;
    const context = shortcutManager.getContext();
    const openModals = document.querySelectorAll('.modal-overlay--open').length;
    if (openModals > (context === 'tabManager' ? 1 : 0))
      return false;
    eventBus.emit('rename:request', { context });
  }, { context: 'global', name: 'Edit:rename', description: desc('Edit:rename') });

  // Ctrl+C / Ctrl+X / Ctrl+V - Copy, cut, paste what is selected in the current view
  // (clipboard:request with the shortcut context): the open entry in the doc editor, the
  // selected state / rule in the language editor, the focused field in the theme editor.
  // Text fields, selected text and open modals keep the normal clipboard keys.
  const clipboardShortcuts = [
    ['ctrl+c', 'Edit:copy',  'copy'],
    ['ctrl+x', 'Edit:cut',   'cut'],
    ['ctrl+v', 'Edit:paste', 'paste'],
  ];
  for (const [combo, name, action] of clipboardShortcuts) {
    shortcutManager.register(combo, event => {
      if (event && (_isTextFieldFocused() || !document.getSelection()?.isCollapsed
        || document.querySelector('.modal-overlay--open')))
        return false;
      eventBus.emit('clipboard:request', { action, context: shortcutManager.getContext() });
    }, { context: 'global', name, description: desc(name) });
  }

  // ─── projectHub ──────────────────────────────────────────────────────────────
  // Ctrl+S - Save projects
  shortcutManager.register('ctrl+s', () => eventBus.emit('save:request:recentProjects'), {
  context: 'projectHub',
    name: 'SaveRecentProjects',
    description: desc('SaveRecentProjects'),
  });

  // Shift+alt+n - Create project
  shortcutManager.register('shift+alt+n', () => eventBus.emit('show:modal:createProject'), {
    context: 'projectHub',
    name: 'CreateNewProject',
    description: desc('CreateNewProject'),
  });

  // ─── docEditor ──────────────────────────────────────────────────────────────
  // Ctrl+S - Save projects
  // a modal with its own save (export dialog: its profile) handles it instead
  shortcutManager.register('ctrl+s', () => {
    if (!runModalSaveHandler())
      eventBus.emit('save:request:openProject');
  }, {
    context: ['docEditor', 'appearanceManager', 'themeEditor', 'languageEditor', 'languageStyleEditor'],
    name: 'SaveOpenProject',
    description: desc('SaveOpenProject'),
  });

  // Shift+alt+n - Create project
  shortcutManager.register('shift+alt+n', () => eventBus.emit('show:modal:createProject'), {
    context: 'docEditor',
    name: 'CreateNewProject',
    description: desc('CreateNewProject'),
  });

  // Ctrl+shift+alt+s - Export project
  shortcutManager.register('ctrl+shift+alt+s', () => eventBus.emit('show:modal:exportProject', { project: getOpenProject() }), {
    context: 'docEditor',
    name: 'ExportProject',
    description: desc('ExportProject'),
  });

  // Markdown formatting in the editor input. Names are 'Format:<toolbar action>'
  const formatShortcuts = [
    ['ctrl+b', 'bold'],
    ['ctrl+i', 'italic'],
    ['ctrl+d', 'strikethrough'],
    ['ctrl+shift+k', 'mark'],
    ['ctrl+e', 'inline-code'],
    ['ctrl+shift+e', 'code-block'],
    ['ctrl+k', 'link'],
    ['ctrl+1', 'h1'],
    ['ctrl+2', 'h2'],
    ['ctrl+3', 'h3'],
    ['ctrl+shift+u', 'unordered-list'],
    ['ctrl+shift+o', 'ordered-list'],
    ['ctrl+shift+x', 'check-mark'],
    ['ctrl+shift+q', 'blockquote'],
    ['ctrl+#', 'comment'],
    ['ctrl+shift+a', 'ref-anchor'],
    ['ctrl+shift+l', 'hr'],
    ['ctrl+shift+t', 'table'],
    ['ctrl+shift+g', 'tree'],
    ['ctrl+shift+m', 'diagram'],
    ['ctrl+shift+d', 'section'],
    ['ctrl+alt+n', 'footnote'],
  ];

  for (const [combo, action] of formatShortcuts) {
    shortcutManager.register(combo, () => eventBus.emit('editor:format', { action }), {
      context: 'docEditor',
      name: `Format:${action}`,
      description: desc(`Format:${action}`),
    });
  }

  // Shift+Alt+Up / Down - Move the line (or the selected lines) up / down. Only in the editor input.
  const moveLineShortcuts = [
    ['shift+alt+arrowup',   'Editor:moveLineUp',   'move-line-up'],
    ['shift+alt+arrowdown', 'Editor:moveLineDown', 'move-line-down'],
  ];
  for (const [combo, name, action] of moveLineShortcuts) {
    shortcutManager.register(combo, () => {
      if (!document.activeElement?.classList.contains('editor-input'))
        return false;
      eventBus.emit('editor:format', { action });
    }, { context: 'docEditor', name, description: desc(name) });
  }

  // Word wrap and view mode of the doc editor. No key by default (''): they do nothing until
  // a key is set in the preferences (Hotkeys), the toolbar tooltips show it then.
  const VIEW_MODES = ['split', 'editor', 'preview'];
  const editorViewShortcuts = [
    ['Editor:wordWrapOn',     () => settings.set('docEditorWordWrapEnabled', true)],
    ['Editor:wordWrapOff',    () => settings.set('docEditorWordWrapEnabled', false)],
    ['Editor:wordWrapToggle', () => settings.set('docEditorWordWrapEnabled', !settings.get('docEditorWordWrapEnabled'))],
    ['Editor:lineNumbersOn',     () => settings.set('docEditorLineNumbersEnabled', true)],
    ['Editor:lineNumbersOff',    () => settings.set('docEditorLineNumbersEnabled', false)],
    ['Editor:lineNumbersToggle', () => settings.set('docEditorLineNumbersEnabled', !settings.get('docEditorLineNumbersEnabled'))],
    ['Editor:tagOverlayToggle', () => settings.set('docEditorTagOverlayEnabled', !settings.get('docEditorTagOverlayEnabled'))],
    // split -> editor only -> preview only -> split ...
    ['View:cycle', () => {
      const index = VIEW_MODES.indexOf(settings.get('projectEditorMode'));
      settings.set('projectEditorMode', VIEW_MODES[(index + 1) % VIEW_MODES.length]);
    }],
    ['View:split',   () => settings.set('projectEditorMode', 'split')],
    ['View:editor',  () => settings.set('projectEditorMode', 'editor')],
    ['View:preview', () => settings.set('projectEditorMode', 'preview')],
  ];
  for (const [name, run] of editorViewShortcuts) {
    shortcutManager.register('', () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      run();
    }, { context: 'docEditor', name, description: desc(name) });
  }

  // View menu of the doc and the language editor. The reset needs four keys, so it isn't pressed by accident.
  const toggleState = key => state.set(key, !state.get(key));
  const layoutShortcuts = [
    ['docEditor', 'ctrl+alt+arrowleft',  'View:sidebarLeft',  () => toggleState('docSidebarLeftOpen')],
    ['docEditor', 'ctrl+alt+arrowright', 'View:sidebarRight', () => toggleState('docSidebarRightOpen')],
    ['docEditor', 'ctrl+j',              'View:console',      () => toggleState('docConsoleOpen')],
    ['docEditor', 'ctrl+shift+alt+l',    'View:resetLayout',  () => eventBus.emit('layout:reset')],
    ['languageEditor', 'ctrl+alt+arrowleft',  'View:sidebarLeft',  () => toggleState('langSidebarLeftOpen')],
    ['languageEditor', 'ctrl+alt+arrowright', 'View:sidebarRight', () => toggleState('langSidebarRightOpen')],
    ['languageEditor', 'ctrl+shift+alt+l',    'View:resetLayout',  () => eventBus.emit('layout:reset')],
    ['languageEditor', '', 'View:previewWrap',       () => toggleState('languageEditorPreviewWrap')],
    ['languageEditor', '', 'View:previewWhitespace', () => toggleState('languageEditorPreviewWhitespace')],
  ];
  for (const [context, combo, name, run] of layoutShortcuts) {
    shortcutManager.register(combo, event => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      // held down: only once
      if (!event?.repeat)
        run();
    }, { context, name, description: desc(name) });
  }

  // Ctrl+0 - Focus the editor input to write (cursor where it was), in preview only mode
  // the view switches to split first. Not while a modal is open.
  shortcutManager.register('ctrl+0', () => {
    if (document.querySelector('.modal-overlay--open'))
      return false;
    eventBus.emit('editor:focus');
  }, { context: 'docEditor', name: 'Navigate:focusEditor', description: desc('Navigate:focusEditor') });

  // Ctrl+Up / Ctrl+Down - Scroll the editor input by one line, the cursor stays (like VS Code).
  // Only while the input has the focus; in preview only mode they scroll the preview by one text line
  // (not while another text field or a modal has the focus). Otherwise the key stays free.
  const scrollLineShortcuts = [
    ['ctrl+arrowup',   'Editor:scrollLineUp',   -1],
    ['ctrl+arrowdown', 'Editor:scrollLineDown',  1],
  ];
  for (const [combo, name, direction] of scrollLineShortcuts) {
    shortcutManager.register(combo, event => {
      if (event?.defaultPrevented)
        return false;
      const inEditor = document.activeElement?.classList.contains('editor-input');
      const inPreviewMode = settings.get('projectEditorMode') === 'preview'
        && !_isTextFieldFocused() && !document.querySelector('.modal-overlay--open');
      if (!inEditor && !inPreviewMode)
        return false;
      eventBus.emit('editor:scroll-line', { direction });
    }, { context: 'docEditor', name, description: desc(name) });
  }

  // Tabs of the open project: tab manager, new tab (opens it), next / previous tab (wraps).
  // The others have no key by default.
  const tabShortcuts = [
    ['Tab:manager',  () => eventBus.emit('editor:tab-manager:open')],
    ['Tab:new',      () => eventBus.emit('editor:new-tab'), 'ctrl+shift+n'],
    ['Tab:next',     () => eventBus.emit('editor:tab-step', { direction: 1 })],
    ['Tab:previous', () => eventBus.emit('editor:tab-step', { direction: -1 })],
  ];
  for (const [name, run, combo = ''] of tabShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      run();
    }, { context: 'docEditor', name, description: desc(name) });
}

  // ─── tabManager ──────────────────────────────────────────────────────────────
  // Own context while the tab manager modal is open (DocSidebarLeft sets it, restores it on close).
  // Only while it is the only open modal (not with the rename / delete / create dialogs on top);
  // the tab manager list holds the focus, so no text field behind it gets the keys.
  const tabManagerShortcuts = [
    ['arrowup',        'TabManager:previous',  'tabManager:step', { direction: -1 }],
    ['arrowdown',      'TabManager:next',      'tabManager:step', { direction: 1 }],
    ['alt+arrowup',    'TabManager:moveUp',    'tabManager:move', { direction: -1 }],
    ['alt+arrowdown',  'TabManager:moveDown',  'tabManager:move', { direction: 1 }],
    ['delete',         'TabManager:delete',    'tabManager:delete', {}],
    ['backspace',      'TabManager:deleteAlt', 'tabManager:delete', {}],
    ['enter',          'TabManager:done',      'tabManager:done', {}],
    ['ctrl+shift+n',   'TabManager:create',    'tabManager:create', {}],
  ];
  for (const [combo, name, event, payload] of tabManagerShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelectorAll('.modal-overlay--open').length !== 1)
        return false;
      eventBus.emit(event, payload);
    }, { context: 'tabManager', name, description: desc(name) });
  }

  // ─── themeEditor ─────────────────────────────────────────────────────────────
  // Settings tabs (left) and the preview source (showcase / open project) of the doc theme editor
  const themeEditorShortcuts = [
    ['ctrl+tab',       'ThemeEditor:tabNext',       'themeEditor:settings-tab',  { direction: 1 }],
    ['ctrl+shift+tab', 'ThemeEditor:tabPrevious',   'themeEditor:settings-tab',  { direction: -1 }],
    ['ctrl+1',         'ThemeEditor:tabAppearance', 'themeEditor:settings-tab',  { tab: 'appearance' }],
    ['ctrl+2',         'ThemeEditor:tabLayout',     'themeEditor:settings-tab',  { tab: 'layout' }],
    ['ctrl+3',         'ThemeEditor:tabSpacing',    'themeEditor:settings-tab',  { tab: 'spacing' }],
    ['ctrl+4',         'ThemeEditor:tabMapping',    'themeEditor:settings-tab',  { tab: 'mapping' }],
    ['ctrl+alt+p',     'ThemeEditor:previewToggle', 'themeEditor:preview-source', {}],
    ['ctrl+alt+s',     'ThemeEditor:previewShowcase', 'themeEditor:preview-source', { source: 'showcase' }],
    ['ctrl+alt+d',     'ThemeEditor:previewProject',  'themeEditor:preview-source', { source: 'openProject' }],
  ];
  for (const [combo, name, event, payload] of themeEditorShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      eventBus.emit(event, payload);
    }, { context: 'themeEditor', name, description: desc(name) });
  }

  // ─── languageEditor ──────────────────────────────────────────────────────────
  // Debugger of the preview (LangPreviewArea): only while the debug mode is on, else the key is free.
  // With the regex editor open, the same keys drive its step debugger (F5 = to the end there).
  const languageDebugShortcuts = [
    ['f10',       'LanguageEditor:debugStep',      'next',  'next'],
    ['shift+f10', 'LanguageEditor:debugBack',      'back',  'back'],
    ['f5',        'LanguageEditor:debugRunToRule', 'run',   'last'],
    ['shift+f5',  'LanguageEditor:debugRestart',   'first', 'first'],
  ];
  for (const [combo, name, action, regexAction] of languageDebugShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelector('.regex-editor-overlay.modal-overlay--open')) {
        eventBus.emit('regexEditor:debug-step', { action: regexAction });
        return;
      }
      if (document.querySelector('.modal-overlay--open') || !document.querySelector('.language-editor__preview-area.is-debugging'))
        return false;
      eventBus.emit('languageEditor:debug-step', { action });
    }, { context: 'languageEditor', name, description: desc(name) });
  }

  // Regex editor (@common/regexEditor): previous / next match, only while it is open
  const regexEditorShortcuts = [
    ['f3',       'LanguageEditor:regexNextMatch',  1],
    ['shift+f3', 'LanguageEditor:regexPrevMatch', -1],
  ];
  for (const [combo, name, direction] of regexEditorShortcuts) {
    shortcutManager.register(combo, () => {
      if (!document.querySelector('.regex-editor-overlay.modal-overlay--open'))
        return false;
      eventBus.emit('regexEditor:step', { direction });
    }, { context: 'languageEditor', name, description: desc(name) });
  }

  // Alt+Left / Alt+Right - Back / forward between the opened entries (not while a modal is open)
  const entryHistoryShortcuts = [
    ['alt+arrowleft',  'Navigate:back',    -1],
    ['alt+arrowright', 'Navigate:forward',  1],
  ];
  for (const [combo, name, direction] of entryHistoryShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      eventBus.emit('editor:history', { direction });
    }, { context: 'docEditor', name, description: desc(name) });
  }

  // Alt+Up / Alt+Down - Entry above / below in the tree (visible entries),
  // Ctrl+Alt+Up / Down also steps into collapsed entries
  const treeShortcuts = [
    ['alt+arrowup',        'Navigate:treeUp',      -1, false],
    ['alt+arrowdown',      'Navigate:treeDown',     1, false],
    ['ctrl+alt+arrowup',   'Navigate:treeUpAll',   -1, true],
    ['ctrl+alt+arrowdown', 'Navigate:treeDownAll',  1, true],
  ];
  for (const [combo, name, direction, all] of treeShortcuts) {
    shortcutManager.register(combo, () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      eventBus.emit('editor:tree-step', { direction, all });
    }, { context: 'docEditor', name, description: desc(name) });
  }

  // Command bar (QuickOpen.js, created in InitCommands.js): the query prefix picks the mode,
  // '' = entries and tabs, '#' = tabs, '@' = entries, '>' = commands. The mode is not stored.
  // All global (one key for the whole app): the commands everywhere, the entry / tab search only
  // in the views with an open project (elsewhere the key stays free).
  const quickOpenShortcuts = [
    ['ctrl+p',       'Navigate:quickOpen',        ''],
    ['',             'Navigate:quickOpenTabs',    '#'],
    ['',             'Navigate:quickOpenEntries', '@'],
    ['ctrl+shift+p', 'Navigate:commands',         '>'],
  ];
  for (const [combo, name, query] of quickOpenShortcuts) {
    const needsProject = QUICK_OPEN_SEARCH.includes(name);
    shortcutManager.register(combo, () => {
      if (document.querySelector('.modal-overlay--open'))
        return false;
      if (needsProject && !PROJECT_VIEWS.includes(shortcutManager.getContext()))
        return false;
      eventBus.emit('quickOpen:open', { query });
    }, { context: 'global', name, description: desc(name) });
  }

  // Ctrl+G - Go to line of the open entry (command bar in ':' mode, like VS Code)
  shortcutManager.register('ctrl+g', () => {
    if (document.querySelector('.modal-overlay--open'))
      return false;
    eventBus.emit('quickOpen:open', { query: ':' });
  }, { context: 'docEditor', name: 'Navigate:goToLine', description: desc('Navigate:goToLine') });

  // Ctrl+N - New entry as a child of the open entry (top level of the tab without one)
  shortcutManager.register('ctrl+n', () => {
    if (document.querySelector('.modal-overlay--open'))
      return false;
    eventBus.emit('editor:new-entry');
  }, {
    context: 'docEditor',
    name: 'Entry:new',
    description: desc('Entry:new'),
  });

  // Ctrl+. - Edit the properties of the table / code block at the cursor
  shortcutManager.register('ctrl+.', () => eventBus.emit('editor:edit-structure'), {
    context: 'docEditor',
    name: 'Edit:structure',
    description: desc('Edit:structure'),
  });

  // Ctrl+Space - Show the suggestions. Without an action: the inputs with suggestions check the key
  // themselves (EditorAutocomplete, TagExpressionInput). macOS uses Cmd+Space for its own search.
  shortcutManager.register(isPlatformMacOS() ? 'ctrl+shift+space' : 'ctrl+space', null, {
    context: 'docEditor',
    name: 'Edit:suggest',
    description: desc('Edit:suggest'),
  });

  // Find / replace in the editor (DocFindWidget). Find / Replace use the last scope chosen in the dropdown,
  // the others open with their scope only for this search. One shortcut per scope, so each can get its own combo.
  const findShortcuts = [
    ['ctrl+f',           'Find',              {}],
    ['',                 'Find:entry',        { scope: 'entry' }],
    ['ctrl+alt+shift+f', 'Find:selection',    { scope: 'selection' }],
    ['ctrl+alt+f',       'Find:tab',          { scope: 'tab' }],
    ['ctrl+shift+f',     'Find:all',          { scope: 'all' }],
    ['ctrl+h',           'Replace',           { replace: true }],
    ['',                 'Replace:entry',     { scope: 'entry', replace: true }],
    ['ctrl+alt+shift+h', 'Replace:selection', { scope: 'selection', replace: true }],
    ['ctrl+alt+h',       'Replace:tab',       { scope: 'tab', replace: true }],
    ['ctrl+shift+h',     'Replace:all',       { scope: 'all', replace: true }],
  ];

  for (const [combo, name, options] of findShortcuts) {
    shortcutManager.register(combo, () => eventBus.emit('editor:find:open', options), {
      context: 'docEditor',
      name,
      description: desc(name),
    });
  }

  shortcutManager.register('f3', () => eventBus.emit('editor:find:next', { direction: 1 }), {
    context: 'docEditor',
    name: 'FindNext',
    description: desc('FindNext'),
  });

  shortcutManager.register('shift+f3', () => eventBus.emit('editor:find:next', { direction: -1 }), {
    context: 'docEditor',
    name: 'FindPrevious',
    description: desc('FindPrevious'),
  });

  // only while the find box is open, otherwise the keys stay free
  const findToggles = [
    ['alt+c', 'matchCase', 'Find:matchCase'],
    ['alt+w', 'wholeWord', 'Find:wholeWord'],
    ['alt+r', 'useRegex', 'Find:regex'],
    ['alt+p', 'preserveCase', 'Find:preserveCase'],
  ];

  for (const [combo, option, name] of findToggles) {
    shortcutManager.register(combo, () => {
      if (!session.get('isEditorSearchOpen'))
        return false;
      eventBus.emit('editor:find:toggle', { option });
    }, {
      context: 'docEditor',
      name,
      description: desc(name),
    });
  }

  shortcutManager.register('ctrl+alt+enter', () => {
    if (!session.get('isEditorSearchOpen'))
      return false;
    eventBus.emit('editor:find:replace-all');
  }, {
    context: 'docEditor',
    name: 'Find:replaceAll',
    description: desc('Find:replaceAll'),
  });

  // ─── appearanceManager ──────────────────────────────────────────────────────────────
  // Switch between the doc editor and the appearance manager (also from the theme / language
  // editors). No key by default (''), set in the preferences (Hotkeys) like the view shortcuts.
  const goTo = event => {
    if (document.querySelector('.modal-overlay--open') || !getOpenProject())
      return false;
    if (viewManager.getCurrentRoute()?.event !== event)
      eventBus.emit(event);
  };
  const goToAppearance = display => {
    if (document.querySelector('.modal-overlay--open') || !getOpenProject())
      return false;
    openAppearanceManager({ display });
  };
  const projectViewShortcuts = [
    ['Navigate:editorAppearanceToggle',
      () => goTo(shortcutManager.getContext() === 'docEditor' ? 'navigate:appearanceManager' : 'navigate:docEditor')],
    ['Navigate:docEditor',  () => goTo('navigate:docEditor')],
    ['Navigate:appearance', () => goTo('navigate:appearanceManager')],
    // one area of the gallery, also switches it while the appearance manager is open
    ['Navigate:appearanceThemes',    () => goToAppearance('doc')],
    ['Navigate:appearanceLanguages', () => goToAppearance('lan')],
  ];
  for (const [name, run] of projectViewShortcuts) {
    shortcutManager.register('', run, {
      context: PROJECT_VIEWS,
      name,
      description: desc(name),
    });
  }

  // ─── themeEditor ──────────────────────────────────────────────────────────────

  // ─── langEditor ──────────────────────────────────────────────────────────────

}