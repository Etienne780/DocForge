import { buildDoneModal, openModal, closeModal, isModalOpen } from '@core/ModalBuilder.js';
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
import { buildConfirmationDeleteModal } from '@common/BaseModals.js';
import { startInlineRename } from '@common/InlineRename.js';
import { toggleMenu, addContextMenu } from '@common/MenuManager.js';
import { getMoreIcon, getEditIcon, getCopyIcon, getExportIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`appearance.${key}`, vars));

export const styleListSectionName = 'styleList';

// ─── Active data ───────────────────────────────────────────────────────────────

let _stylesListProject = null;
let _stylesListLangId = null;
let _renaming = null; // { finish } of the running inline rename
let _deleteModal = null; // confirmation, above the style list
let _deleteStyleId = null;
let _deleteListModal = null; // the style list the confirmation belongs to

/**
 * Builds the style list modal once. Call on init.
 * @param {string} styleListModalHtmlId
 * @returns {HTMLElement}
 */
export function buildStyleListModal(styleListModalHtmlId) {
  return _buildStyleListModal(styleListModalHtmlId);
}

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

// ─── Style actions ─────────────────────────────────────────────────────────────

function _openStyleEditor(modalElement, styleId) {
  const style = findHighlightStyle(_stylesListProject, styleId);
  if (!style) {
    eventBus.emit('toast:show', { message: t('appearance.styleList.openFailed'), type: 'error' });
    return;
  }

  if (isHighlightStylesBuiltIn(styleId)) {
    eventBus.emit('toast:show', { message: t('appearance.styleList.builtInReadOnly'), type: 'info' });
    return;
  }

  const project = _stylesListProject;
  _closeStyleList(modalElement);
  eventBus.emit('navigate:languageStyleEditor', { project, styleId: style.id, langId: style.langId });
}

function _duplicateStyle(modalElement, styleId) {
  const source = findHighlightStyle(_stylesListProject, styleId);
  if (!source) {
    eventBus.emit('toast:show', { message: t('appearance.styleList.copyFailed'), type: 'error' });
    return;
  }

  const copy = JSON.parse(JSON.stringify(source));
  copy.id = generateHighlightStyleId();
  copy.name = t('appearance.copySuffix', { name: source.name });

  notifyOpenProjectChange(project => {
    project.languagesStyles ??= [];
    project.languagesStyles.push(copy);
  }, 'languagesStyles');

  eventBus.emit('toast:show', { message: t('appearance.styleList.copied'), type: 'success' });
  _renderStyleList(modalElement);
}

/** Asks first, deletes on confirm. */
function _deleteStyle(modalElement, styleId) {
  const style = findHighlightStyle(_stylesListProject, styleId);
  if (!style || isHighlightStylesBuiltIn(styleId))
    return;

  _deleteModal ??= buildConfirmationDeleteModal(`${modalElement.id}-delete`, {
    title: t('appearance.styleList.deleteTitle'),
    zIndex: '1002',
    onConfirm: () => {
      closeModal(_deleteModal);
      _removeStyle(_deleteListModal, _deleteStyleId);
    },
  });
  _deleteStyleId = styleId;
  _deleteListModal = modalElement;
  _deleteModal.querySelector('.modal__confirm-message').textContent = t('appearance.styleList.deleteMessage', { name: style.name });
  openModal(_deleteModal);
}

function _removeStyle(modalElement, styleId) {
  if (!_stylesListProject || !styleId)
    return;
  const ok = removeHighlightStyle(_stylesListProject, styleId);
  eventBus.emit('toast:show', ok
    ? { message: t('appearance.styleList.deleted'),      type: 'success' }
    : { message: t('appearance.styleList.deleteFailed'), type: 'error'   }
  );
  _renderStyleList(modalElement);
}

function _exportStyle(styleId) {
  eventBus.emit('show:modal:exportLanguageStyle', { project: _stylesListProject, styleId });
}

