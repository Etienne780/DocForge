import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { SYNTAX_DEFINITION_SCHEMA_VERSION, LANGUAGE_STYLE_SCHEMA_VERSION } from '@core/AppMeta.js';
import { unwrapEntity, isEnvelope, findNewerEnvelope, NewerFileVersionError } from '@core/Envelope.js';
import { eventBus } from '@core/EventBus.js';
import { generateSyntaxDefinitionId, generateHighlightStyleId, matchHighlightStyleToLang } from '@data/SyntaxDefinitionManager.js';
import { migrateSyntaxDefinition } from '@migration/SyntaxDefinitionMigration.js';
import { migrateLanguageStyle } from '@migration/LanguageStyleMigration.js';
import { pickImportFile } from '@core/PlatformFiles.js';
import { escapeHTML } from '@common/Common.js';
import { getImportTargetProjects } from '@common/ProjectPersistence.js';
import { t } from '@core/i18n/I18n.js';
const tx = (key, vars) => escapeHTML(t(`importModals.${key}`, vars));

// Shared building blocks for the theme/language/style import modals.
// Same section layout as ImportProjectModal: "select" -> "preview".

export const cancelImportSelector = '[data-action-cancel-import]';

/**
 * Import modal for one entity file (doc theme, language, style): "select" (pick a file) -> "preview"
 * (name, own rows, path, target project) -> import. Opened by `show:modal:<event>`
 * with `{ projectId?, data?, filePath?, ... }`; with data the file pick is skipped.
 * Callbacks get the modal and its `state` ({ pending, filePath, projectId } + own fields, also `modal._importState`).
 *
 * @param {Object} config
 * @param {string} config.modalId
 * @param {string} config.event - e.g. 'importDocTheme'
 * @param {'theme'|'language'|'style'} config.entity - key in importModals.entities / entitiesTitle
 * @param {string} config.extension - e.g. FILE_EXTENSION_DOCTHEME
 * @param {string} config.title
 * @param {string} config.fromLabel - label of the select section
 * @param {Array<{ label: string, attr: string }>} [config.rows] - rows after the name, value element `[data-<attr>]`
 * @param {string} [config.afterProjectHTML] - rows after the project row
 * @param {string} [config.footnoteHTML] - below the table
 * @param {(obj: Object) => any} config.parse - the pending import of a parsed file, null if invalid
 * @param {(pending: any) => string} config.getName
 * @param {(modal: HTMLElement, state: Object) => void} [config.renderPreview] - fill the own rows
 * @param {(modal: HTMLElement, state: Object) => Promise<{ name: string, project: Object }|null>} config.importInto -
 *   adds it to the target project; throws on failure, null: nothing done (it showed its own message)
 * @param {(modal: HTMLElement, state: Object, payload: Object) => void} [config.onOpen] - before a payload file is shown
 * @param {(modal: HTMLElement, state: Object) => void} [config.onPreview] - after the preview is shown
 * @param {(modal: HTMLElement, state: Object) => void} [config.onReset] - back to "select"
 * @returns {HTMLElement}
 */
