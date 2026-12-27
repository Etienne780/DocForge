import { buildStandardModal, openModal, closeModal, onModalClose, setModalCloseGuard, setModalSaveHandler } from '@core/ModalBuilder.js';
import { FILE_EXTENSION_PROJECT } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { buildDocument, buildPageDocument, buildPrintDocument } from '@core/htmlBuilder/HtmlBuilder.js';
import { getNodeType, NODE_TYPE } from '@data/NodeTypes.js';
import { ResolveProjectTheme, getDocThemes, getPresetDocThemes } from '@data/DocThemeManager.js';
import { exportProjectAsHTML, exportProjectAsPDF, exportProjectAsFile, exportProjectAsFolder, prepareExportProject, getExportUnits, getExportWarnings, buildExportUnitPdf, preloadExportAssets } from '@common/ExportHelper';
import { exportProgress } from '@core/ExportProgress.js';
import { removeLinksLostByFilter } from '@data/LinkManager.js';
import { escapeHTML, setIframeContent } from '@common/Common.js';
import { PdfPreview } from '@common/PdfPreview.js';
import { addCheckboxEventListener, applyTreeDepth, createLoadingOverlay, createLoadingStatus, setCheckBox } from '@common/UIUtils.js';
import { askChoice } from '@common/BaseModals.js';
import { getSaveDiskIcon, getPlusIcon, getFileTextIcon, getWarningIcon } from '@ui/Icon.js';
import {
  getExportProfiles, findExportProfile, addExportProfile, updateExportProfile, removeExportProfile,
  normalizeExportProfile, resolveExportProfileScope, resolveExportProfileTheme, normalizeExportOptions,
  getPdfMarginPreset, PDF_PAGE_SIZES, PDF_PAGE_BREAKS, PDF_MARGIN_PRESETS,
} from '@data/ExportProfileManager.js';
import { TagSelection } from '@common/TagSelection.js';
import { EntryPicker } from '@common/EntryPicker.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { ItemMenu } from '@common/ItemMenu.js';
import { isPlatformWeb } from '@core/Platform.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

const FORMAT = {
  PROJECT: 'project',
  HTML: 'html',
  PDF: 'pdf',
  FOLDER: 'folder',
};

const MARGIN_SIDES = ['top', 'right', 'bottom', 'left'];
const THEME_PROJECT = '';

