import { RECENT_PROJECT_SOURCE_TYPE_FILE, PROJECT_ASSETS_DIR } from '@core/AppMeta.js';
import { BaseView } from '@core/BaseView.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { shortcutManager } from '@core/ShortcutManager';
import { isPlatformWeb } from '@core/Platform.js';
import { watcherAPI } from '@core/PlatformFiles.js';
import { getOpenProject, updateProjectLastOpenedAt, hasUnsavedChanges } from '@data/ProjectManager.js';
import { dropMissingSelection } from '@data/ProjectHistory.js';
import { revokeThemeCache, createTabId } from '@core/htmlBuilder/HtmlBuilder.js';
import { rebuildLinkUsages } from '@data/LinkManager.js';
import { reloadAssetFile } from '@data/AssetEdit.js';
import { recordEntryVisit, navigateEntryHistory } from '@data/EntryHistory.js';
import { backupManager, restoreBackupIntoOpenProject } from '@core/BackupManager.js';
import { askChoice } from '@common/BaseModals.js';
import { debounce } from '@common/Common.js';
import { t, getUiLanguage } from '@core/i18n/I18n.js';

// several changed files (e.g. a git checkout) are loaded together
const EXTERNAL_CHANGE_DELAY_MS = 300;

// projects the editor was already built for: coming back to one only "loads", it isn't opened again
const _shownProjects = new WeakSet();

export class DocEditorView extends BaseView {
  static viewId = 'docEditor';
  // a large project takes a while to build, see ViewManager._run
  static appLoadingLabel = () => {
    const project = getOpenProject();
    const shown = !project || _shownProjects.has(project);
    if (project)
      _shownProjects.add(project);
    return t(shown ? 'common.loading' : 'common.openingProject');
  };

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    this._activeProject = getOpenProject();
    if (!this._activeProject) {
      const errorMsg = t('editor.view.openFailed');
      eventBus.emit('toast:show', { message: errorMsg, type: 'error' });
      eventBus.emit('navigate:projectHub');
      return;
    }

    if (!isPlatformWeb())
      this._watchProject(this._activeProject);

    // updates the last opened at time
    updateProjectLastOpenedAt(this._activeProject.id);

    // link usages may be outdated (e.g. files edited outside the app)
    rebuildLinkUsages(this._activeProject);

    // { tabId, nodeId? } to open (command bar in another view). One-shot: removed from the props,
    // so the route kept for undo / back (same props object) opens the editor normally.
    const openTarget = this.props.open;
    delete this.props.open;

    if (this._activeProject.tabs && this._activeProject.tabs.length > 0) {
      // clears the js from the preview in Project manager
      revokeThemeCache(createTabId(this._activeProject.tabs));

      const targetTab = openTarget && this._activeProject.tabs.find(tab => tab.id === openTarget.tabId);
      if (targetTab) {
        session.set('activeTabId', targetTab.id);
        session.set('activeNodeId', openTarget.nodeId ?? null);
      } else {
        // select first tab and if possible first node in this tab
        const tab = this._activeProject.tabs[0];
        session.set('activeTabId', tab.id);
        if (tab.nodes && tab.nodes.length > 0)
          session.set('activeNodeId', tab.nodes[0].id);
      }
    }

