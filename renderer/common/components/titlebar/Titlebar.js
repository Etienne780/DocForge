import { initWindowControls } from '@ui/WindowControls.js';
import { isPlatformMatch, isPlatformWeb, isPlatformMacOS, isDevelopment, zoomWindow } from '@core/Platform.js';
import { openFolder, getUserDataPath } from '@core/PlatformFiles.js';
import { Component } from '@core/Component.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { settings } from '@core/Settings.js';
import { eventBus } from '@core/EventBus.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { getAppLogo } from '@core/AppMeta.js';
import { closeModals } from '@core/ModalBuilder.js';
import { revealOpenProject, getOpenProject } from '@data/ProjectManager.js';
import { undoProjectChange, redoProjectChange, canUndo, canRedo, getUndoLabel, getRedoLabel } from '@data/ProjectHistory.js';
import { COLOR_MODES, setColorMode } from '@data/AppThemeManager.js';
import { openPreferences, PREFERENCE_SECTIONS } from '@common/PreferencesNav.js';
import { setHTML } from '@common/Common.js'
import { openMenu, closeMenu, isMenuOpenFor, toggleMenu } from '@common/MenuManager.js';
import { exportProgress } from '@core/ExportProgress.js';
import { t } from '@core/i18n/I18n.js';
import { hasTutorial, startTutorial, resetTutorialsSeen } from '@common/tutorial/TutorialManager.js';

/** Menu texts are read when the menu opens (current UI language). */
const tr = key => () => t(`titlebar.${key}`);


// ─── File Dropdown ──────────────────────────────────────────────────────────────
export const FILE_DROP_DOWN_ITEMS = [
  {
    name: tr('file.createProject'),
    description: tr('file.createProjectDescription'),
    platform: 'any',
    views: ['projectHub'],
    shortcut: 'CreateNewProject',
    shortcutContext: 'projectHub',
  },
  { divider: true },
  {
    name: tr('file.saveProject'),
    description: tr('file.saveProjectDescription'),
    platform: 'any',
    views: ['docEditor', 'appearanceManager', 'themeEditor', 'languageEditor', 'languageStyleEditor'],
    shortcut: 'SaveOpenProject',
    shortcutContext: 'docEditor',
  },
  {
    name: tr('file.saveRecentProjects'),
    description: tr('file.saveRecentProjectsDescription'),
    platform: 'any',
    views: ['projectHub'],
    shortcut: 'SaveRecentProjects',
    shortcutContext: 'projectHub',
  },
  {
    name: tr('file.saveAll'),
    description: tr('file.saveAllDescription'),
    platform: 'any',
    shortcut: 'Save',
    shortcutContext: 'global',
  },
  {
    name: tr('file.saveAsTemplate'),
    description: tr('file.saveAsTemplateDescription'),
    platform: 'any',
    views: ['docEditor'],
    action: (view) => { eventBus.emit('show:modal:createTemplate', { project: getOpenProject() }); },
  },
  { divider: true },
  {
    name: tr('file.importMarkdown'),
    description: tr('file.importMarkdownDescription'),
    platform: 'any',
    views: ['projectHub', 'docEditor'],
    action: () => { eventBus.emit('show:modal:importMarkdown'); },
  },
  {
    name: tr('file.export'),
    description: tr('file.exportDescription'),
    platform: 'any',
    views: ['docEditor'],
    shortcut: 'ExportProject',
    shortcutContext: 'docEditor',
  },
  { divider: true },
  {
    name: tr('file.reveal'),
    description: tr('file.revealDescription'),
    platform: '!web',
    views: ['docEditor', 'appearanceManager'],
    action: (view) => { revealOpenProject() },
  },
  { divider: true },
  // submenu with one entry per section, a click on "Preferences" itself opens all (MENU_GROUPS)
  ...PREFERENCE_SECTIONS.map(section => ({
    name: () => section.label,
    description: () => section.menuDescription,
    group: 'Preferences',
    platform: 'any',
    action: () => { openPreferences(section.id); },
  })),
  {
    name: tr('file.backups'),
    description: tr('file.backupsDescription'),
    platform: 'any',
    action: (view) => { eventBus.emit('show:modal:backupManager', { view }); },
  },
];