/** Checkbox row of the settings. */
const _checkRow = (role, label) => `
  <div class="export-modal_check" data-check-row="${role}">
    <button type="button" class="checkbox-element checkbox-element--small" data-checkbox="false" data-role="${role}" aria-label="${label}"></button>
    <span>${label}</span>
  </div>`;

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
    this._lastProjectId = null;
    this._scope = { mode: 'project', excludedTabIds: new Set(), tabId: null, entry: null };
    this._resetSettings();
    this._previewPath = null;
    this._units = [];
    this._tabCleanups = [];
    this._buildController = null;
    this._previewTimer = null;
    this._profileId = null;
    this._theme = null;

    this.overlay = buildStandardModal(modalId, {
      title: t('exportModals.project.title'),
      bodyHTML: `
        <div class="export-modal">
          <div class="export-modal_settings">
            <div class="section-label form-section-label">${tx('project.profile')}</div>
            <div class="export-modal_profile-row">
              <div class="export-modal_profile-menu" data-role="profile"></div>
              <button type="button" class="icon-button icon-button--small" data-role="profile-save" title="${tx('project.profileSave')}" aria-label="${tx('project.profileSave')}"
                data-shortcut-label="SaveOpenProject" data-shortcut-context="docEditor" data-shortcut-target="title" data-shortcut-title="${tx('project.profileSave')}">${getSaveDiskIcon()}</button>
            </div>
            <span class="export-modal_hint export-modal_profile-changed hidden" data-role="profile-changed">${tx('project.profileChanged')}</span>

            <div class="section-label form-section-label">${tx('project.format')}</div>
            <select data-role="format">
              <option value="${FORMAT.PROJECT}">${tx('project.typeProject')}</option>
              <option value="${FORMAT.HTML}">${tx('project.typeHtml')}</option>
              <option value="${FORMAT.PDF}">${tx('project.typePdf')}</option>
              ${!isPlatformWeb() ? `<option value="${FORMAT.FOLDER}">${tx('project.typeFolder')}</option>` : ''}
            </select>

            <div class="section-label form-section-label">${tx('fileName')}</div>
            <input class="form-input" data-role="name" type="text" placeholder="${tx('namePlaceholder')}" spellcheck="false" />
            <span class="body-label text-error invisible" data-role="name-error">${tx('invalidName')}</span>

            <div data-role="theme-section">
              <div class="section-label form-section-label">${tx('project.theme')}</div>
              <div data-role="theme-select"></div>
            </div>

            <div data-role="scope-section">
              <div class="section-label form-section-label">${tx('project.scope')}</div>
              <div class="segmented segmented--fill" role="radiogroup">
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

            <div data-role="split-section">
              <div class="section-label form-section-label">${tx('project.split')}</div>
              <div class="segmented segmented--fill" role="radiogroup">
                <button type="button" class="segmented__button" data-split="single" role="radio">${tx('project.splitSingle')}</button>
                <button type="button" class="segmented__button" data-split="perTab" role="radio">${tx('project.splitPerTab')}</button>
                <button type="button" class="segmented__button" data-split="perEntry" role="radio">${tx('project.splitPerEntry')}</button>
              </div>
              <div class="export-modal_scope-panel" data-role="split-options">
                <span class="export-modal_hint">${tx('project.splitZipHint')}</span>
                <span class="export-modal_hint" data-role="pdf-links-hint">${tx('project.pdfLinksHint')}</span>
                ${_checkRow('index', tx('project.includeIndex'))}
              </div>
            </div>

            <div data-role="pdf-section">
              <div class="section-label form-section-label">${tx('project.pdfPage')}</div>
              <div class="export-modal_pdf-row">
                <select data-role="page-size" aria-label="${tx('project.pageSize')}">
                  ${PDF_PAGE_SIZES.map(size => `<option value="${size}">${size}</option>`).join('')}
                </select>
                <div class="segmented" role="radiogroup" aria-label="${tx('project.orientation')}">
                  <button type="button" class="segmented__button" data-orientation="portrait" role="radio">${tx('project.portrait')}</button>
                  <button type="button" class="segmented__button" data-orientation="landscape" role="radio">${tx('project.landscape')}</button>
                </div>
              </div>
              <div data-role="pdf-desktop">
                <div class="export-modal_pdf-row">
                  <span class="export-modal_hint">${tx('project.margins')}</span>
                  <select data-role="margins" aria-label="${tx('project.margins')}">
                    ${['narrow', 'normal', 'wide', 'custom'].map(name => `<option value="${name}">${tx(`project.margins${name[0].toUpperCase()}${name.slice(1)}`)}</option>`).join('')}
                  </select>
                </div>
                <div class="export-modal_margins hidden" data-role="custom-margins">
                  ${MARGIN_SIDES.map(side => `
                    <label class="export-modal_margin">
                      <span class="export-modal_hint">${tx(`project.margin${side[0].toUpperCase()}${side.slice(1)}`)}</span>
                      <input class="form-input" type="number" min="0" max="100" step="1" data-margin="${side}" />
                    </label>`).join('')}
                </div>
                ${_checkRow('pdf-header', tx('project.pdfHeader'))}
                ${_checkRow('pdf-footer', tx('project.pdfFooter'))}
                ${_checkRow('pdf-background', tx('project.pdfBackground'))}
                ${_checkRow('pdf-bookmarks', tx('project.pdfBookmarks'))}
                ${_checkRow('pdf-ref-pages', tx('project.pdfRefPages'))}
              </div>
              ${_checkRow('pdf-toc', tx('project.pdfToc'))}
              <div class="export-modal_pdf-row">
                <span class="export-modal_hint">${tx('project.pdfPageBreak')}</span>
                <select data-role="page-break" aria-label="${tx('project.pdfPageBreak')}">
                  ${PDF_PAGE_BREAKS.map(mode => `<option value="${mode}">${tx(`project.pdfPageBreak${mode[0].toUpperCase()}${mode.slice(1)}`)}</option>`).join('')}
                </select>
              </div>
              <span class="export-modal_hint" data-role="pdf-web-hint">${tx('project.pdfWebHint')}</span>
            </div>

            <div class="section-label form-section-label">${tx('project.tags')}</div>
            <div data-role="tags"></div>

            <div class="export-modal_warnings hidden" data-role="warnings">
              <div class="section-label form-section-label">${tx('project.warnings')}</div>
              <ul class="export-modal_warning-list" data-role="warning-list"></ul>
            </div>
          </div>
          <div class="export-modal_preview" data-role="preview">
            <div class="export-modal_preview-bar hidden" data-role="preview-bar">
              <span class="export-modal_hint" data-role="file-count"></span>
              <div class="export-modal_file-select" data-role="file-select"></div>
            </div>
            <div class="export-modal_overview hidden" data-role="overview"></div>
            <p class="export-modal_message hidden" data-role="message"></p>
          </div>
        </div>`,
      footerHTML: `<button type="button" class="export-modal_warning-badge hidden" data-role="warning-badge"></button>`,
      primaryLabel: t('exportModals.export'),
      wide: 'xxl',
      onPrimary: () => this._export(),
    });

    const q = role => this.overlay.querySelector(`[data-role="${role}"]`);
    this._formatSelect = q('format');
    this._nameInput = q('name');
    this._nameError = q('name-error');
    this._scopeSection = q('scope-section');
    this._splitSection = q('split-section');
    this._splitOptions = q('split-options');
    this._indexBox = q('index');
    this._previewBar = q('preview-bar');
    this._fileCount = q('file-count');
    this._tabsList = q('tabs');
    this._overview = q('overview');
    this._message = q('message');
    this._warnings = q('warnings');
    this._warningList = q('warning-list');
    // always visible in the footer: scrolls to the list at the end of the settings
    this._warningBadge = q('warning-badge');
    this._warningBadge.addEventListener('click', () => this._warnings.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    this._exportButton = this.overlay.querySelector('[data-modal-primary]');
    this._profileSaveButton = q('profile-save');
    this._profileChanged = q('profile-changed');
    this._themeSection = q('theme-section');
    this._pdfSection = q('pdf-section');
    this._pageSizeSelect = q('page-size');
    this._marginsSelect = q('margins');
    this._customMarginsRow = q('custom-margins');

    // created directly: bodyHTML is sanitized, which strips <iframe>
    const preview = q('preview');
    this._frame = document.createElement('iframe');
    this._frame.className = 'export-modal_frame';
    this._previewBar.after(this._frame);
    // desktop PDF: the real export output
    this._pdfPreview = new PdfPreview(preview);
    this._pdfPreview.element.classList.add('export-modal_pdf-preview', 'hidden');
    this._pdfPrint = null;
    // print layouts of the current content, reused when only page options change
    this._layoutCache = new Map();
    this._layoutCacheKey = null;
    // links to other files of the export switch the previewed file
    this._frame.addEventListener('load', () => {
      this._frame.classList.remove('export-modal_frame--stale');
      this._frame.contentDocument?.addEventListener('click', event => this._onPreviewClick(event));
    });
    this._loading = createLoadingOverlay(preview, { label: t('exportModals.project.building') });
    // the first print is shown while the page numbers are filled in
    this._pdfStatus = createLoadingStatus(preview);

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
    this._fileSelect = new SearchSelect(q('file-select'), {
      getOptions: () => this._units.map(unit => ({ value: unit.path, label: unit.path })),
      onChange: path => {
        this._previewPath = path;
        this._previewHash = null;
        this._updatePreview();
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
    this._nameInput.addEventListener('input', () => {
      this._validateName();
      this._renderProfileState();
    });
    this._bindProfileEvents(q);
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
    this.overlay.querySelectorAll('[data-split]').forEach(button => {
      button.addEventListener('click', () => {
        this._split = button.dataset.split;
        this._renderScope();
        this._schedulePreview();
      });
    });
    addCheckboxEventListener(this._indexBox, checked => {
      this._includeIndex = checked;
      this._renderProfileState();
    });
    this._bindPdfEvents(q);
    // the whole row toggles
    this.overlay.querySelectorAll('[data-check-row]').forEach(row => {
      row.addEventListener('click', event => {
        if (!event.target.closest('.checkbox-element'))
          row.querySelector('.checkbox-element').click();
      });
    });

    onModalClose(this.overlay, () => {
      this._stopPreview();
      this._pdfPreview.clear();
      this._layoutCache.clear();
      this._layoutCacheKey = null;
      this._profileMenu.close();
    });
    setModalCloseGuard(this.overlay, () => this._confirmProfileChanges(true));
    // save shortcut: the profile, without one a new profile
    setModalSaveHandler(this.overlay, () => {
      if (this._profileId)
        this._saveProfile();
      else
        this._createProfile();
    });
  }

  open(project) {
    if (!project) {
      eventBus.emit('toast:show', { message: t('exportModals.project.notFound'), type: 'error' });
      return;
    }

    this._project = project;
    // settings stay between openings, but not across projects
    if (project.id !== this._lastProjectId) {
      this._lastProjectId = project.id;
      // the preview of the last project is hidden until the new one is loaded
      this._frame.classList.add('export-modal_frame--stale');
      this._pdfPreview.clear();
      this._resetSettings();
      setCheckBox(this._indexBox, this._includeIndex);
    }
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
    this._previewPath = null;
    this._previewHash = null;
    this._tabSelect.setValue(this._scope.tabId);
    this._entryPicker.setValue(this._scope.entry);
    this._renderTabs();
    this._renderScope();
    this._tagSelection.setValue(session.get('previewTagFilter')?.tags ?? null);
    this._theme = null;
    this._themeSelect.setValue(THEME_PROJECT);
    this._renderPdfOptions();
    this._profileId = null;
    this._renderProfiles();

    openModal(this.overlay);
    this._updatePreview();
  }

  // ─── Settings ─────────────────────────────────────────────────────────────

  /** Defaults of the settings kept between openings. */
  _resetSettings() {
    this._format = FORMAT.PROJECT;
    this._split = 'single';
    this._includeIndex = false;
    this._pdf = normalizeExportOptions(null);
    this._customMargins = false;
  }

  _validateName() {
    const valid = Boolean(this._nameInput.value.trim());
    this._nameError.classList.toggle('invisible', valid);
    return valid;
  }

  /** HTML and PDF: scope, split, theme. */
  _isDocFormat() {
    return this._format === FORMAT.HTML || this._format === FORMAT.PDF;
  }

  _renderScope() {
    const isDoc = this._isDocFormat();
    const isPdf = this._format === FORMAT.PDF;
    this._scopeSection.classList.toggle('hidden', !isDoc);
    this._themeSection.classList.toggle('hidden', !isDoc);
    this._pdfSection.classList.toggle('hidden', !isPdf);
    this.overlay.querySelectorAll('[data-scope]').forEach(button => {
      const active = button.dataset.scope === this._scope.mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    this.overlay.querySelectorAll('[data-scope-panel]').forEach(panel => {
      panel.classList.toggle('hidden', panel.dataset.scopePanel !== this._scope.mode);
    });

    // the browser prints one document
    this._splitSection.classList.toggle('hidden', !isDoc || this._scope.mode === 'entry' || (isPdf && isPlatformWeb()));
    this.overlay.querySelectorAll('[data-split]').forEach(button => {
      const active = button.dataset.split === this._split;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    this._splitOptions.classList.toggle('hidden', this._split === 'single');
    this.overlay.querySelector('[data-check-row="index"]').classList.toggle('hidden', isPdf);
    this.overlay.querySelector('[data-role="pdf-links-hint"]').classList.toggle('hidden', !isPdf);
  }

  /** Checked tabs are exported (scope "project"). */
  _renderTabs() {
    this._tabCleanups.forEach(cleanup => cleanup());
    this._tabCleanups = [];

    this._tabsList.innerHTML = (this._project?.tabs ?? []).map(tab => `
      <div class="export-modal_tab" data-row>
        <button type="button" class="checkbox-element checkbox-element--small${this._scope.excludedTabIds.has(tab.id) ? '' : ' checked'}" data-checkbox="${!this._scope.excludedTabIds.has(tab.id)}" data-tab-id="${escapeHTML(tab.id)}" aria-label="${escapeHTML(tab.name)}"></button>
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
    if (!this._isDocFormat())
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
    if (!this._isDocFormat())
      return null;
    if (this._scope.mode === 'tab' && !this._scope.tabId)
      return t('exportModals.project.chooseTab');
    if (this._scope.mode === 'entry' && !this._scope.entry?.nodeId)
      return t('exportModals.project.chooseEntry');
    return null;
  }

  /** HTML of one entry: only its page. */
  _isSinglePage() {
    return this._isDocFormat() && this._scope.mode === 'entry';
  }

  /** @returns {string|null} why the prepared project can't be exported */
  _getExportProblem(project) {
    if (!this._isDocFormat())
      return null;
    if (!project.tabs.some(tab => tab.nodes.length))
      return t('exportModals.project.nothing');
    if (this._isSinglePage() && getNodeType(project.tabs[0].nodes[0]) === NODE_TYPE.FOLDER)
      return t('exportModals.project.folderNoPage');
    return null;
  }

  _getExportProject() {
    const project = prepareExportProject(this._project, { tags: this._tagSelection.getValue(), scope: this._getScope() });
    if (!this._isDocFormat() || !this._theme)
      return project;
    // the chosen theme instead of the project's
    return { ...project, settings: { ...project.settings, currentThemeId: this._theme.id, isThemePreset: this._theme.isPreset } };
  }

  // ─── Theme and PDF options ────────────────────────────────────────────────

  _bindPdfEvents(q) {
    this._themeSelect = new SearchSelect(q('theme-select'), {
      getOptions: () => {
        const own = ResolveProjectTheme(this._project ?? {});
        const option = (theme, isPreset) => ({
          value: `${isPreset ? 'preset' : 'own'}:${theme.id}`,
          label: theme.name,
          group: isPreset ? t('exportModals.project.themesBuiltIn') : t('exportModals.project.themesProject'),
        });
        return [
          { value: THEME_PROJECT, label: t('exportModals.project.themeOfProject', { name: own?.name ?? '' }) },
          ...getDocThemes(this._project).map(theme => option(theme, false)),
          ...getPresetDocThemes().map(theme => option(theme, true)),
        ];
      },
      onChange: value => {
        const [kind, ...id] = (value ?? '').split(':');
        this._theme = value ? { id: id.join(':'), isPreset: kind === 'preset' } : null;
        this._schedulePreview();
      },
    });

    this._pageSizeSelect.addEventListener('change', () => {
      this._pdf.pageSize = this._pageSizeSelect.value;
      this._schedulePreview();
    });
    this.overlay.querySelectorAll('[data-orientation]').forEach(button => {
      button.addEventListener('click', () => {
        this._pdf.landscape = button.dataset.orientation === 'landscape';
        this._renderPdfOptions();
        this._schedulePreview();
      });
    });
    this._marginsSelect.addEventListener('change', () => {
      const preset = PDF_MARGIN_PRESETS[this._marginsSelect.value];
      this._customMargins = !preset;
      if (preset)
        this._pdf.margins = { ...preset };
      this._renderPdfOptions();
      this._schedulePreview();
    });
    this.overlay.querySelectorAll('[data-margin]').forEach(input => {
      input.addEventListener('input', () => {
        this._pdf = normalizeExportOptions({ ...this._pdf, margins: { ...this._pdf.margins, [input.dataset.margin]: input.value } });
        this._schedulePreview();
      });
    });

    this._pageBreakSelect = q('page-break');
    this._pageBreakSelect.addEventListener('change', () => {
      this._pdf.pageBreak = this._pageBreakSelect.value;
      this._schedulePreview();
    });

    const flags = { 'pdf-header': 'header', 'pdf-footer': 'footer', 'pdf-background': 'printBackground', 'pdf-toc': 'toc',
      'pdf-bookmarks': 'bookmarks', 'pdf-ref-pages': 'refPages' };
    this._pdfBoxes = {};
    for (const [role, key] of Object.entries(flags)) {
      this._pdfBoxes[key] = q(role);
      addCheckboxEventListener(this._pdfBoxes[key], checked => {
        this._pdf[key] = checked;
        this._schedulePreview();
      });
    }

    // the browser's print dialog has its own margins, header / footer and background setting
    q('pdf-desktop').classList.toggle('hidden', isPlatformWeb());
    q('pdf-web-hint').classList.toggle('hidden', !isPlatformWeb());
  }

  _renderPdfOptions() {
    this._pageSizeSelect.value = this._pdf.pageSize;
    this._pageBreakSelect.value = this._pdf.pageBreak;
    this.overlay.querySelectorAll('[data-orientation]').forEach(button => {
      const active = (button.dataset.orientation === 'landscape') === this._pdf.landscape;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    const preset = getPdfMarginPreset(this._pdf.margins);
    this._marginsSelect.value = this._customMargins ? 'custom' : preset;
    this._customMarginsRow.classList.toggle('hidden', this._marginsSelect.value !== 'custom');
    this.overlay.querySelectorAll('[data-margin]').forEach(input => {
      input.value = String(this._pdf.margins[input.dataset.margin]);
    });
    for (const [key, box] of Object.entries(this._pdfBoxes))
      setCheckBox(box, this._pdf[key]);
  }

  /** Options of buildPrintDocument for the preview and the export. */
  _getPrintOptions() {
    return { ...this._pdf, tocTitle: t('common.export.tocTitle') };
  }

  // ─── Profiles ─────────────────────────────────────────────────────────────

  _bindProfileEvents(q) {
    const formatLabels = {
      [FORMAT.PROJECT]: FILE_EXTENSION_PROJECT,
      [FORMAT.HTML]: 'HTML',
      [FORMAT.PDF]: 'PDF',
      [FORMAT.FOLDER]: t('exportModals.project.typeFolder'),
    };
    this._profileMenu = new ItemMenu(q('profile'), {
      header: t('exportModals.project.profiles'),
      iconHTML: getFileTextIcon(),
      noneLabel: t('exportModals.project.profileNone'),
      getItems: () => getExportProfiles(this._project).map(profile => ({
        id: profile.id,
        name: profile.name,
        meta: formatLabels[profile.format],
      })),
      getCurrentId: () => this._profileId,
      getLabel: item => !item
        ? t('exportModals.project.profileNone')
        : this._isProfileChanged() ? `${item.name} *` : item.name,
      onSelect: id => this._selectProfile(id),
      onRename: (id, name) => {
        updateExportProfile(this._project, id, { name });
        this._profileMenu.render();
      },
      onDuplicate: id => {
        const profile = findExportProfile(this._project, id);
        addExportProfile(this._project, {
          ...profile,
          id: null,
          name: this._uniqueProfileName(t('exportModals.project.profileCopyName', { name: profile.name })),
        });
        this._profileMenu.render();
      },
      onDelete: id => this._deleteProfile(id),
      footer: [
        { id: 'new', label: t('exportModals.project.profileNew'), iconHTML: getPlusIcon(), onClick: () => this._createProfile() },
      ],
    });
    this._profileSaveButton.addEventListener('click', () => this._saveProfile());
  }

  async _selectProfile(id) {
    const profile = findExportProfile(this._project, id);
    // switching to another profile replaces the settings
    if (profile && !(await this._confirmProfileChanges(true)))
      return;
    this._profileId = profile?.id ?? null;
    if (profile)
      this._applyProfile(profile);
    else
      this._renderProfileState();
  }

  /** The dialog's settings in the shape of a profile (without id and name). */
  _getSettings() {
    const scope = this._scope.mode === 'tab'
      ? { mode: 'tab', tabId: this._scope.tabId }
      : this._scope.mode === 'entry'
        ? { mode: 'entry', tabId: this._scope.entry?.tabId ?? null, nodeId: this._scope.entry?.nodeId ?? null }
        : { mode: 'project', excludedTabIds: [...this._scope.excludedTabIds] };
    return {
      fileName: this._nameInput.value.trim(),
      format: this._format,
      tags: this._tagSelection.getValue(),
      theme: this._theme,
      scope,
      split: this._split,
      options: { ...this._pdf, includeIndex: this._includeIndex },
    };
  }

  _applyProfile(profile) {
    this._format = profile.format;
    this._formatSelect.value = profile.format;
    // folder export only exists on desktop
    if (this._formatSelect.value !== profile.format)
      this._format = this._formatSelect.value = FORMAT.PROJECT;

    if (profile.fileName)
      this._nameInput.value = profile.fileName;
    this._validateName();

    const scope = resolveExportProfileScope(this._project, profile.scope);
    this._scope.mode = scope.mode;
    this._scope.excludedTabIds = new Set(scope.mode === 'project' ? scope.excludedTabIds : []);
    if (scope.mode !== 'project')
      this._scope.tabId = scope.tabId;
    if (scope.mode === 'entry')
      this._scope.entry = { tabId: scope.tabId, nodeId: scope.nodeId };
    this._tabSelect.setValue(this._scope.tabId);
    this._entryPicker.setValue(this._scope.entry);
    this._renderTabs();

    this._split = profile.split;
    setCheckBox(this._indexBox, profile.options.includeIndex);
    this._includeIndex = profile.options.includeIndex;
    this._pdf = normalizeExportOptions(profile.options);
    this._customMargins = false;
    this._renderPdfOptions();
    this._theme = resolveExportProfileTheme(this._project, profile.theme);
    this._themeSelect.setValue(this._theme ? `${this._theme.isPreset ? 'preset' : 'own'}:${this._theme.id}` : THEME_PROJECT);
    this._tagSelection.setValue(profile.tags);
    this._previewPath = null;
    this._renderScope();
    this._renderProfileState();
    this._updatePreview();
  }

  _renderProfiles() {
    if (!findExportProfile(this._project, this._profileId))
      this._profileId = null;
    this._renderProfileState();
  }

  /** Changed marker (hint, '*' after the name, highlighted save button). */
  _renderProfileState() {
    const changed = this._isProfileChanged();
    this._profileChanged.classList.toggle('hidden', !changed);
    this._profileSaveButton.disabled = !changed;
    this._profileSaveButton.classList.toggle('icon-button--active', changed);
    this._profileMenu.render();
  }

  _isProfileChanged() {
    const profile = findExportProfile(this._project, this._profileId);
    return Boolean(profile) && !_sameSettings(profile, this._getSettings());
  }

  _saveProfile() {
    if (!this._isProfileChanged())
      return;
    updateExportProfile(this._project, this._profileId, this._getSettings());
    this._renderProfiles();
  }

  /**
   * Asks what happens to unsaved profile changes before the dialog closes.
   * @param {boolean} canStay - offers Cancel (keep the dialog open)
   * @returns {Promise<boolean>} may close
   */
  async _confirmProfileChanges(canStay) {
    if (!this._isProfileChanged())
      return true;
    const profile = findExportProfile(this._project, this._profileId);
    const choice = await askChoice({
      title: t('exportModals.project.profileUnsavedTitle'),
      message: t('exportModals.project.profileUnsavedMessage', { name: profile.name }),
      choices: [
        ...(canStay ? [{ id: 'cancel', label: t('common.cancel') }] : []),
        { id: 'discard', label: t('exportModals.project.profileDiscard') },
        { id: 'save', label: t('common.save'), style: 'primary' },
      ],
      cancelId: canStay ? 'cancel' : 'discard',
    });
    if (choice === 'save')
      this._saveProfile();
    return choice !== 'cancel';
  }

  /** New profile from the current settings, selected and renamed right away. */
  _createProfile() {
    const name = this._uniqueProfileName(t('exportModals.project.profileNewName'));
    const profile = addExportProfile(this._project, { ...this._getSettings(), id: null, name });
    this._profileId = profile.id;
    this._renderProfiles();
    this._profileMenu.startRename(profile.id);
  }

  /** "Name", else "Name 2", "Name 3", ... */
  _uniqueProfileName(base) {
    const names = new Set(getExportProfiles(this._project).map(profile => profile.name));
    let name = base;
    for (let i = 2; names.has(name); i++)
      name = `${base} ${i}`;
    return name;
  }

  async _deleteProfile(id) {
    const profile = findExportProfile(this._project, id);
    if (!profile)
      return;
    const choice = await askChoice({
      title: t('exportModals.project.profileDelete'),
      message: t('exportModals.project.profileDeleteMessage', { name: profile.name }),
      choices: [
        { id: 'cancel', label: t('common.cancel') },
        { id: 'delete', label: t('common.delete'), style: 'danger' },
      ],
    });
    if (choice !== 'delete')
      return;
    removeExportProfile(this._project, profile.id);
    if (this._profileId === profile.id)
      this._profileId = null;
    this._renderProfiles();
  }

  // ─── Preview ──────────────────────────────────────────────────────────────

  _schedulePreview() {
    this._renderProfileState();
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => this._updatePreview(), PREVIEW_DELAY);
  }

  _stopPreview() {
    clearTimeout(this._previewTimer);
    this._buildController?.abort();
    this._buildController = null;
    this._loading.hide();
    this._loading.setLabel(t('exportModals.project.building'));
    this._pdfStatus.hide();
  }

  _showMessage(text) {
    this._message.textContent = text;
    this._message.classList.toggle('hidden', !text);
  }

  async _updatePreview() {
    this._stopPreview();
    const isDoc = this._isDocFormat();
    const isPdf = this._format === FORMAT.PDF;
    const realPdf = isPdf && !isPlatformWeb();
    this._frame.classList.toggle('hidden', !isDoc || realPdf);
    this._pdfPreview.element.classList.toggle('hidden', !realPdf);
    this._overview.classList.toggle('hidden', isDoc);
    this._previewBar.classList.add('hidden');
    this._renderWarnings([]);

    const scopeError = this._getScopeError();
    const project = scopeError ? null : this._getExportProject();
    const problem = scopeError ?? this._getExportProblem(project);
    this._exportButton.disabled = Boolean(problem);

    if (problem || !project.tabs.some(tab => tab.nodes.length)) {
      this._frame.classList.add('hidden');
      this._pdfPreview.element.classList.add('hidden');
      this._overview.classList.add('hidden');
      this._showMessage(problem ?? t('exportModals.project.nothing'));
      return;
    }
    this._showMessage('');

    if (!isDoc) {
      this._renderOverview(project);
      this._renderWarnings(getExportWarnings(this._project, project, { tags: this._tagSelection.getValue() }));
      return;
    }

    const controller = new AbortController();
    this._buildController = controller;
    const isStale = () => controller.signal.aborted;
    this._loading.show();

    const unit = this._choosePreviewUnit(project);
    this._renderWarnings(getExportWarnings(this._project, project, {
      tags: this._tagSelection.getValue(),
      scope: this._getScope(),
      units: this._units,
      pdf: this._format === FORMAT.PDF,
    }));
    const singlePage = unit.singlePage;
    // target of a clicked link to another file
    const hash = this._previewHash;
    this._previewHash = null;
    if (realPdf) {
      await this._updatePdfPreview(project, unit, controller.signal);
      return;
    }

    let result;
    try {
      // images right away instead of placeholders
      await preloadExportAssets(unit.project, { signal: controller.signal });
      const theme = ResolveProjectTheme(project);
      if (isPdf) {
        result = await buildPrintDocument(unit.project, theme, {
          ...this._getPrintOptions(), tocPages: false, refPages: false, singlePage, signal: controller.signal,
        });
      } else {
        const build = singlePage ? buildPageDocument : buildDocument;
        result = await build(unit.project, theme, { signal: controller.signal });
      }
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

    if (singlePage || isPdf) {
      this._frame.addEventListener('load', () => {
        if (isStale())
          return;
        if (hash)
          this._frame.contentWindow.location.hash = hash;
        this._loading.hide();
      }, { once: true });
    } else {
      _navigateToNode(this._frame, hash ?? session.get('activeNodeId'), isStale, () => this._loading.hide());
    }
    setIframeContent(this._frame, result.doc);
  }

  /** Print layouts of the content the settings give (scope, tags, theme, split); see buildExportUnitPrintHtml. */
  _getLayoutCache() {
    const key = JSON.stringify([this._getScope(), this._tagSelection.getValue(), this._theme, this._split]);
    if (key !== this._layoutCacheKey) {
      this._layoutCacheKey = key;
      this._layoutCache.clear();
    }
    return this._layoutCache;
  }

  /**
   * Desktop PDF: prints the file like the export and shows its pages. The first print (TOC without page
   * numbers) is shown already, the final one replaces it.
   */
  async _updatePdfPreview(project, unit, signal) {
    const percent = fraction => Math.round(fraction * 100);
    let firstShown = null;
    let lastFraction = 0;
    const onProgress = fraction => {
      lastFraction = fraction;
      if (signal.aborted)
        return;
      if (firstShown)
        this._pdfStatus.setLabel(t('exportModals.project.pdfPageNumbers', { percent: percent(fraction) }));
      else
        this._loading.setLabel(t('exportModals.project.buildingPercent', { percent: percent(fraction) }));
    };
    const onFirstPass = data => {
      this._pdfStatus.setLabel(t('exportModals.project.pdfPageNumbers', { percent: percent(lastFraction) }));
      firstShown = this._pdfPreview.show(data, { signal }).then(() => {
        if (signal.aborted)
          return;
        this._loading.hide();
        this._pdfStatus.show();
      });
    };

    // one print at a time: the aborted previous one is cancelled in main, wait for its end
    const previous = this._pdfPrint;
    const print = (async () => {
      await previous?.catch(() => {});
      signal.throwIfAborted();
      return buildExportUnitPdf(unit, ResolveProjectTheme(project), {
        pdf: this._pdf,
        tocTitle: t('common.export.tocTitle'),
        headerText: this._pdf.header ? project.name ?? '' : null,
        signal,
        onProgress,
        onFirstPass,
        layoutCache: this._getLayoutCache(),
      });
    })();
    this._pdfPrint = print;

    try {
      const result = await print;
      await firstShown?.catch(() => {});
      if (!result.data) {
        this._showPreviewError(result.msg);
        return;
      }
      await this._pdfPreview.show(result.data, { signal });
    } catch (err) {
      if (err?.name !== 'AbortError' && !signal.aborted)
        this._showPreviewError(err?.message ?? err);
      return;
    }
    if (!signal.aborted) {
      this._loading.hide();
      this._pdfStatus.hide();
    }
  }

  /** The file shown in the preview: the chosen one, else the one with the active entry. */
  _choosePreviewUnit(project) {
    const isPdf = this._format === FORMAT.PDF;
    const split = isPdf && isPlatformWeb() ? 'single' : this._split;
    this._units = getExportUnits(project, { split, singlePage: this._isSinglePage(), extension: isPdf ? 'pdf' : 'html', sourceProject: this._project });
    const nodeId = session.get('activeNodeId');
    // a page file holds the subtree of its entry: its own file first
    const unit = this._units.find(unit => unit.path === this._previewPath)
      ?? this._units.find(unit => unit.singlePage && unit.project.tabs[0].nodes[0].id === nodeId)
      ?? this._units.find(unit => _containsNode(unit.project, nodeId))
      ?? this._units[0];

    const several = this._units.length > 1;
    this._previewBar.classList.toggle('hidden', !several);
    this._fileCount.textContent = t('exportModals.project.fileCount', { count: this._units.length });
    this._fileSelect.setValue(unit.path);
    return unit;
  }

  _onPreviewClick(event) {
    const ref = event.target.closest?.('a[data-ref-file]');
    if (!ref)
      return;
    event.preventDefault();
    this._previewPath = ref.dataset.refFile;
    this._previewHash = ref.dataset.refHash;
    this._updatePreview();
  }

  _renderWarnings(warnings) {
    this._warnings.classList.toggle('hidden', !warnings.length);
    this._warningBadge.classList.toggle('hidden', !warnings.length);
    this._warningBadge.innerHTML = `${getWarningIcon()}<span>${escapeHTML(t('exportModals.project.warningCount', { count: warnings.length }))}</span>`;
    this._warningList.innerHTML = warnings.map(warning => `<li>${escapeHTML(warning)}</li>`).join('');
  }

  _showPreviewError(message) {
    this._loading.hide();
    this._pdfStatus.hide();
    this._frame.classList.add('hidden');
    this._pdfPreview.element.classList.add('hidden');
    this._showMessage(t('exportModals.project.previewFailed', { message }));
  }

  /** Tabs and entries that are exported (project / folder). */
  _renderOverview(project) {
    let count = 0;
    const list = (nodes, depth = 0) => `<ul class="export-modal_tree">${nodes.map(node => {
      count++;
      return `<li><span class="export-modal_entry" data-depth="${depth}">${escapeHTML(node.name)}</span>${node.children?.length ? list(node.children, depth + 1) : ''}</li>`;
    }).join('')}</ul>`;

    const tabs = project.tabs.map(tab => `
      <div class="export-modal_overview-tab">
        <span class="export-modal_overview-tab-name">${escapeHTML(tab.name)}</span>
        ${tab.nodes.length ? list(tab.nodes) : ''}
      </div>`).join('');

    this._overview.innerHTML = `
      <p class="export-modal_hint">${tx('project.overviewCount', { count })}</p>
      ${tabs}`;
    applyTreeDepth(this._overview);
  }

  // ─── Export ───────────────────────────────────────────────────────────────

  async _export() {
    if (!this._validateName() || this._getScopeError() || !this._project)
      return;

    // one export at a time (it runs on after the dialog closed)
    if (exportProgress.isRunning()) {
      eventBus.emit('toast:show', { message: t('exportModals.project.exportRunning'), type: 'error' });
      return;
    }

    let project = this._getExportProject();
    if (this._getExportProblem(project))
      return;
    const name = this._nameInput.value;
    // HTML / PDF handle them per file (exportLinks)
    if (!this._isDocFormat())
      project = removeLinksLostByFilter(project, this._project);
    await this._confirmProfileChanges(false);

    // after the save dialog the dialog closes, the export goes on in the background (Titlebar ring)
    let job = null;
    const begin = () => {
      closeModal(this.overlay);
      job = exportProgress.start(`${this._formatSelect.selectedOptions[0]?.textContent ?? ''} · ${name}`);
      return job;
    };
    this._exportButton.disabled = true;
    try {
      const options = {
        singlePage: this._isSinglePage(), split: this._split, includeIndex: this._includeIndex, sourceProject: this._project,
        pdf: this._pdf, tocTitle: t('common.export.tocTitle'), begin,
      };
      await _exportProject(project, name, this._format, options);
    } finally {
      job?.finish();
      this._exportButton.disabled = false;
    }
  }
}

/**
 * @param {Object} options - of the export functions, with begin (ExportHelper ExportBegin)
 * @returns {Promise<boolean>} exported (false when cancelled or failed)
 */
async function _exportProject(project, name, format, options = {}) {
  const exporters = {
    [FORMAT.PROJECT]: () => exportProjectAsFile(project, name, { begin: options.begin }),
    [FORMAT.HTML]: () => exportProjectAsHTML(project, name, options),
    [FORMAT.PDF]: () => exportProjectAsPDF(project, name, options),
    [FORMAT.FOLDER]: () => exportProjectAsFolder(project, name, { begin: options.begin }),
  };
  const result = exporters[format]
    ? await exporters[format]()
    : { success: false, message: t('exportModals.project.invalidType', { name: project.name, type: format }) };

  if (result.message !== 'UserAbort')
    eventBus.emit('toast:show', { message: result.message, type: result.success ? 'success' : 'error' });
  return result.success;
}

function _containsNode(project, nodeId) {
  const walk = nodes => (nodes ?? []).some(node => node.id === nodeId || walk(node.children));
  return Boolean(nodeId) && project.tabs.some(tab => walk(tab.nodes));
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

/** Same export settings (name and id don't count). */
function _sameSettings(profile, settings) {
  const normalize = value => JSON.stringify(normalizeExportProfile({ ...value, id: 'x', name: '' }));
  return normalize(profile) === normalize(settings);
}
