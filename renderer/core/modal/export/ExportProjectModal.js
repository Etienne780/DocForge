import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { FILE_EXTENSION_PROJECT } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { buildDocument, buildPageDocument } from '@core/htmlBuilder/HtmlBuilder.js';
import { getNodeType, NODE_TYPE } from '@data/NodeTypes.js';
import { ResolveProjectTheme } from '@data/DocThemeManager.js';
import { exportProjectAsHTML, exportProjectAsJSON, exportProjectAsFolder, prepareExportProject } from '@common/ExportHelper';
import { normalizeFileName, escapeHTML, setIframeContent } from '@common/Common.js';
import { addCheckboxEventListener, createLoadingOverlay } from '@common/UIUtils.js';
import { TagSelection } from '@common/TagSelection.js';
import { EntryPicker } from '@common/EntryPicker.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { exportWithSaveDialog, isPlatformWeb } from '@core/Platform.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

const FORMAT = {
  PROJECT: 'project',
  HTML: 'html',
  FOLDER: 'folder',
};

const PREVIEW_DELAY = 250;

const modalId = 'application-export_project-modal';

/**
 * Export dialog: settings on the left, live preview on the right
 * (HTML: the document, project / folder: the included entries).
 */
export function buildExportProjectModal() {
  const dialog = new ExportProjectDialog();
  eventBus.on('show:modal:exportProject', ({ project }) => dialog.open(project));
  return dialog.overlay;
}

class ExportProjectDialog {
  constructor() {
    this._project = null;
    this._format = FORMAT.PROJECT;
    this._scope = { mode: 'project', excludedTabIds: new Set(), tabId: null, entry: null };
    this._tabCleanups = [];
    this._buildController = null;
    this._previewTimer = null;

    this.overlay = buildStandardModal(modalId, {
      title: t('exportModals.project.title'),
      bodyHTML: `
        <div class="export-modal">
          <div class="export-modal_settings">
            <div class="form-section-label">${tx('project.format')}</div>
            <select data-role="format">
              <option value="${FORMAT.PROJECT}">${tx('project.typeProject')}</option>
              <option value="${FORMAT.HTML}">${tx('project.typeHtml')}</option>
              ${!isPlatformWeb() ? `<option value="${FORMAT.FOLDER}">${tx('project.typeFolder')}</option>` : ''}
            </select>

            <div class="form-section-label">${tx('fileName')}</div>
            <input class="form-input" data-role="name" type="text" placeholder="${tx('namePlaceholder')}" spellcheck="false" />
            <span class="body-label text-error invisible" data-role="name-error">${tx('invalidName')}</span>

            <div data-role="scope-section">
              <div class="form-section-label">${tx('project.scope')}</div>
              <div class="segmented" role="radiogroup">
                <button type="button" class="segmented__button" data-scope="project" role="radio">${tx('project.scopeProject')}</button>
                <button type="button" class="segmented__button" data-scope="tab" role="radio">${tx('project.scopeTab')}</button>
                <button type="button" class="segmented__button" data-scope="entry" role="radio">${tx('project.scopeEntry')}</button>
              </div>
              <div class="export-modal_scope-panel" data-scope-panel="project">
                <span class="export-modal_hint">${tx('project.scopeTabsHint')}</span>
                <div class="export-modal_tabs" data-role="tabs"></div>
              </div>
              <div class="export-modal_scope-panel" data-scope-panel="tab" data-role="tab-select"></div>
              <div class="export-modal_scope-panel" data-scope-panel="entry" data-role="entry-select">
                <span class="export-modal_hint">${tx('project.scopeEntryHint')}</span>
              </div>
            </div>

            <div class="form-section-label">${tx('project.tags')}</div>
            <div data-role="tags"></div>
          </div>
          <div class="export-modal_preview" data-role="preview">
            <div class="export-modal_overview hidden" data-role="overview"></div>
            <p class="export-modal_message hidden" data-role="message"></p>
          </div>
        </div>`,
      primaryLabel: t('exportModals.export'),
      wide: 'xxl',
      onPrimary: () => this._export(),
    });

    const q = role => this.overlay.querySelector(`[data-role="${role}"]`);
    this._formatSelect = q('format');
    this._nameInput = q('name');
    this._nameError = q('name-error');
    this._scopeSection = q('scope-section');
    this._tabsList = q('tabs');
    this._overview = q('overview');
    this._message = q('message');
    this._exportButton = this.overlay.querySelector('[data-modal-primary]');

    // created directly: bodyHTML is sanitized, which strips <iframe>
    const preview = q('preview');
    this._frame = document.createElement('iframe');
    this._frame.className = 'export-modal_frame';
    preview.prepend(this._frame);
    this._loading = createLoadingOverlay(preview, { label: t('exportModals.project.building') });

    this._tagSelection = new TagSelection(q('tags'), {
      getProject: () => this._project,
      everythingHint: t('exportModals.project.tagsEverythingHint'),
      selectedHint: t('exportModals.project.tagsSelectedHint'),
      onChange: () => this._schedulePreview(),
    });
    this._tabSelect = new SearchSelect(q('tab-select'), {
      getOptions: () => (this._project?.tabs ?? []).map(tab => ({ value: tab.id, label: tab.name })),
      placeholder: t('exportModals.project.chooseTab'),
      onChange: tabId => {
        this._scope.tabId = tabId;
        this._schedulePreview();
      },
    });
    this._entryPicker = new EntryPicker(q('entry-select'), {
      getProject: () => this._project,
      onChange: value => {
        this._scope.entry = value;
        this._schedulePreview();
      },
    });

    this._formatSelect.addEventListener('change', () => {
      this._format = this._formatSelect.value;
      this._renderScope();
      this._schedulePreview();
    });
    this._nameInput.addEventListener('input', () => this._validateName());
    // the whole row toggles
    this._tabsList.addEventListener('click', event => {
      const row = event.target.closest('[data-row]');
      if (row && !event.target.closest('.checkbox-element'))
        row.querySelector('.checkbox-element')?.click();
    });
    this.overlay.querySelectorAll('[data-scope]').forEach(button => {
      button.addEventListener('click', () => {
        this._scope.mode = button.dataset.scope;
        this._renderScope();
        this._schedulePreview();
      });
    });

    onModalClose(this.overlay, () => this._stopPreview());
  }