/** Submenus (`group` of the items), label = shown name, can do something on click themselves. */
const MENU_GROUPS = {
  Preferences: {
    label: tr('file.preferences'),
    description: tr('file.preferencesDescription'),
    shortcut: 'OpenPreferences',
    shortcutContext: 'global',
    action: () => { openPreferences(); },
  },
  Zoom: {
    label: tr('view.zoom'),
  },
  ColorMode: {
    label: () => t('preferences.settings.colorMode.label'),
    description: () => t('preferences.settings.colorMode.description'),
  },
};

// ─── Edit Dropdown ──────────────────────────────────────────────────────────────
// Undo / redo of project changes (@data/ProjectHistory.js). The text in the doc editor input
// has its own history per entry (Ctrl+Z while typing), the menu always works on the project.
export const EDIT_DROP_DOWN_ITEMS = [
  {
    name: () => { const label = getUndoLabel(); return label ? t('titlebar.edit.undoNamed', { label }) : t('titlebar.edit.undo'); },
    description: tr('edit.undoDescription'),
    platform: 'any',
    shortcut: 'Edit:undo',
    shortcutContext: 'global',
    disabled: () => !canUndo(),
    action: () => { undoProjectChange(); },
  },
  {
    name: () => { const label = getRedoLabel(); return label ? t('titlebar.edit.redoNamed', { label }) : t('titlebar.edit.redo'); },
    description: tr('edit.redoDescription'),
    platform: 'any',
    shortcut: 'Edit:redo',
    shortcutContext: 'global',
    disabled: () => !canRedo(),
    action: () => { redoProjectChange(); },
  },
  { divider: true },
  {
    name: tr('edit.projectSettings'),
    description: tr('edit.projectSettingsDescription'),
    platform: 'any',
    views: ['docEditor'],
    action: (view) => { eventBus.emit('show:modal:projectSettings', { project: getOpenProject() }); },
  },
  {
    name: tr('edit.assets'),
    description: tr('edit.assetsDescription'),
    platform: 'any',
    views: ['docEditor'],
    action: (view) => { eventBus.emit('show:modal:assetManager'); },
  },
  {
    name: tr('edit.statistics'),
    description: tr('edit.statisticsDescription'),
    platform: 'any',
    views: ['docEditor'],
    action: (view) => { eventBus.emit('show:modal:projectStatistics'); },
  },
];

// ─── View Dropdown ──────────────────────────────────────────────────────────────
// In every view, most items only in the doc / language editor. Checkmarks show what is on, the parts of the app
// follow the state / settings.
const viewItem = (view, name, shortcut, checked, action) => ({
  name, shortcut, checked, action,
  shortcutContext: view,
  platform: 'any',
  views: [view],
});
const viewToggle = (view, name, shortcut, store, key) =>
  viewItem(view, name, shortcut, () => Boolean(store.get(key)), () => { store.set(key, !store.get(key)); });

const zoomItem = (shortcut, step) => ({
  name: () => t(`hotkeys.shortcuts.${shortcut}`),
  group: 'Zoom',
  platform: '!web',
  shortcut,
  shortcutContext: 'global',
  action: () => { zoomWindow(step); },
});