/** Name of the row becomes an input, Enter / blur saves. */
function _renameStyle(modalElement, styleId) {
  if (isHighlightStylesBuiltIn(styleId))
    return;

  const row = modalElement.querySelector(`[data-style-row="${CSS.escape(styleId)}"]`);
  const nameEl = row?.querySelector('[data-style-name]');
  const style = findHighlightStyle(_stylesListProject, styleId);
  if (!nameEl || !style)
    return;

  _renaming?.finish(true);
  _renaming = startInlineRename(nameEl, {
    row,
    value: style.name,
    ariaLabel: t('appearance.rename'),
    isValid: name => isNameValid(name, 'LANGUAGE'),
    invalidMessage: getValidationError('LANGUAGE', 'NAME_MIN_LENGTH'),
    onSave: name => notifyOpenProjectChange(() => {
      style.name = name;
    }, 'languagesStyles'),
    onEnd: () => {
      _renaming = null;
      _renderStyleList(modalElement);
    },
  });
}

/** Menu items of a row, built-in styles can only be exported and duplicated. */
function _styleMenuItems(modalElement, styleId) {
  const builtIn = isHighlightStylesBuiltIn(styleId);
  const items = [
    { name: t('appearance.export'), action: () => _exportStyle(styleId) },
  ];

  if (!builtIn)
    items.push({ name: t('appearance.rename'), action: () => _renameStyle(modalElement, styleId) });

  items.push({ name: t('appearance.duplicate'), action: () => _duplicateStyle(modalElement, styleId) });

  if (!builtIn)
    items.push({ name: t('appearance.delete'), danger: true, action: () => _deleteStyle(modalElement, styleId) });

  return items;
}

// ─── Rendering ─────────────────────────────────────────────────────────────────

/**
 * Shows the project's current styles in the open list (e.g. after undo / redo). Keeps the scroll.
 * @param {HTMLElement} modalElement
 */
export function refreshStyleListModal(modalElement) {
  if (_stylesListProject && isModalOpen(modalElement))
    _renderStyleList(modalElement);
}

function _renderStyleList(modalElement) {
  // a rename in progress keeps its row, the list is rendered in its onEnd
  if (_renaming)
    return;
  const listEl = modalElement.querySelector('[data-style-list]');
  const scrollTop = listEl?.scrollTop ?? 0;
  _buildStyleList(modalElement);
  if (listEl)
    listEl.scrollTop = scrollTop;
}

function _buildStyleList(modalElement) {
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
    listEl.appendChild(_buildStyleListGroup(modalElement, null, [], t('appearance.styleList.none')));
    return;
  }

  const visibleOwn = ownStyles.filter(s => matches(s, false));
  const visibleBuiltIn = builtInStyles.filter(s => matches(s, true));

  if (!visibleOwn.length && !visibleBuiltIn.length) {
    listEl.appendChild(_buildStyleListGroup(modalElement, null, [], t('appearance.styleList.noMatch')));
    return;
  }

  if (visibleOwn.length)
    listEl.appendChild(_buildStyleListGroup(modalElement, t('appearance.styleList.project', { count: visibleOwn.length }), visibleOwn));
  if (visibleBuiltIn.length)
    listEl.appendChild(_buildStyleListGroup(modalElement, t('appearance.styleList.builtIn', { count: visibleBuiltIn.length }), visibleBuiltIn));
}

function _buildStyleListGroup(modalElement, label, styles, emptyText = null) {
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

  styles.forEach(style => table.appendChild(_buildStyleListRow(modalElement, style)));
  group.appendChild(table);
  return group;
}

function _iconButton(action, iconHTML, label, { danger = false, quick = true, disabled = false } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `icon-button icon-button--small ${quick ? 'style-list_quick-action' : 'style-list_more'}${danger ? ' icon-button--danger' : ''}`;
  button.dataset.styleAction = action;
  button.tabIndex = -1;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.disabled = disabled;
  button.innerHTML = iconHTML;
  return button;
}