  open(project) {
    if (!project) {
      eventBus.emit('toast:show', { message: t('exportModals.project.notFound'), type: 'error' });
      return;
    }

    this._project = project;
    const tabId = session.get('activeTabId');
    const nodeId = session.get('activeNodeId');

    this._nameInput.value = t('exportModals.project.exportSuffix', { name: project.name ?? t('exportModals.project.untitled') });
    this._validateName();
    this._formatSelect.value = this._format;
    if (this._formatSelect.value !== this._format)
      this._format = this._formatSelect.value = FORMAT.PROJECT;

    this._scope = {
      mode: 'project',
      excludedTabIds: new Set(),
      tabId: tabId ?? project.tabs?.[0]?.id ?? null,
      entry: tabId && nodeId ? { tabId, nodeId } : null,
    };
    this._tabSelect.setValue(this._scope.tabId);
    this._entryPicker.setValue(this._scope.entry);
    this._renderTabs();
    this._renderScope();
    this._tagSelection.setValue(session.get('previewTagFilter')?.tags ?? null);

    openModal(this.overlay);
    this._updatePreview();
  }

  // ─── Settings ─────────────────────────────────────────────────────────────

  _validateName() {
    const valid = Boolean(this._nameInput.value.trim());
    this._nameError.classList.toggle('invisible', valid);
    return valid;
  }