export const VIEW_DROP_DOWN_ITEMS = [
  ...['split', 'editor', 'preview'].map(mode => viewItem(
    'docEditor', () => t(`editor.modes.${mode}`), `View:${mode}`,
    () => settings.get('projectEditorMode') === mode,
    () => { settings.set('projectEditorMode', mode); },
  )),
  { divider: true },
  viewToggle('docEditor', () => t('editor.wordWrap'), 'Editor:wordWrapToggle', settings, 'docEditorWordWrapEnabled'),
  viewToggle('docEditor', () => t('preferences.settings.docEditorLineNumbersEnabled.label'), 'Editor:lineNumbersToggle', settings, 'docEditorLineNumbersEnabled'),
  viewToggle('docEditor', () => t('tags.overlay'), 'Editor:tagOverlayToggle', settings, 'docEditorTagOverlayEnabled'),
  { divider: true },
  viewToggle('languageEditor', () => t('languageEditor.preview.wordWrap'), 'View:previewWrap', state, 'languageEditorPreviewWrap'),
  viewToggle('languageEditor', () => t('languageEditor.preview.whitespace'), 'View:previewWhitespace', state, 'languageEditorPreviewWhitespace'),
  { divider: true },
  viewToggle('docEditor', tr('view.sidebarLeft'), 'View:sidebarLeft', state, 'docSidebarLeftOpen'),
  viewToggle('docEditor', tr('view.sidebarRight'), 'View:sidebarRight', state, 'docSidebarRightOpen'),
  viewToggle('docEditor', tr('view.console'), 'View:console', state, 'docConsoleOpen'),
  viewToggle('languageEditor', tr('view.sidebarLeft'), 'View:sidebarLeft', state, 'langSidebarLeftOpen'),
  viewToggle('languageEditor', tr('view.sidebarRight'), 'View:sidebarRight', state, 'langSidebarRightOpen'),
  { divider: true },
  {
    name: tr('view.resetLayout'),
    description: tr('view.resetLayoutDescription'),
    platform: 'any',
    views: ['docEditor', 'languageEditor'],
    shortcut: 'View:resetLayout',
    shortcutContext: () => session.get('activeView'),
    action: () => { eventBus.emit('layout:reset'); },
  },
  { divider: true },
  zoomItem('zoomIn', 1),
  zoomItem('zoomOut', -1),
  zoomItem('zoomReset', 0),
  ...COLOR_MODES.map(mode => ({
    name: () => t(`preferences.settings.colorMode.options.${mode}`),
    group: 'ColorMode',
    platform: 'any',
    checked: () => settings.get('colorMode') === mode,
    action: () => { setColorMode(mode); },
  })),
];

export const HELP_DROP_DOWN_ITEMS = [
  {
    name: tr('help.tutorial'),
    description: () => hasTutorial(session.get('activeView')) ? t('titlebar.help.tutorialDescription') : t('titlebar.help.tutorialNone'),
    platform: 'any',
    disabled: () => !hasTutorial(session.get('activeView')),
    action: () => { startTutorial(session.get('activeView')); },
  },
  {
    name: tr('help.features'),
    description: tr('help.featuresDescription'),
    platform: 'any',
    shortcut: 'OpenFeatures',
    shortcutContext: 'global',
    action: (view) => { eventBus.emit('show:modal:features', { view }); },
  },
  {
    name: tr('help.changelog'),
    description: tr('help.changelogDescription'),
    platform: 'any',
    action: (view) => { eventBus.emit('show:modal:changelog', { view }); },
  },
  {
    name: tr('help.info'),
    description: tr('help.infoDescription'),
    platform: 'any',
    action: (view) => { eventBus.emit('show:modal:info', { view }); },
  },
  { divider: true },
  {
    name: tr('help.devTools'),
    description: tr('help.devToolsDescription'),
    platform: '!web',
    shortcut: 'toggleDeveloperTools',
    shortcutContext: 'global',
  },
  {
    name: tr('help.update'),
    description: tr('help.updateDescription'),
    group: 'Dev',
    platform: 'any',
    developmentOnly: true,
    action: (view) => { eventBus.emit('show:modal:update', { view }); },
  },
  {
    name: tr('help.openAppData'),
    description: tr('help.openAppDataDescription'),
    group: 'Dev',
    platform: '!web',
    developmentOnly: true,
    action: async (view) => { openFolder(await getUserDataPath()); },
  },
  {
    name: tr('help.resetFirstLaunch'),
    description: tr('help.resetFirstLaunchDescription'),
    group: 'Dev',
    platform: 'any',
    developmentOnly: true,
    action: (view) => { state.set('isFirstLaunch', true); },
  },
  {
    name: tr('help.fakeNewVersion'),
    description: tr('help.fakeNewVersionDescription'),
    group: 'Dev',
    platform: 'any',
    developmentOnly: true,
    // only shows the info modal as with a found update, latestKnownVersion stays as it is
    action: (view) => { eventBus.emit('show:modal:info', { latestVersion: '9.9.9' }); },
  },
  {
    name: tr('help.resetTutorials'),
    description: tr('help.resetTutorialsDescription'),
    group: 'Dev',
    platform: 'any',
    developmentOnly: true,
    action: () => { resetTutorialsSeen(); },
  },
];