export function buildImportEntityModal(config) {
  const {
    modalId, event, entity, extension, title, fromLabel, rows = [], afterProjectHTML = '', footnoteHTML = '',
    parse, getName, renderPreview, importInto, onOpen, onPreview, onReset,
  } = config;
  const entityLabel = () => t(`importModals.entities.${entity}`);
  const rowHTML = (label, attr) => `
          <div class="row">
            <span class="text-muted">${escapeHTML(label)}</span>
            <span class="form-tag form--accent" data-${attr}>-</span>
          </div>`;

  const state = { pending: null, filePath: null, projectId: null };

  const modal = buildStandardModal(modalId, {
    title,
    bodyHTML: `
      ${buildImportSelectSectionHTML(fromLabel)}

      <div class="form-group project-import hidden" data-section="preview">
        <div class="form-tabel">
          ${rowHTML(t('importModals.name'), 'import-name')}
          ${rows.map(row => rowHTML(row.label, row.attr)).join('')}

          <div class="row">
            <span class="text-muted">${tx('path')}</span>
            <span class="form-tag form--accent" data-import-source-path>-</span>
            <span class="text-muted" data-import-no-source-path>${tx('noPath')}</span>
          </div>

          ${buildImportProjectRowHTML()}
          ${afterProjectHTML}
        </div>
        ${footnoteHTML}
      </div>`,
    footerHTML: `
      <button class="button button--secondary hidden" data-action-cancel-import>${tx('back')}</button>`,
    primaryLabel: t('importModals.import'),
    wide: 'm',
    onPrimary: async () => {
      if (state.pending)
        await runImport();
    },
  });

  modal._importState = state; // for listeners the caller adds

  const reset = () => {
    state.pending = null;
    state.filePath = null;
    onReset?.(modal, state);
    showImportSection(modal, 'select');
  };

  const showPreview = (obj, filePath) => {
    const pending = parse(obj);
    if (!pending) {
      eventBus.emit('toast:show', { message: t('importModals.invalidFile', { entity: entityLabel() }), type: 'error' });
      return;
    }
    if (!renderImportProjectSelect(modal, state.projectId)) {
      eventBus.emit('toast:show', { message: t('importModals.noProjectAvailable', { entity: entityLabel() }), type: 'error' });
      return;
    }

    state.pending = pending;
    state.filePath = filePath;
    modal.querySelector('[data-import-name]').textContent = getName(pending);
    renderPreview?.(modal, state);
    setImportSourcePath(modal, filePath);
    showImportSection(modal, 'preview');
    onPreview?.(modal, state);
  };

  const runImport = async () => {
    try {
      const result = await importInto(modal, state);
      if (!result)
        return;
      eventBus.emit('toast:show', {
        message: t('importModals.importedInto', { entity: t(`importModals.entitiesTitle.${entity}`), name: result.name, project: result.project.name }),
        type: 'success',
      });
      reset();
      closeModal(modal);
    } catch (error) {
      eventBus.emit('toast:show', { message: t('importModals.failed', { entity: entityLabel(), error: error.message ?? error }), type: 'error' });
    }
  };

  modal.querySelector('[data-action-import-file]')?.addEventListener('click', async () => {
    const result = await pickImportEntityFile(extension, entityLabel());
    if (result)
      showPreview(result.obj, result.filePath);
  });
  modal.querySelector(cancelImportSelector)?.addEventListener('click', reset);

  eventBus.on(`show:modal:${event}`, (payload = {}) => {
    reset();
    state.projectId = payload.projectId ?? null;
    onOpen?.(modal, state, payload);

    if (payload.data) {
      const obj = parseImportData(payload.data, entityLabel());
      if (!obj)
        return;
      showPreview(obj, payload.filePath ?? null);
    }

    openModal(modal);
  });

  return modal;
}

/**
 * Throws the "not saved" error if a commitTargetProject() failed.
 * @param {boolean} ok
 * @param {Object} project
 */
export function assertImportSaved(ok, project) {
  if (!ok)
    throw new Error(t('importModals.projectNotSaved', { name: project.name }));
}

/**
 * @param {string} label - e.g. t('importModals.themeModal.from')
 * @returns {string}
 */
export function buildImportSelectSectionHTML(label) {
  return `
    <div class="form-group" data-section="select">
      <div class="project-import-center-label">
        <span class="form-label no-select">${escapeHTML(label)}</span>
      </div>
      <div class="form-top-row flex-end">
        <button class="button button--dashed project-import-button" data-action-import-file>
          <span>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>
            </svg>
            ${tx('selectFile')}
          </span>
        </button>
      </div>
    </div>`;
}

/**
 * @returns {string} table row with the target project select
 */
export function buildImportProjectRowHTML() {
  return `
    <div class="row">
      <span class="text-muted">${tx('project')}</span>
      <select data-import-target-project></select>
    </div>`;
}

/**
 * Opens a file picker for `extension` and parses the picked JSON file.
 * @param {string} extension - with leading dot, e.g. '.dftheme'
 * @param {string} entityLabel - used in error toasts, e.g. t('importModals.entities.theme')
 * @returns {Promise<{ obj: Object, filePath: string|null }|null>} null on cancel/error
 */
export async function pickImportEntityFile(extension, entityLabel) {
  try {
    const result = await pickImportFile([extension.replace('.', '')]);
    if (result.canceled)
      return null;

    const ext = `.${result.extension ?? ''}`.toLowerCase();
    if (ext !== extension.toLowerCase()) {
      eventBus.emit('toast:show', {
        message: t('importModals.invalidExtension', { entity: entityLabel, extension: result.extension }),
        type: 'error'
      });
      return null;
    }

    const obj = parseImportData(result.data, entityLabel);
    return obj ? { obj, filePath: result.filePath ?? null } : null;
  } catch (error) {
    eventBus.emit('toast:show', { message: t('importModals.failed', { entity: entityLabel, error }), type: 'error' });
    return null;
  }
}

/**
 * Parses an import file. Rejects (toast + null) files that are, or contain,
 * an envelope of a newer app version.
 * @param {string|Object} data - raw file content or already parsed object
 * @param {string} entityLabel
 * @returns {Object|null}
 */
