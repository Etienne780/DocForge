import { FILE_EXTENSION_LANGUAGE_STYLE, LANGUAGE_STYLE_SCHEMA_VERSION } from '@core/AppMeta.js';
import { unwrapEntity } from '@core/Envelope.js';
import { eventBus } from '@core/EventBus.js';
import {
  getPresetLanguages,
  matchHighlightStyleToLang,
  generateSyntaxDefinitionId,
  generateHighlightStyleId,
} from '@data/SyntaxDefinitionManager.js';
import { migrateLanguageStyle } from '@migration/LanguageStyleMigration.js';
import { escapeHTML } from '@common/Common.js';
import { loadTargetProject, commitTargetProject } from '@common/ProjectPersistence.js';
import { buildImportEntityModal, assertImportSaved, getSelectedImportProjectId } from './ImportModalHelper.js';
import { t } from '@core/i18n/I18n.js';
const tx = (key, vars) => escapeHTML(t(`importModals.${key}`, vars));

// select value of the language that is included in the imported file
const FILE_LANGUAGE_VALUE = '__file__';

/**
 * Language style import (.dflangstyle): the style is added to a language of the target project
 * (or a built-in one, or the language included in the file); the select shows how well it matches.
 * Own state: langId (preselected), project (loaded target), langOptions [{ value, lang, label, match }], loadCounter.
 */
export function buildImportLanguageStyleModal() {
  const modal = buildImportEntityModal({
    modalId: 'application-import_language_style-modal',
    event: 'importLanguageStyle',
    entity: 'style',
    extension: FILE_EXTENSION_LANGUAGE_STYLE,
    title: t('importModals.styleModal.title'),
    fromLabel: t('importModals.styleModal.from'),
    rows: [{ label: t('importModals.styleModal.exportedFor'), attr: 'import-source-lang' }],
    afterProjectHTML: `
          <div class="row">
            <span class="text-muted">${tx('styleModal.language')}</span>
            <select data-import-target-lang></select>
          </div>`,
    footnoteHTML: '<span class="body-label text-warning hidden" data-import-lang-warning></span>',

    // { style, refs, language }
    parse: obj => {
      const pkg = unwrapEntity(obj, migrateLanguageStyle, LANGUAGE_STYLE_SCHEMA_VERSION);
      return pkg?.style ? pkg : null;
    },
    getName: pkg => pkg.style.name ?? t('importModals.styleModal.untitled'),
    renderPreview: (modal, { pending }) => {
      const langName = pending.language?.name ?? pending.refs.langName ?? t('importModals.styleModal.unknownLanguage');
      modal.querySelector('[data-import-source-lang]').textContent =
        t(pending.language ? 'importModals.styleModal.langIncluded' : 'importModals.styleModal.langBuiltIn', { name: langName });
    },
    importInto: _importStyle,
    onOpen: (modal, state, payload) => {
      state.langId = payload.langId ?? null;
    },
    onPreview: (modal, state) => _loadProject(modal, state),
    onReset: (modal, state) => {
      state.project = null;
      state.langOptions = [];
      state.loadCounter = (state.loadCounter ?? 0) + 1;
    },
  });

  const state = () => modal._importState;
  modal.querySelector('[data-import-target-project]')?.addEventListener('change', () => _loadProject(modal, state()));
  modal.querySelector('[data-import-target-lang]')?.addEventListener('change', () => _updateLangWarning(modal, state()));
  return modal;
}

/** Loads the selected target project and renders the language select again. */
async function _loadProject(modal, state) {
  const loadId = ++state.loadCounter;
  const primaryBtn = modal.querySelector('[data-modal-primary]');
  if (primaryBtn)
    primaryBtn.disabled = true;

  state.project = null;
  _renderLangSelect(modal, state, []);

  let project = null;
  try {
    project = await loadTargetProject(getSelectedImportProjectId(modal));
  } catch (error) {
    eventBus.emit('toast:show', { message: t('importModals.styleModal.loadFailed', { error: error.message ?? error }), type: 'error' });
  }

  // a newer project selection was made in the meantime
  if (loadId !== state.loadCounter)
    return;

  state.project = project;
  _renderLangSelect(modal, state, project ? _buildLangOptions(state.pending, project) : []);

  if (primaryBtn)
    primaryBtn.disabled = !project;
}

