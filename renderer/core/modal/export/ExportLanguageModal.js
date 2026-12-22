import { FILE_EXTENSION_SYNTAXDEFINITION, SYNTAX_DEFINITION_SCHEMA_VERSION, LANGUAGE_STYLE_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity } from '@core/Envelope.js';
import {
  findSyntaxDefinition,
  getHighlightStylesForLang,
  isHighlightStylesBuiltIn,
  buildHighlightStyleRefs,
} from '@data/SyntaxDefinitionManager.js';
import { escapeHTML, isQueryMatchesBuiltIn } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { buildExportEntityModal, buildExportCheckRowsHTML, getCheckedExportItems } from './ExportModalHelper.js';
const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

const STYLE_ATTR = 'export-style';

/** Language export (.dflang) with the chosen styles (searchable list). Payload: { project, langId } */
export function buildExportLanguageModal() {
  let styles = []; // of the open language

  const modal = buildExportEntityModal({
    modalId: 'application-export_language-modal',
    event: 'exportLanguage',
    entity: 'language',
    extension: FILE_EXTENSION_SYNTAXDEFINITION,
    bodyHTML: `
    <div class="form-section-label">${tx('language.includeStyles')}</div>
    <div class="form-top-row form-group--spaced">
      <div class="search-wrapper style-list_search">
        <span class="search-wrapper__icon" aria-hidden="true">⌕</span>
        <input type="text" class="search-input" placeholder="${tx('language.searchStyles')}" autocomplete="off" data-export-styles-search>
      </div>
    </div>
    <div class="style-list_scroll" data-export-styles></div>`,

    find: ({ project, langId }) => findSyntaxDefinition(langId, project?.languages),
    onOpen: (modal, { project, langId }) => {
      styles = getHighlightStylesForLang(project, langId);
      modal.querySelector('[data-export-styles-search]').value = '';
      _renderStyleList(modal, styles);
    },
    buildFile: (modal, { item: lang }) => buildLanguageExportEntity(lang, getCheckedExportItems(modal, styles, STYLE_ATTR)),
  });

  modal.querySelector('[data-export-styles-search]').addEventListener('input', () => _filterStyleList(modal, styles));
  return modal;
}

function _renderStyleList(modal, styles) {
  const listEl = modal.querySelector('[data-export-styles]');
  if (!styles.length) {
    listEl.innerHTML = _buildStyleGroupHTML(null, [], t('exportModals.language.noStyles'));
    return;
  }

  const ownStyles = styles.filter(s => !isHighlightStylesBuiltIn(s.id));
  const builtInStyles = styles.filter(s => isHighlightStylesBuiltIn(s.id));

  // rows are only hidden while searching, so checkbox states survive the filter
  listEl.innerHTML = `
    ${ownStyles.length ? _buildStyleGroupHTML(t('exportModals.language.projectStyles'), ownStyles) : ''}
    ${builtInStyles.length ? _buildStyleGroupHTML(t('exportModals.language.builtInStyles'), builtInStyles, null, true) : ''}
    <div class="hidden" data-export-styles-empty>
      ${_buildStyleGroupHTML(null, [], t('exportModals.language.noMatch'))}
    </div>`;
}

function _buildStyleGroupHTML(label, styles, emptyText = null, builtIn = false) {
  const rows = buildExportCheckRowsHTML(styles, STYLE_ATTR,
    style => `data-export-style-row data-style-name="${escapeHTML(style.name.toLowerCase())}" data-built-in="${builtIn}"`);

  return `
    <div class="style-list_group" data-export-style-group>
      ${label ? `<div class="form-section-label">${escapeHTML(label)}</div>` : ''}
      <div class="form-tabel">
        ${emptyText ? `<div class="row"><span class="form-tags-empty">${escapeHTML(emptyText)}</span></div>` : ''}
        ${rows}
      </div>
    </div>`;
}

function _filterStyleList(modal, styles) {
  const query = (modal.querySelector('[data-export-styles-search]')?.value ?? '').trim().toLowerCase();
  let anyVisible = false;

  modal.querySelectorAll('[data-export-style-row]').forEach(row => {
    const visible = !query
      || (isQueryMatchesBuiltIn(query) ? row.dataset.builtIn === 'true' : row.dataset.styleName.includes(query));
    row.classList.toggle('hidden', !visible);
    anyVisible ||= visible;
  });

  modal.querySelectorAll('[data-export-style-group]').forEach(group => {
    const rows = group.querySelectorAll('[data-export-style-row]');
    if (rows.length)
      group.classList.toggle('hidden', [...rows].every(row => row.classList.contains('hidden')));
  });

  modal.querySelector('[data-export-styles-empty]')?.classList.toggle('hidden', anyVisible || !styles.length);
}

/**
 * The exported form of a language (.dflang, also embedded in .dftheme files).
 * Styles sit next to the language data, so it stays readable as a plain
 * language (folder projects, older versions). Each style entry is a style
 * package in its own envelope (like a .dflangstyle without `language`).
 * @param {Object} lang
 * @param {Object[]} styles
 * @returns {Object}
 */
export function buildLanguageExportEntity(lang, styles) {
  return {
    ...wrapEntity('language', SYNTAX_DEFINITION_SCHEMA_VERSION, lang),
    styles: styles.map(style => wrapEntity('languageStyle', LANGUAGE_STYLE_SCHEMA_VERSION, {
      style,
      refs: buildHighlightStyleRefs(style, lang),
      language: null,
    })),
  };
}