/**
 * Titlebar - application header component.
 *
 * Responsibilities:
 *   - Tab navigation (Explanation / Examples / Reference)
 *   - Global search input
 *   - Theme customization modal
 *   - Save button
 *   - Autosave status indicator
 */
export default class Titlebar extends Component {

  onLoad() {
    this._initWindow();

    this.element('logo').innerHTML = getAppLogo();

    this._setupElementEvents();

    this.subscribe('session:change:activeView', () => {
      closeMenu();
      this._updateQuickOpen();
    });
    this._updateQuickOpen();
    this.subscribe('save:complete', () => this._flashAutosaveIndicator());
    this.subscribe('save:complete:recentProjects', () => this._flashAutosaveIndicator());
    this.subscribe('save:complete:openProject', () => this._flashAutosaveIndicator());
    this.subscribe('save:complete:projectPresets', () => this._flashAutosaveIndicator());
    this.subscribe('save:complete:themePresets', () => this._flashAutosaveIndicator());
    this.subscribe('export:progress', state => this._renderExportProgress(state));
    this._renderExportProgress(exportProgress.getState());
  }

  // ─── Private ─────────────────────────────────────────────────────────────

  _initWindow() {
    if (isPlatformWeb())
      return;

    // like a native titlebar: no window buttons / traffic light gap in fullscreen
    const setFullScreen = isFullScreen => this.element('header').classList.toggle('fullscreen', isFullScreen);
    this.subscribe('window:fullscreen-changed', setFullScreen);
    window.electronAPI?.isFullScreen().then(setFullScreen);

    if (isPlatformMacOS()) {
      this.element('header').classList.add('mac');
      return;
    }

    const win = document.querySelector('.window-controls');
    if(!win) {
      console.warn('Failed to add window controll elements. Window controll not found!');
      return;
    }
    
    setHTML(win, 
    `<div class="horizontal-separator"></div>

    <button data-win-min>—</button>
    <button data-win-max><span class="window-controls__maximize">□</span></button>
    <button class="danger" data-win-close>✕</button>`);

    initWindowControls();
  }

  /**
   * The quick open field is only shown in the doc editor (the other views have their own search or
   * work on one item). Ctrl+P and the command bar work in the other views too, centered near the top.
   */
  _updateQuickOpen() {
    this.element('quick-open').classList.toggle('hidden', session.get('activeView') !== 'docEditor');
  }

  _setupElementEvents() {
    // ── quick open (Navigate:quickOpen, init/InitCommands.js) ─────────────
    this.element('quick-open').addEventListener('click', () => eventBus.emit('quickOpen:open'));

    // ── background export ─────────────────────────────────────────────────
    const exportButton = this.element('export-progress');
    exportButton.addEventListener('click', () => toggleMenu(exportButton, () => [
      { name: t('titlebar.exportCancel'), danger: true, action: () => exportProgress.cancel() },
    ], 'end'));

    // ── brand button  ──────────────────────────────────────────────────────
    this.element('brand-button').addEventListener('click', () => {
      closeModals();
      eventBus.emit('navigate:projectHub');
    })

    // ── menu buttons ──────────────────────────────────────────────────────
    const menus = {
      file: FILE_DROP_DOWN_ITEMS,
      edit: EDIT_DROP_DOWN_ITEMS,
      view: VIEW_DROP_DOWN_ITEMS,
      help: HELP_DROP_DOWN_ITEMS,
    };
    const openTitlebarMenu = button =>
      openMenu(this._buildMenuItems(session.get('activeView'), menus[button.dataset.menu]), { anchor: button }, { trigger: button });

    this.container.querySelectorAll('[data-menu]').forEach(button => {
      button.addEventListener('click', () => {
        closeModals();
        if (isMenuOpenFor(button))
          closeMenu();
        else
          openTitlebarMenu(button);
      });

      // switch between the menus on hover while one of them is open
      button.addEventListener('mouseenter', () => {
        const openButton = this.container.querySelector('[data-menu].open');
        if (openButton && openButton !== button)
          openTitlebarMenu(button);
      });
    });
  }