/**
 * Every language the style can be added to, each with its match result:
 * the language included in the file, the built-in languages and the
 * project's own languages.
 */
function _buildLangOptions(pkg, project) {
  const { style, refs, language } = pkg;
  const options = [];

  const addOption = (value, lang, label) => {
    options.push({ value, lang, label, match: matchHighlightStyleToLang(style, lang, refs) });
  };

  if (language)
    addOption(FILE_LANGUAGE_VALUE, language, t('importModals.styleModal.fromFile', { name: language.name }));

  getPresetLanguages().forEach(lang => addOption(lang.id, lang, t('importModals.styleModal.langBuiltIn', { name: lang.name })));
  (project.languages ?? []).forEach(lang => addOption(lang.id, lang, lang.name));

  return options;
}

function _renderLangSelect(modal, state, options) {
  state.langOptions = options;
  const select = modal.querySelector('[data-import-target-lang]');
  if (!select)
    return;

  select.innerHTML = options.map(o => {
    const { total, missing } = o.match;
    const warn = missing > 0 ? t('importModals.styleModal.matchWarn', { found: total - missing, total }) : '';
    return `<option value="${escapeHTML(o.value)}">${escapeHTML(o.label + warn)}</option>`;
  }).join('');

  const preselected = _findPreselectedOption(state, options);
  if (preselected)
    select.value = preselected.value;

  _updateLangWarning(modal, state);
}

function _findPreselectedOption(state, options) {
  const { style, refs } = state.pending ?? {};

  return options.find(o => o.value === state.langId)
    ?? options.find(o => o.value === FILE_LANGUAGE_VALUE)
    ?? options.find(o => o.lang.id === style?.langId)
    ?? options.find(o => refs?.langName != null && o.lang.name === refs.langName)
    ?? options.find(o => o.match.missing === 0)
    ?? options[0];
}

function _getSelectedLangOption(modal, state) {
  const value = modal.querySelector('[data-import-target-lang]')?.value;
  return state.langOptions.find(o => o.value === value) ?? null;
}

function _updateLangWarning(modal, state) {
  const warningEl = modal.querySelector('[data-import-lang-warning]');
  if (!warningEl)
    return;

  const option = _getSelectedLangOption(modal, state);
  const missing = option?.match.missing ?? 0;

  warningEl.classList.toggle('hidden', missing === 0);
  warningEl.textContent = missing > 0
    ? t('importModals.styleModal.mismatch', { missing, total: option.match.total, name: option.lang.name })
    : '';
}

async function _importStyle(modal, state) {
  const project = state.project;
  if (!project)
    return null;
  const option = _getSelectedLangOption(modal, state);
  if (!option) {
    eventBus.emit('toast:show', { message: t('importModals.styleModal.noLanguage'), type: 'error' });
    return null;
  }

  const { style: pendingStyle, refs } = state.pending;

  let lang = null;
  if (option.value === FILE_LANGUAGE_VALUE) {
    lang = {
      ...option.lang,
      id: generateSyntaxDefinitionId(),
      builtIn: false,
      createdAt: Date.now(),
      lastOpenedAt: Date.now(),
    };
  }

  const { style } = matchHighlightStyleToLang(pendingStyle, lang ?? option.lang, refs);
  style.id = generateHighlightStyleId();

  assertImportSaved(await commitTargetProject(project, p => {
    if (lang) {
      p.languages ??= [];
      p.languages.push(lang);
    }
    p.languagesStyles ??= [];
    p.languagesStyles.push(style);
  }, lang ? 'languages' : 'languagesStyles'), project);

  return { name: style.name, project };
}