function _buildStyleListRow(modalElement, style) {
  const builtIn = isHighlightStylesBuiltIn(style.id);

  const row = document.createElement('div');
  row.className = 'row style-list_row';
  row.dataset.styleRow = style.id;

  const name = document.createElement('div');
  name.className = 'style-list_name';
  name.dataset.styleName = '';
  name.textContent = style.name;

  const right = document.createElement('span');
  right.className = 'backup-manager-row-right';

  if (builtIn) {
    const tag = document.createElement('span');
    tag.className = 'form-tag form-tag--small';
    tag.textContent = t('common.builtIn');
    right.appendChild(tag);
  }

  // only "⋯", with Shift held the quick actions instead
  const actions = document.createElement('div');
  actions.className = 'style-list_actions';
  actions.append(
    _iconButton('menu', getMoreIcon(), t('appearance.styleList.moreShift'), { quick: false }),
    _iconButton('rename', getEditIcon(), t('appearance.rename'), { disabled: builtIn }),
    _iconButton('duplicate', getCopyIcon(), t('appearance.duplicate')),
    _iconButton('export', getExportIcon(), t('appearance.export')),
    _iconButton('delete', getTrashIcon(), t('appearance.delete'), { danger: true, disabled: builtIn }),
  );
  right.appendChild(actions);

  row.appendChild(name);
  row.appendChild(right);

  addContextMenu(row, () => _styleMenuItems(modalElement, style.id), 'dropdown--compact');
  return row;
}

// ─── Modal ─────────────────────────────────────────────────────────────────────

function _closeStyleList(modalElement) {
  _renaming?.finish(true);
  _stylesListProject = null;
  _stylesListLangId = null;
  closeModal(modalElement);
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

  // undo / redo work while it is open, the view calls refreshStyleListModal()
  element.dataset.historyAware = '';
  element.querySelector('[data-style-list-search]')?.addEventListener('input', () => _renderStyleList(element));

  const close = () => _closeStyleList(element);
  element.querySelector('[data-modal-primary]')?.addEventListener('click', close);
  element.querySelector('[data-modal-close]')?.addEventListener('click', close);

  // Shift shows the quick actions of a row instead of "⋯" (like the doc editor sidebar);
  // listeners leave with the modal (the view removes it on destroy)
  const onShiftKey = event => {
    if (!element.isConnected) {
      document.removeEventListener('keydown', onShiftKey);
      document.removeEventListener('keyup', onShiftKey);
      window.removeEventListener('blur', onShiftReset);
      return;
    }
    if (event.key === 'Shift')
      element.classList.toggle('style-list--shift', event.type === 'keydown');
  };
  const onShiftReset = () => element.classList.remove('style-list--shift');
  document.addEventListener('keydown', onShiftKey);
  document.addEventListener('keyup', onShiftKey);
  window.addEventListener('blur', onShiftReset);

  element.querySelector('[data-style-list-import]')?.addEventListener('click', () => {
    const payload = { projectId: _stylesListProject?.id, langId: _stylesListLangId };
    close();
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

    // the search could hide the new style
    const searchInput = element.querySelector('[data-style-list-search]');
    if (searchInput)
      searchInput.value = '';
    _renderStyleList(element);
    _renameStyle(element, style.id);
  });

  element.querySelector('[data-style-list]')?.addEventListener('click', event => {
    const row = event.target.closest('[data-style-row]');
    if (!row || row.classList.contains('is-renaming'))
      return;

    const styleId = row.dataset.styleRow;
    const button = event.target.closest('[data-style-action]');
    if (!button) {
      _openStyleEditor(element, styleId);
      return;
    }

    event.stopPropagation();
    switch (button.dataset.styleAction) {
      case 'menu':      toggleMenu(button, () => _styleMenuItems(element, styleId), 'end', 'dropdown--compact'); break;
      case 'rename':    _renameStyle(element, styleId); break;
      case 'duplicate': _duplicateStyle(element, styleId); break;
      case 'export':    _exportStyle(styleId); break;
      case 'delete':    _deleteStyle(element, styleId); break;
    }
  });

  return element;
}