  /** Menu items for the shared menu host (see @common/MenuManager.js), built on open. */
  _buildMenuItems(activeView, items) {
    const shouldSkip = (item) =>
      !isPlatformMatch(item.platform)
      || (item.developmentOnly && !isDevelopment())
      || (item.views?.length && !item.views.includes(activeView));

    // name / description / disabled / checked / shortcutContext can be functions (evaluated when the menu opens)
    const resolve = value => typeof value === 'function' ? value() : value;
    const toMenuItem = (i) => ({
      name: i.developmentOnly ? t('titlebar.devSuffix', { name: resolve(i.name) }) : resolve(i.name),
      description: resolve(i.description),
      shortcut: i.shortcut,
      shortcutContext: resolve(i.shortcutContext),
      disabled: Boolean(resolve(i.disabled)),
      checked: resolve(i.checked),
      // an own action wins, the shortcut is then only shown
      action: () => {
        if (i.action) {
          i.action(activeView);
        } else if (i.shortcut) {
          shortcutManager.dispatch(resolve(i.shortcutContext) || 'global', i.shortcut);
        }
      },
    });

    const result = [];
    for (const entry of this._collectGroups(items)) {
      if (entry.divider) {
        // no leading or double dividers when the items around them are hidden
        if (result.length && !result.at(-1).divider)
          result.push({ divider: true });
        continue;
      }

      if (entry.__group) {
        const visibleItems = entry.items.filter(i => !shouldSkip(i));
        if (visibleItems.length === 0) continue;

        const group = MENU_GROUPS[entry.__group] ?? {};
        result.push({
          ...group,
          name: resolve(group.label) ?? entry.__group,
          description: resolve(group.description),
          items: visibleItems.map(toMenuItem),
        });
      } else {
        if (shouldSkip(entry))
          continue;

        result.push(toMenuItem(entry));
      }
    }
    if (result.at(-1)?.divider)
      result.pop();
    return result;
  }

  /**
 * Flattens items into a render list where grouped items are collected
 * into a single group-slot at the position of their first occurrence.
 * 
 * Input:  [a, b, {group:'x'}, c, {group:'x'}, d]
 * Output: [a, b, {__group:'x', items:[...]}, c_skipped, d]
 */
  _collectGroups(items) {
    const result = [];
    const groupSlots = new Map(); // group name -> slot object

    for (const item of items) {
      if (item.group) {
        if (!groupSlots.has(item.group)) {
          const slot = { __group: item.group, items: [] };
          groupSlots.set(item.group, slot);
          result.push(slot); // placeholder at the first position of the group
        }
        groupSlots.get(item.group).items.push(item);
      } else {
        result.push(item);
      }
    }

    return result;
  };

  /** Ring with the percent of the background export, click: cancel. */
  _renderExportProgress(state) {
    const button = this.element('export-progress');
    button.classList.toggle('hidden', !state);
    if (!state) {
      if (isMenuOpenFor(button))
        closeMenu();
      return;
    }
    const ring = this.element('export-ring');
    const length = 2 * Math.PI * Number(ring.getAttribute('r'));
    ring.style.strokeDasharray = String(length);
    ring.style.strokeDashoffset = String(length * (1 - state.percent / 100));
    this.element('export-percent').textContent = `${state.percent} %`;
    const title = t('titlebar.exportProgress', { label: state.label, percent: state.percent });
    button.title = title;
    button.setAttribute('aria-label', title);
  }

  _flashAutosaveIndicator() {
    const indicator = this.element('autosave-indicator');
    indicator.textContent = t('titlebar.saved');
    indicator.classList.add('autosave-indicator--active');
    setTimeout(() => {
      indicator.textContent = '●';
      indicator.classList.remove('autosave-indicator--active');
    }, 1500);
  }
}
