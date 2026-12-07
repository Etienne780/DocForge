import { buildDoneModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { state } from '@core/State.js';
import { eventBus } from '@core/EventBus.js';
import { notifyOpenProjectChange } from '@data/ProjectManager.js';
import {
  findSyntaxDefinition,
  findHighlightStyle,
  getHighlightStylesForLang,
  removeHighlightStyle,
  addHighlightStyle,
  isHighlightStylesBuiltIn,
  generateHighlightStyleId,
} from '@data/SyntaxDefinitionManager.js';
import { escapeHTML, isNameValid, isQueryMatchesBuiltIn } from '@common/Common.js';
import { getValidationError } from '@common/Validations.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`appearance.${key}`, vars));

export const styleSectionName    = 'style';
export const styleListSectionName = 'styleList';

// ─── Active data ───────────────────────────────────────────────────────────────

let _activeStyleId = null;
let _styleBuiltIn = false;
let _styleCloseCb = null;
let _activeProject = null;

// Styles-list modal state
let _stylesListProject = null;
let _stylesListLangId = null;
let _styleModalElement = null;

/**
 * Builds all modals once. Call on init.
 * @param {string} styleModalHtmlId
 * @param {string} styleListModalHtmlId
 */
export function buildSectionModal(styleModalHtmlId, styleListModalHtmlId) {
  const styleModal = _buildStyleModal(styleModalHtmlId);
  _styleModalElement = styleModal;

  return {
    style: styleModal,
    styleList: _buildStyleListModal(styleListModalHtmlId),
  };
}

/**
 * Opens the style modal for a given style ID.
 * @param {HTMLElement} modalElement
 * @param {Object} project
 * @param {string} styleId
 * @param {bool}   builtIn
 * @param {function|null} closeCb
 */
export function openStyleSectionModal(modalElement, project, styleId, builtIn, closeCb = null) {
  _activeProject = project;
  _activeStyleId = styleId;
  _styleBuiltIn = builtIn;
  _styleCloseCb = closeCb;

  const style = findHighlightStyle(project, styleId);
  if (!style) {
    _resetStyleData();
    return;
  }

  modalElement.querySelector('[data-style-del]').disabled = _styleBuiltIn;
  modalElement.querySelector('[data-modal-primary]').disabled = _styleBuiltIn;

  const input = modalElement.querySelector('[data-style-name]');
  if (input) {
    input.disabled = _styleBuiltIn;
    input.value = style.name;
  }

  const errorElement = modalElement.querySelector('[data-error-msg]');
  if (errorElement)
    errorElement.classList.add('hidden');

  const langLabel = modalElement.querySelector('[data-style-lang-label]');
  if (langLabel) {
    const langDef = findSyntaxDefinition(style.langId, project?.languages ?? []);
    langLabel.textContent = langDef?.name ?? t('appearance.unknownLanguage');
  }

  openModal(modalElement);
}

export function closeStyleSectionModal(el) {
  _resetStyleData();
  closeModal(el);
}

function _resetStyleData() {
  _styleBuiltIn = false;
  _styleCloseCb?.(_activeStyleId);
  _styleCloseCb = null;
  _activeStyleId = null;
  _activeProject = null;
}

// ─── Style Modal (single style: rename/duplicate/delete) ──────────────────────

function _buildStyleModal(htmlId) {
  const element = buildDoneModal(htmlId, {
    title: t('appearance.styleModal.title'),
    doneLabel: t('appearance.open'),
    wide: 'm',
    zIndex: 1001,
    bodyHTML: `
      <div class="body-label text-muted" data-style-lang-label>${tx('styleModal.language')}</div>
      <div class="form-top-row">
        <input class="form-input" data-style-name type="text" placeholder="${tx('styleModal.namePlaceholder')}" />
        <div class="form-top-actions">
          <button class="button button--secondary" data-style-export>${tx('export')}</button>
          <button class="button button--secondary" data-style-dup>${tx('duplicate')}</button>
          <button class="button button--danger"    data-style-del>${tx('delete')}</button>
        </div>
      </div>
      <span class="body-label text-error" data-error-msg>${getValidationError('LANGUAGE', 'NAME_MIN_LENGTH')}</span>`,
  });

  const nameInput = element.querySelector('[data-style-name]');

  nameInput.addEventListener('input', () => {
    const value = nameInput.value.trim();
    const errorElement = element.querySelector('[data-error-msg]');
    if (isNameValid(value, 'LANGUAGE')) {
      errorElement.classList.add('hidden');
    } else {
      errorElement.classList.remove('hidden');
    }
  });

  const _commitName = () => {
    if (_styleBuiltIn) {
      _resetStyleData();
      return;
    }

    const style = findHighlightStyle(_activeProject, _activeStyleId);
    const trimmed = nameInput.value.trim();
    // unchanged: no write (it would count as unsaved change of the project)
    if (!style || !isNameValid(trimmed, 'LANGUAGE') || trimmed === style.name) {
      _resetStyleData();
      return;
    }

    notifyOpenProjectChange(() => {
      style.name = trimmed;
    }, 'languagesStyles');

    _resetStyleData();
  };

  // done -> open style editor (once it exists)
  element.querySelector('[data-modal-primary]')?.addEventListener('click', () => {
    if (_styleBuiltIn)
      return;

    const style = findHighlightStyle(_activeProject, _activeStyleId);
    if (!style) {
      eventBus.emit('toast:show', { message: t('appearance.styleModal.openFailed'), type: 'error' });
      return;
    }

    _commitName(); // resets style data
    eventBus.emit('navigate:languageStyleEditor', { project: _activeProject, styleId: style.id, langId: style.langId });
    closeModal(element);
  });

  // close
  element.querySelector('[data-modal-close]')?.addEventListener('click', _commitName);

  // export
  element.querySelector('[data-style-export]')?.addEventListener('click', () => {
    eventBus.emit('show:modal:exportLanguageStyle', { project: _activeProject, styleId: _activeStyleId });
  });

  // duplicate
  element.querySelector('[data-style-dup]')?.addEventListener('click', () => {
    const source = findHighlightStyle(_activeProject, _activeStyleId);
    if (!source) {
      eventBus.emit('toast:show', { message: t('appearance.styleModal.copyFailed'), type: 'error' });
      return;
    }

    const copy = JSON.parse(JSON.stringify(source));
    copy.id = generateHighlightStyleId();
    copy.name = t('appearance.copySuffix', { name: source.name });

    notifyOpenProjectChange(project => {
      project.languagesStyles ??= [];
      project.languagesStyles.push(copy);
    }, 'languagesStyles');

    eventBus.emit('toast:show', { message: t('appearance.styleModal.copied'), type: 'success' });
    _resetStyleData();
    closeModal(element);
  });

  // delete
  element.querySelector('[data-style-del]')?.addEventListener('click', () => {
    if (_styleBuiltIn)
      return;

    const ok = removeHighlightStyle(_activeProject, _activeStyleId);
    eventBus.emit('toast:show', ok
      ? { message: t('appearance.styleModal.deleted'),      type: 'success' }
      : { message: t('appearance.styleModal.deleteFailed'), type: 'error'   }
    );
    _resetStyleData();
    closeModal(element);
  });

  return element;
}

// ─── Style List Modal (per-language style manager) ────────────────────────────

/**
 * Opens the style-list modal for a given language, showing every style
 * (own + built-in presets) that belongs to it.
 * @param {HTMLElement} modalElement
 * @param {Object}      project
 * @param {string}      langId
 */
export function openStyleListSectionModal(modalElement, project, langId) {
  _stylesListProject = project;
  _stylesListLangId = langId;

  const searchInput = modalElement.querySelector('[data-style-list-search]');
  if (searchInput)
    searchInput.value = '';

  _renderStyleList(modalElement);
  openModal(modalElement);
}

function _renderStyleList(modalElement) {
  const sublabelEl = modalElement.querySelector('[data-style-list-sublabel]');
  const listEl = modalElement.querySelector('[data-style-list]');
  if (!listEl)
    return;

  const langDef = findSyntaxDefinition(_stylesListLangId, _stylesListProject?.languages ?? []);
  if (sublabelEl)
    sublabelEl.textContent = langDef?.name ?? t('appearance.unknownLanguage');

  const query = (modalElement.querySelector('[data-style-list-search]')?.value ?? '').trim().toLowerCase();
  const styles = getHighlightStylesForLang(_stylesListProject, _stylesListLangId);
  const ownStyles = styles.filter(s => !isHighlightStylesBuiltIn(s.id));
  const builtInStyles = styles.filter(s => isHighlightStylesBuiltIn(s.id));

  const matches = (style, builtIn) => {
    if (!query)
      return true;
    if (isQueryMatchesBuiltIn(query))
      return builtIn;
    return style.name.toLowerCase().includes(query);
  };

  listEl.innerHTML = '';

  if (!styles.length) {
    listEl.appendChild(_buildStyleListGroup(null, [], t('appearance.styleList.none')));
    return;
  }

  const visibleOwn = ownStyles.filter(s => matches(s, false));
  const visibleBuiltIn = builtInStyles.filter(s => matches(s, true));

  if (!visibleOwn.length && !visibleBuiltIn.length) {
    listEl.appendChild(_buildStyleListGroup(null, [], t('appearance.styleList.noMatch')));
    return;
  }

  if (visibleOwn.length)
    listEl.appendChild(_buildStyleListGroup(t('appearance.styleList.project', { count: visibleOwn.length }), visibleOwn));
  if (visibleBuiltIn.length)
    listEl.appendChild(_buildStyleListGroup(t('appearance.styleList.builtIn', { count: visibleBuiltIn.length }), visibleBuiltIn));
}

function _buildStyleListGroup(label, styles, emptyText = null) {
  const group = document.createElement('div');
  group.className = 'style-list_group';

  if (label) {
    const labelEl = document.createElement('div');
    labelEl.className = 'form-section-label';
    labelEl.textContent = label;
    group.appendChild(labelEl);
  }

  const table = document.createElement('div');
  table.className = 'form-tabel';

  if (emptyText) {
    const row = document.createElement('div');
    row.className = 'row';

    const empty = document.createElement('span');
    empty.className = 'form-tags-empty';
    empty.textContent = emptyText;
    row.appendChild(empty);
    table.appendChild(row);
  }

  styles.forEach(style => table.appendChild(_buildStyleListRow(style)));
  group.appendChild(table);
  return group;
}

function _buildStyleListRow(style) {
  const builtIn = isHighlightStylesBuiltIn(style.id);

  const row = document.createElement('div');
  row.className = 'row backup-manager-list-row';
  row.dataset.styleRow = style.id;

  const name = document.createElement('span');
  name.textContent = style.name;

  const right = document.createElement('span');
  right.className = 'backup-manager-row-right';

  if (builtIn) {
    const tag = document.createElement('span');
    tag.className = 'form-tag form-tag--small';
    tag.textContent = t('common.builtIn');
    right.appendChild(tag);
  }

  const arrow = document.createElement('span');
  arrow.className = 'backup-manager-row-arrow text-muted';
  arrow.textContent = '›';
  right.appendChild(arrow);

  row.appendChild(name);
  row.appendChild(right);
  return row;
}

function _buildStyleListModal(htmlId) {
  const element = buildDoneModal(htmlId, {
    title: t('appearance.styleList.title'),
    doneLabel: t('common.close'),
    wide: 'm',
    bodyHTML: `
      <div class="body-label text-muted" data-style-list-sublabel></div>
      <div class="form-top-row form-group--spaced">
        <div class="search-wrapper style-list_search">
          <span class="search-wrapper__icon" aria-hidden="true">⌕</span>
          <input type="text" class="search-input" placeholder="${tx('styleList.search')}" autocomplete="off" data-style-list-search>
        </div>
        <div class="form-top-actions">
          <button class="button button--secondary" data-style-list-import>${tx('import')}</button>
          <button class="button button--secondary" data-style-list-new>${tx('styleList.new')}</button>
        </div>
      </div>
      <div class="style-list_scroll" data-style-list></div>`,
  });

  element.querySelector('[data-style-list-search]')?.addEventListener('input', () => _renderStyleList(element));

  const _close = () => {
    _stylesListProject = null;
    _stylesListLangId = null;
    closeModal(element);
  };

  element.querySelector('[data-modal-primary]')?.addEventListener('click', _close);
  element.querySelector('[data-modal-close]')?.addEventListener('click', _close);

  element.querySelector('[data-style-list-import]')?.addEventListener('click', () => {
    const payload = { projectId: _stylesListProject?.id, langId: _stylesListLangId };
    _close();
    eventBus.emit('show:modal:importLanguageStyle', payload);
  });

  element.querySelector('[data-style-list-new]')?.addEventListener('click', () => {
    if (!_stylesListProject || !_stylesListLangId)
      return;

    // starts with the default colors of the current app mode
    const style = addHighlightStyle(_stylesListProject, _stylesListLangId, t('appearance.styleList.newName'), {
      dark: state.get('isDarkMode') !== false,
    });
    eventBus.emit('save:request');
    _renderStyleList(element);

    // Open the new style right away so the user can rename/configure it,
    // same "create then configure" flow used elsewhere in this file.
    openStyleSectionModal(_styleModalElement, _stylesListProject, style.id, false, () => _renderStyleList(element));
  });

  element.querySelector('[data-style-list]')?.addEventListener('click', event => {
    const row = event.target.closest('[data-style-row]');
    if (!row)
      return;

    const styleId = row.dataset.styleRow;
    const builtIn = isHighlightStylesBuiltIn(styleId);
    openStyleSectionModal(_styleModalElement, _stylesListProject, styleId, builtIn, () => _renderStyleList(element));
  });

  return element;
}