  _renderScope() {
    const isHtml = this._format === FORMAT.HTML;
    this._scopeSection.classList.toggle('hidden', !isHtml);
    this.overlay.querySelectorAll('[data-scope]').forEach(button => {
      const active = button.dataset.scope === this._scope.mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    this.overlay.querySelectorAll('[data-scope-panel]').forEach(panel => {
      panel.classList.toggle('hidden', panel.dataset.scopePanel !== this._scope.mode);
    });
  }

  /** Checked tabs are exported (scope "project"). */
  _renderTabs() {
    this._tabCleanups.forEach(cleanup => cleanup());
    this._tabCleanups = [];

    this._tabsList.innerHTML = (this._project?.tabs ?? []).map(tab => `
      <div class="export-modal_tab" data-row>
        <button type="button" class="checkbox-element checkbox-element--small checked" data-checkbox="true" data-tab-id="${escapeHTML(tab.id)}" aria-label="${escapeHTML(tab.name)}"></button>
        <span class="export-modal_tab-name">${escapeHTML(tab.name)}</span>
      </div>`).join('');

    this._tabsList.querySelectorAll('[data-tab-id]').forEach(box => {
      this._tabCleanups.push(addCheckboxEventListener(box, checked => {
        if (checked)
          this._scope.excludedTabIds.delete(box.dataset.tabId);
        else
          this._scope.excludedTabIds.add(box.dataset.tabId);
        this._schedulePreview();
      }));
    });
  }

  /** @returns {import('@common/ExportHelper').ExportScope|null} null for project / folder */
  _getScope() {
    if (this._format !== FORMAT.HTML)
      return null;
    switch (this._scope.mode) {
    case 'tab':
      return { mode: 'tab', tabId: this._scope.tabId };
    case 'entry':
      return { mode: 'entry', tabId: this._scope.entry?.tabId, nodeId: this._scope.entry?.nodeId };
    default:
      return { mode: 'project', excludedTabIds: [...this._scope.excludedTabIds] };
    }
  }

  /** @returns {string|null} why the settings can't be exported */
  _getScopeError() {
    if (this._format !== FORMAT.HTML)
      return null;
    if (this._scope.mode === 'tab' && !this._scope.tabId)
      return t('exportModals.project.chooseTab');
    if (this._scope.mode === 'entry' && !this._scope.entry?.nodeId)
      return t('exportModals.project.chooseEntry');
    return null;
  }

  /** HTML of one entry: only its page. */
  _isSinglePage() {
    return this._format === FORMAT.HTML && this._scope.mode === 'entry';
  }

  /** @returns {string|null} why the prepared project can't be exported */
  _getExportProblem(project) {
    if (this._format !== FORMAT.HTML)
      return null;
    if (!project.tabs.some(tab => tab.nodes.length))
      return t('exportModals.project.nothing');
    if (this._isSinglePage() && getNodeType(project.tabs[0].nodes[0]) === NODE_TYPE.FOLDER)
      return t('exportModals.project.folderNoPage');
    return null;
  }

  _getExportProject() {
    return prepareExportProject(this._project, { tags: this._tagSelection.getValue(), scope: this._getScope() });
  }

  // ─── Preview ──────────────────────────────────────────────────────────────

  _schedulePreview() {
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => this._updatePreview(), PREVIEW_DELAY);
  }

  _stopPreview() {
    clearTimeout(this._previewTimer);
    this._buildController?.abort();
    this._buildController = null;
    this._loading.hide();
  }

  _showMessage(text) {
    this._message.textContent = text;
    this._message.classList.toggle('hidden', !text);
  }

  async _updatePreview() {
    this._stopPreview();
    const isHtml = this._format === FORMAT.HTML;
    this._frame.classList.toggle('hidden', !isHtml);
    this._overview.classList.toggle('hidden', isHtml);

    const scopeError = this._getScopeError();
    const project = scopeError ? null : this._getExportProject();
    const problem = scopeError ?? this._getExportProblem(project);
    this._exportButton.disabled = Boolean(problem);

    if (problem || !project.tabs.some(tab => tab.nodes.length)) {
      this._frame.classList.add('hidden');
      this._overview.classList.add('hidden');
      this._showMessage(problem ?? t('exportModals.project.nothing'));
      return;
    }
    this._showMessage('');

    if (!isHtml) {
      this._renderOverview(project);
      return;
    }

    const controller = new AbortController();
    this._buildController = controller;
    const isStale = () => controller.signal.aborted;
    this._loading.show();

    const singlePage = this._isSinglePage();
    let result;
    try {
      const build = singlePage ? buildPageDocument : buildDocument;
      result = await build(project, ResolveProjectTheme(project), { signal: controller.signal });
    } catch (err) {
      if (err?.name !== 'AbortError' && !isStale())
        this._showPreviewError(err?.message ?? err);
      return;
    }
    if (isStale())
      return;
    if (!result.doc) {
      this._showPreviewError(result.msg);
      return;
    }

    if (singlePage)
      this._frame.addEventListener('load', () => !isStale() && this._loading.hide(), { once: true });
    else
      _navigateToNode(this._frame, session.get('activeNodeId'), isStale, () => this._loading.hide());
    setIframeContent(this._frame, result.doc);
  }

  _showPreviewError(message) {
    this._loading.hide();
    this._frame.classList.add('hidden');
    this._showMessage(t('exportModals.project.previewFailed', { message }));
  }

  /** Tabs and entries that are exported (project / folder). */
  _renderOverview(project) {
    let count = 0;
    const list = nodes => `<ul class="export-modal_tree">${nodes.map(node => {
      count++;
      return `<li><span class="export-modal_entry">${escapeHTML(node.name)}</span>${node.children?.length ? list(node.children) : ''}</li>`;
    }).join('')}</ul>`;

    const tabs = project.tabs.map(tab => `
      <div class="export-modal_overview-tab">
        <span class="export-modal_overview-tab-name">${escapeHTML(tab.name)}</span>
        ${tab.nodes.length ? list(tab.nodes) : ''}
      </div>`).join('');

    this._overview.innerHTML = `
      <p class="export-modal_hint">${tx('project.overviewCount', { count })}</p>
      ${tabs}`;
  }

  // ─── Export ───────────────────────────────────────────────────────────────

  async _export() {
    if (!this._validateName() || this._getScopeError() || !this._project)
      return;

    const project = this._getExportProject();
    if (this._getExportProblem(project))
      return;
    const name = this._nameInput.value;
    this._exportButton.disabled = true;
    try {
      if (await _exportProject(project, name, this._format, { singlePage: this._isSinglePage() }))
        closeModal(this.overlay);
    } finally {
      this._exportButton.disabled = false;
    }
  }
}

/** @returns {Promise<boolean>} exported (false when cancelled or failed) */
async function _exportProject(project, name, format, { singlePage = false } = {}) {
  const toast = (message, success) => eventBus.emit('toast:show', { message, type: success ? 'success' : 'error' });

  switch (format) {
  case FORMAT.PROJECT: {
    try {
      const ok = await exportWithSaveDialog(exportProjectAsJSON(project), normalizeFileName(name), FILE_EXTENSION_PROJECT, 'application/json');
      if (ok)
        toast(t('exportModals.project.exported', { name: project.name }), true);
      return ok;
    } catch (error) {
      toast(t('exportModals.project.failedError', { name: project.name, error }), false);
      return false;
    }
  }
  case FORMAT.HTML:
  case FORMAT.FOLDER: {
    const result = format === FORMAT.HTML
      ? await exportProjectAsHTML(project, name, { singlePage })
      : await exportProjectAsFolder(project, name);
    if (result.message !== 'UserAbort')
      toast(result.message, result.success);
    return result.success;
  }
  default:
    toast(t('exportModals.project.invalidType', { name: project.name, type: format }), false);
    return false;
  }
}

/** Opens the node once the document script is ready, then calls onReveal. */
function _navigateToNode(frame, nodeId, isStale, onReveal) {
  const reveal = () => {
    window.removeEventListener('message', onMessage);
    clearTimeout(timeout);
    if (!isStale())
      onReveal();
  };

  const onMessage = (e) => {
    if (isStale()) {
      reveal();
      return;
    }
    if (e.source !== frame.contentWindow || e.data?.source !== 'doc-nav' || e.data.type !== 'ready')
      return;
    if (nodeId) {
      try {
        frame.contentWindow.docNav.navigate({ nodeId });
      } catch (err) {}
    }
    reveal();
  };

  window.addEventListener('message', onMessage);
  const timeout = setTimeout(reveal, 1500);
}