export function parseImportData(data, entityLabel) {
  let obj = data;
  if (!data || typeof data !== 'object') {
    try {
      obj = JSON.parse(data);
    } catch {
      eventBus.emit('toast:show', {
        message: t('importModals.invalidJson', { entity: entityLabel }),
        type: 'error'
      });
      return null;
    }
  }

  const newer = findNewerEnvelope(obj);
  if (newer) {
    eventBus.emit('toast:show', { message: new NewerFileVersionError(newer).message, type: 'error' });
    return null;
  }
  return obj;
}

/**
 * Fills the target project select. Returns false if there is no project
 * the element could be imported into.
 * @param {HTMLElement} modal
 * @param {string|null} selectedId
 * @returns {boolean}
 */
export function renderImportProjectSelect(modal, selectedId = null) {
  const select = modal.querySelector('[data-import-target-project]');
  const targets = getImportTargetProjects();
  if (!select)
    return false;

  select.innerHTML = targets
    .map(target => `<option value="${escapeHTML(target.id)}">${target.isOpen ? tx('open', { name: target.name }) : escapeHTML(target.name)}</option>`)
    .join('');

  if (selectedId && targets.some(target => target.id === selectedId))
    select.value = selectedId;

  return targets.length > 0;
}

/**
 * @param {HTMLElement} modal
 * @returns {string|null}
 */
export function getSelectedImportProjectId(modal) {
  return modal.querySelector('[data-import-target-project]')?.value || null;
}

/**
 * Shows the source path row value (or its fallback when missing).
 * @param {HTMLElement} modal
 * @param {string|null} filePath
 */
export function setImportSourcePath(modal, filePath) {
  const valueEl = modal.querySelector('[data-import-source-path]');
  const emptyEl = modal.querySelector('[data-import-no-source-path]');

  valueEl?.classList.toggle('hidden', !filePath);
  emptyEl?.classList.toggle('hidden', !!filePath);
  if (valueEl) {
    valueEl.textContent = filePath ?? '-';
    valueEl.title = filePath ?? '-';
  }
}

/**
 * Switches the visible section ('select' | 'preview') and the footer buttons.
 * @param {HTMLElement} modal
 * @param {'select'|'preview'} section
 */
export function showImportSection(modal, section) {
  const isPreview = section === 'preview';

  modal.querySelector('[data-section="select"]')?.classList.toggle('hidden', isPreview);
  modal.querySelector('[data-section="preview"]')?.classList.toggle('hidden', !isPreview);
  modal.querySelector(cancelImportSelector)?.classList.toggle('hidden', !isPreview);
  modal.querySelector('[data-modal-primary]')?.classList.toggle('hidden', !isPreview);
}

// ─── Languages ────────────────────────────────────────────────────

/**
 * Parses a language entity - a .dflang file or a language embedded in a
 * .dftheme (both: wrapEntity('language', ...) + `styles: [wrapEntity('languageStyle', ..., { style, refs })]`).
 * @param {Object} obj
 * @returns {{ lang: Object, styles: Array<{ style: Object, refs: Object }> } | null}
 */
export function parseImportLanguageEntity(obj) {
  const lang = unwrapEntity(obj, migrateSyntaxDefinition, SYNTAX_DEFINITION_SCHEMA_VERSION);
  if (!lang)
    return null;

  // style entries without envelope come from language schema 1 (style schema 1)
  const styles = Array.isArray(obj.styles)
    ? obj.styles.map(s => isEnvelope(s)
      ? unwrapEntity(s, migrateLanguageStyle, LANGUAGE_STYLE_SCHEMA_VERSION)
      : migrateLanguageStyle(s, 1))
    : [];
  return { lang, styles };
}

/**
 * Gives a parsed language (see parseImportLanguageEntity) and its styles new
 * ids, ready to be added to a project.
 * @returns {{ lang: Object, styles: Object[], oldLangId: string, styleIdMap: Object<string, string> }}
 */
export function createImportedLanguage({ lang, styles }) {
  const imported = {
    ...lang,
    id: generateSyntaxDefinitionId(),
    builtIn: false,
    createdAt: Date.now(),
    lastOpenedAt: Date.now(),
  };

  const styleIdMap = {};
  const importedStyles = styles.map(({ style, refs }) => {
    const matched = matchHighlightStyleToLang(style, imported, refs).style;
    matched.id = generateHighlightStyleId();
    styleIdMap[style.id] = matched.id;
    return matched;
  });

  return { lang: imported, styles: importedStyles, oldLangId: lang.id, styleIdMap };
}