    const viewPrefix = `${this._getViewPath()}/components`;

    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/docSidebarLeft/DocSidebarLeft`, this.slot('sidebar-left'), { project: this._activeProject }),
      componentLoader.load(`${viewPrefix}/docEditorArea/DocEditorArea`, this.slot('editor'), { project: this._activeProject }),
      componentLoader.load(`${viewPrefix}/docConsole/DocConsole`, this.slot('console')),
      componentLoader.load(`${viewPrefix}/docSidebarRight/DocSidebarRight`, this.slot('sidebar-right'), { project: this._activeProject }),
    ]);

    this._instanceIds = instances.map(i => i.instanceId);
    shortcutManager.setContext('docEditor');

    // back / forward between the opened entries (Navigate:back / Navigate:forward)
    recordEntryVisit(this._activeProject, session.get('activeNodeId'));
    this.subscribe('session:change:activeNodeId', ({ value }) => recordEntryVisit(this._activeProject, value));
    this.subscribe('editor:history', ({ direction }) => navigateEntryHistory(this._activeProject, direction));

    this._offerBackupRecovery(this._activeProject);
  }

  onDestroy() {
    if (!isPlatformWeb() && this._activeProject)
      this._unwatchProject(this._activeProject);
  }

  _watchProject(project) {
    this._reloadLater = debounce(() => this._runReload(), EXTERNAL_CHANGE_DELAY_MS);
    watcherAPI.watchProject(project);

    this._fileChangeUnsubscribe = watcherAPI.onFileChanged(
      (payload) => this._handleFileChanged(payload)
    );

    this._watcherErrorUnsubscribe = watcherAPI.onError(
      (payload) => this._handleWatcherError(payload)
    );
  }

  /** @returns {string|null} file name if the path is a file directly in assets/ of the open folder project */
  _assetFileName(filePath) {
    const project = getOpenProject();
    if (project?.sourceKind !== 'folder' || !project.sourcePath || !filePath)
      return null;
    const slashes = path => path.replace(/\\/g, '/').replace(/\/+$/, '');
    const dir = `${slashes(project.sourcePath)}/${PROJECT_ASSETS_DIR}/`.toLowerCase();
    const file = slashes(filePath);
    if (!file.toLowerCase().startsWith(dir))
      return null;
    const name = file.slice(dir.length);
    return name && !name.includes('/') ? name : null;
  }

  _unwatchProject(project) {
    this._fileChangeUnsubscribe?.();
    this._watcherErrorUnsubscribe?.();
    this._fileChangeUnsubscribe = null;
    this._watcherErrorUnsubscribe = null;

    watcherAPI.unwatchProject(project.id)?.catch((error) => {
      console.error(`[DocEditorView] failed to unwatch project '${project.id}':`, error);
    });
  }

  _handleFileChanged(payload) {
    const { projectId, eventType, filePath } = payload;

    // Ignore events for a project other than the one this view is showing.
    if (!this._activeProject || projectId !== this._activeProject.id)
      return;

    // a changed asset file only loads again (new / deleted ones reload the project)
    const assetName = eventType === 'change' ? this._assetFileName(filePath) : null;
    if (assetName) {
      reloadAssetFile(getOpenProject(), assetName);
      return;
    }

    this._reloadNeeded = true;
    this._reloadLater();
  }

  /** One reload at a time, changes meanwhile are loaded by one more reload after it. */
  async _runReload() {
    if (this._isReloading)
      return;
    this._isReloading = true;
    try {
      while (this._reloadNeeded) {
        this._reloadNeeded = false;
        await this._reloadExternalChanges();
      }
    } finally {
      this._isReloading = false;
    }
  }

  async _reloadExternalChanges() {
    const { openDocument, waitForSaves, getSaveCount } = await import('@core/DocumentManager.js');
    const projToLoad = this._activeProject;
    const path = projToLoad.sourcePath;
    await waitForSaves(path);

    const openProject = getOpenProject();
    if (openProject !== projToLoad)
      return;

    if (hasUnsavedChanges(openProject)) {
      const choice = await askChoice({
        title: t('editor.view.changedTitle'),
        message: t('editor.view.changedMessage', { name: openProject.name }),
        choices: [
          { id: 'keep',   label: t('editor.view.keepChanges') },
          { id: 'reload', label: t('editor.view.reload'), style: 'danger' },
        ],
        cancelId: 'keep',
      });
      // changes while asking: the answer is for them too, a reload reads the latest state anyway
      this._reloadNeeded = false;
      this._reloadLater.cancel();

      if (choice !== 'reload')
        return;

      await backupManager.markResolved(openProject);
    }

    const version = projToLoad.session?.version;
    const saveCount = getSaveCount(path);
    let project;
    try {
      project = await openDocument(projToLoad.sourceKind || RECENT_PROJECT_SOURCE_TYPE_FILE, path, { openInEditor: false });
    } catch (error) {
      console.error(`[DocEditorView] failed to load external changes for project '${projToLoad.id}':`, error);
      eventBus.emit('toast:show', {
        message: t('editor.view.loadFailedError', { error: error?.message ?? error }),
        type: 'error'
      });
      return;
    }

    if (!project) {
      eventBus.emit('toast:show', {
        message: t('editor.view.loadFailed'),
        type: 'error'
      });
      return;
    }

    if (getOpenProject() !== projToLoad)
      return;
    // edited or saved while reading: don't replace that with the older state
    if (projToLoad.session?.version !== version || getSaveCount(path) !== saveCount) {
      this._reloadNeeded = true;
      return;
    }

    eventBus.emit('toast:show', {
      message: t('editor.view.loaded'),
      type: 'info'
    });

    project.id = projToLoad.id; // prevent id from changing
    this._activeProject = project;
    _shownProjects.add(project);
    session.set('openProject', project);
    dropMissingSelection(project);
    rebuildLinkUsages(project);
  }

  /** Offers the newest backup once per opened project if the app was closed without saving (crash). */
  async _offerBackupRecovery(project) {
    if (!project?.session || project.session.recoveryChecked)
      return;
    project.session.recoveryChecked = true;

    const slot = await backupManager.findRecoverySlot(project);
    if (!slot || getOpenProject() !== project)
      return;

    const date = new Date(slot.date).toLocaleString(getUiLanguage(), { dateStyle: 'medium', timeStyle: 'short' });
    const choice = await askChoice({
      title: t('editor.view.recoveryTitle'),
      message: t('editor.view.recoveryMessage', { name: project.name, date }),
      choices: [
        { id: 'ignore',  label: t('editor.view.ignore') },
        { id: 'restore', label: t('editor.view.restore'), style: 'primary' },
      ],
      cancelId: 'ignore',
    });

    if (choice === 'restore' && getOpenProject() === project) {
      if (await restoreBackupIntoOpenProject(slot))
        eventBus.emit('toast:show', { message: t('editor.view.restored'), type: 'success' });
      return;
    }

    await backupManager.markResolved(project);
  }

  _handleWatcherError(payload) {
    const { projectId, error } = payload;

    if (!this._activeProject || projectId !== this._activeProject.id)
      return;

    console.error(`[DocEditorView] watcher error for project '${this._activeProject.name ?? 'Unknown'}':`, error);

    eventBus.emit('toast:show', {
      message: t('editor.view.watcherError', { error: error?.message ?? error }),
      type: 'error'
    });
  }
}