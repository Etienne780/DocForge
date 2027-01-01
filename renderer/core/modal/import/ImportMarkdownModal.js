import { buildStandardModal, openModal, closeModal, onModalClose, isModalOpen } from '@core/ModalBuilder.js';
import {
  FILE_EXTENSION_PROJECT, FILE_EXTENSION_PROJECT_CONFIG, MARKDOWN_EXTENSIONS, RECENT_PROJECT_SOURCE_TYPE_FILE,
} from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { isPlatformWeb } from '@core/Platform.js';
import { pickSourceFiles, pickSourceFolder, pickSavePath } from '@core/PlatformFiles.js';
import { getActiveTab, getOpenProject, openProjectInEditor } from '@data/ProjectManager.js';
import {
  addMarkdownImport, countMarkdownEntries, createLooseSource, createMarkdownProject, prepareMarkdownImport,
} from '@data/MarkdownImport.js';
import { addModalEnterAction, bindNameValidation } from '@common/BaseModals.js';
import { escapeHTML } from '@common/Common.js';
import { confirmProjectLimit, saveProject } from '@common/ProjectPersistence.js';
import { runWithLoading } from '@common/UIUtils.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js';
import { toFileNameSafe, validateName, VALIDATION_TYPE } from '@common/Validations.js';
import { getFileDropIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';
import { cancelImportSelector, showImportSection } from './ImportModalHelper.js';

const tm = (key, vars) => t(`importModals.markdownModal.${key}`, vars);
const tx = (key, vars) => escapeHTML(tm(key, vars));
const showError = message => eventBus.emit('toast:show', { message, type: 'error' });

const modalId = 'application-import_markdown-modal';
const nameInputId = `${modalId}-name`;
const targetSelectId = `${modalId}-target`;

const TARGET_NEW_TAB = 'newTab';
const TARGET_NEW_PROJECT = 'newProject';
const TARGET_TAB_PREFIX = 'tab:';

const MAX_MISSING_SHOWN = 8;

/**
 * Markdown files / a folder as entries (@data/MarkdownImport.js): pick -> preview with the target -> import.
 * Event `show:modal:importMarkdown` { folder?: { name, path, list }, files?: (SourceFile & { absolutePath })[] }:
 * with one of them the pick is skipped.
 */
export function buildImportMarkdownModal() {
  // cancel: ends the running task, null if none runs
  const state = { source: null, plan: null, cancel: null };

  const row = (label, attr) => `
          <div class="row">
            <span class="text-muted">${tx(label)}</span>
            <span class="form-tag form--accent" data-${attr}>-</span>
          </div>`;
  const pickButton = (label, attr) => `
          <button class="button button--dashed project-import-button" data-${attr}>
            <span>
              ${getFileDropIcon(16)}
              ${label}
            </span>
          </button>`;

  const modal = buildStandardModal(modalId, {
    title: tm('title'),
    bodyHTML: `
      <div class="form-group" data-section="select">
        <div class="project-import-center-label">
          <span class="form-label no-select">${tx('from')}</span>
        </div>
        <div class="form-top-row flex-end">
          ${pickButton(tx('selectFiles'), 'action-import-file')}
          ${pickButton(escapeHTML(t('importModals.selectFolder')), 'action-import-folder')}
        </div>
      </div>

      <div class="project-import hidden" data-section="preview">
        <div class="form-tabel">
          ${row('source', 'import-source')}
          ${row('entries', 'import-entries')}
          ${row('assets', 'import-assets')}
          ${row('links', 'import-links')}
        </div>
        <div class="form-group form-group--spaced hidden" data-import-missing>
          <span class="body-label asset-import-warning">${tx('missing')}</span>
          <ul class="asset-import-warning__list" data-import-missing-list></ul>
        </div>
        <div class="form-group form-group--spaced">
          <label class="form-label" for="${targetSelectId}">${tx('target')}</label>
          <select id="${targetSelectId}"></select>
        </div>
        <div class="form-group form-group--spaced" data-import-name-group>
          <label class="form-label" for="${nameInputId}"></label>
          <input type="text" class="form-input" id="${nameInputId}" autocomplete="off">
          <span class="body-label text-error invisible" data-error-msg></span>
        </div>
      </div>`,
    footerHTML: `
      <button class="button button--secondary hidden" data-action-cancel-import>${escapeHTML(t('importModals.back'))}</button>`,
    primaryLabel: t('importModals.import'),
    wide: 'm',
    onPrimary: () => runImport(),
  });

  const content = modal.querySelector('.modal') ?? modal;
  const targetSelect = modal.querySelector(`[id="${targetSelectId}"]`);
  const nameInput = modal.querySelector(`[id="${nameInputId}"]`);
  const nameGroup = modal.querySelector('[data-import-name-group]');
  const isNewProject = () => targetSelect.value === TARGET_NEW_PROJECT;
  const checkName = bindNameValidation(nameInput, modal.querySelector('[data-error-msg]'),
    name => validateName(isNewProject() ? VALIDATION_TYPE.PROJECT : VALIDATION_TYPE.TAB, name), { hideClass: 'invisible' });

  const reset = () => {
    state.cancel?.();
    state.source = null;
    state.plan = null;
    showImportSection(modal, 'select');
  };

  /** Runs `task` under a loading overlay. Its `isCanceled()` is true once the modal was closed.
   *  @returns {Promise<boolean>} false if canceled or another task runs */
  const runTask = async (label, task) => {
    if (state.cancel)
      return false;
    let canceled = false;
    const closed = new Promise(resolve => {
      state.cancel = () => {
        canceled = true;
        state.cancel = null;
        resolve();
      };
    });
    try {
      await runWithLoading(content, () => Promise.race([task(() => canceled), closed]), { label });
    } catch (error) {
      if (!canceled)
        showError(tm('failed', { error: error.message ?? error }));
    } finally {
      if (!canceled)
        state.cancel = null;
    }
    return !canceled;
  };

  /** @param {() => Promise<import('@data/MarkdownImport.js').MarkdownSource>} getSource */
  const loadSource = getSource => runTask(tm('reading'), async isCanceled => {
    const source = await getSource();
    if (isCanceled())
      return;
    if (source.isFolder && source.files.some(file => file.path === FILE_EXTENSION_PROJECT_CONFIG)) {
      showError(tm('isProject', { name: source.name }));
      return;
    }

    const plan = await prepareMarkdownImport(source);
    if (isCanceled())
      return;
    if (!plan.docs.length) {
      showError(tm('noMarkdown', { name: source.name }));
      return;
    }
    state.source = source;
    state.plan = plan;
    _renderPreview(modal, source, plan);
    _renderTargets(targetSelect, source);
    updateName();
    showImportSection(modal, 'preview');
  });

  const loadFolder = folder => loadSource(async () => ({
    name: folder.name, path: folder.path, isFolder: true, files: await folder.list(),
  }));

  const updateName = () => {
    const isProject = isNewProject();
    nameGroup.classList.toggle('hidden', targetSelect.value.startsWith(TARGET_TAB_PREFIX));
    nameGroup.querySelector('label').textContent = tm(isProject ? 'projectName' : 'tabName');
    const name = _getDefaultName(state);
    nameInput.value = isProject ? toFileNameSafe(name) : name;
    checkName();
  };

  const runImport = async () => {
    const { plan } = state;
    if (!plan || state.cancel)
      return;
    const needsName = !targetSelect.value.startsWith(TARGET_TAB_PREFIX);
    if (needsName && checkName()) {
      nameInput.focus();
      return;
    }

    const name = nameInput.value.trim();
    const isNew = isNewProject();
    const tabId = needsName ? null : targetSelect.value.slice(TARGET_TAB_PREFIX.length);
    await runTask(tm('importing'), async isCanceled => {
      const done = isNew
        ? await _importAsProject(name, state, isCanceled)
        : await _importIntoOpenProject(plan, { tabId, tabName: name, isCanceled });
      if (!done)
        return;
      closeModal(modal);
      done();
      eventBus.emit('toast:show', { message: tm('imported', { count: countMarkdownEntries(plan) }), type: 'success' });
    });
  };

  targetSelect.addEventListener('change', updateName);
  addModalEnterAction(modal, { targetId: nameInputId });
  modal.querySelector(cancelImportSelector).addEventListener('click', () => { if (!state.cancel) reset(); });
  modal.querySelector('[data-action-import-file]').addEventListener('click', async () => {
    const files = await pickSourceFiles(MARKDOWN_EXTENSIONS);
    if (files.length && isModalOpen(modal))
      loadSource(async () => createLooseSource(files));
  });
  modal.querySelector('[data-action-import-folder]').addEventListener('click', async () => {
    const folder = await pickSourceFolder();
    if (folder && isModalOpen(modal))
      loadFolder(folder);
  });
  onModalClose(modal, reset);

  eventBus.on('show:modal:importMarkdown', async ({ folder = null, files = null } = {}) => {
    reset();
    openModal(modal);
    if (!folder && !files?.length)
      return;
    const finished = await (folder ? loadFolder(folder) : loadSource(async () => createLooseSource(files)));
    // dropped: nothing to import, only the message stays
    if (finished && !state.plan)
      closeModal(modal);
  });

  return modal;
}

// ─── Preview ─────────────────────────────────────────────────────────────────

function _renderPreview(modal, source, plan) {
  const set = (attr, text) => {
    const element = modal.querySelector(`[data-import-${attr}]`);
    element.textContent = text;
    element.title = text;
  };
  set('source', source.path ?? source.name);
  set('entries', String(countMarkdownEntries(plan)));
  set('assets', String(plan.assets.length));
  set('links', String(plan.linkCount));

  const shown = plan.missing.slice(0, MAX_MISSING_SHOWN).map(path => `<li>${escapeHTML(path)}</li>`);
  if (plan.missing.length > MAX_MISSING_SHOWN)
    shown.push(`<li>${tx('more', { count: plan.missing.length - MAX_MISSING_SHOWN })}</li>`);
  modal.querySelector('[data-import-missing]').classList.toggle('hidden', !plan.missing.length);
  modal.querySelector('[data-import-missing-list]').innerHTML = shown.join('');
}

/** Open project (new tab or one of its tabs), new project. Folder: new tab, files: the active tab. */
function _renderTargets(select, source) {
  const project = getOpenProject();
  const options = [];
  if (project) {
    options.push([TARGET_NEW_TAB, tm('newTab', { project: project.name })]);
    project.tabs.forEach(tab => options.push([TARGET_TAB_PREFIX + tab.id, tm('existingTab', { project: project.name, tab: tab.name })]));
  }
  options.push([TARGET_NEW_PROJECT, tm('newProject')]);

  select.innerHTML = options.map(([value, label]) => `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`).join('');
  const activeTab = project && !source.isFolder ? getActiveTab() : null;
  select.value = activeTab ? TARGET_TAB_PREFIX + activeTab.id : options[0][0];
}

function _getDefaultName({ source, plan }) {
  return !source.isFolder && plan.docs.length === 1 ? plan.docs[0].node.name : source.name;
}

// ─── Import ──────────────────────────────────────────────────────────────────
// Both return what is left to do once the modal is closed, null if nothing was imported.

async function _importIntoOpenProject(plan, { tabId, tabName, isCanceled }) {
  const project = getOpenProject();
  const added = project && await addMarkdownImport(project, plan, { tabId, tabName, label: tm('undo'), isCanceled });
  if (!added)
    return null;
  return () => {
    if (session.get('activeView') === 'docEditor' && added.nodeId)
      eventBus.emit('editor:open-node', { nodeId: added.nodeId });
  };
}

async function _importAsProject(name, { plan, source }, isCanceled) {
  let sourcePath = null;
  if (!isPlatformWeb()) {
    sourcePath = await pickSavePath(name, FILE_EXTENSION_PROJECT, t('importModals.projectModal.fileFilter'));
    if (!sourcePath)
      return null;
    if (!sourcePath.endsWith(FILE_EXTENSION_PROJECT))
      sourcePath += FILE_EXTENSION_PROJECT;
  }
  if (isCanceled() || !(await confirmProjectLimit()) || !(await confirmLeaveOpenProject()))
    return null;

  const project = await createMarkdownProject(name, plan, source.isFolder ? source.name : name);
  if (isCanceled())
    return null;
  if (sourcePath) {
    project.sourcePath = sourcePath;
    project.sourceKind = RECENT_PROJECT_SOURCE_TYPE_FILE;
  }
  await saveProject(project);
  return () => openProjectInEditor(project, { addToRecents: false });
}
