import { buildDoneModal, openModal } from '@core/ModalBuilder.js';
import { session } from '@core/SessionState.js';
import { escapeHTML } from '@common/Common.js';
import { addCheckboxEventListener, setCheckBox } from '@common/UIUtils.js';
import { getTagCompletionItems } from '@common/TagExpressionInput.js';
import { normalizeTagName } from '@core/tags/TagExpression.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`tags.preview.${key}`));

/** Active tags of the preview filter, null: unfiltered. */
export function getPreviewActiveTags() {
  return session.get('previewTagFilter')?.tags ?? null;
}

/**
 * Tag filter of the preview (session.previewTagFilter), applies live.
 * The tag choice is kept while "Everything" is selected.
 */
export class PreviewFilterModal {
  /** @param {string} id @param {{ getProject: () => Object|null }} options */
  constructor(id, { getProject }) {
    this._getProject = getProject;
    this._selected = new Set();
    this._cleanups = [];

    this._modal = buildDoneModal(id, {
      title: t('tags.preview.title'),
      bodyHTML: `
        <div class="preview-filter_mode" role="radiogroup">
          <button type="button" class="preview-filter_mode-button" data-mode="all" role="radio">${tx('everything')}</button>
          <button type="button" class="preview-filter_mode-button" data-mode="tags" role="radio">${tx('selected')}</button>
        </div>
        <p class="preview-filter_hint" data-role="hint"></p>
        <div class="preview-filter_box" data-role="box">
          <div class="preview-filter_toolbar">
            <input type="text" class="preview-filter_search" data-role="search" placeholder="${tx('search')}" spellcheck="false" autocomplete="off">
            <button type="button" class="preview-filter_link" data-select="all">${tx('selectAll')}</button>
            <button type="button" class="preview-filter_link" data-select="none">${tx('selectNone')}</button>
          </div>
          <div class="preview-filter_list" data-role="list"></div>
        </div>`,
      wide: 's',
    });

    this._list = this._modal.querySelector('[data-role="list"]');
    this._box = this._modal.querySelector('[data-role="box"]');
    this._hint = this._modal.querySelector('[data-role="hint"]');
    this._search = this._modal.querySelector('[data-role="search"]');

    this._modal.querySelectorAll('[data-mode]').forEach(button => {
      button.addEventListener('click', () => this._apply(button.dataset.mode === 'tags'));
    });
    this._modal.querySelectorAll('[data-select]').forEach(button => {
      button.addEventListener('click', () => this._selectVisible(button.dataset.select === 'all'));
    });
    this._search.addEventListener('input', () => this._filterRows());
    // Escape clears the search first, the modal stays open
    this._search.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this._search.value)
        return;
      event.preventDefault();
      event.stopPropagation();
      this._search.value = '';
      this._filterRows();
    });
    // the whole row toggles
    this._list.addEventListener('click', event => {
      const row = event.target.closest('[data-row]');
      if (row && !event.target.closest('.checkbox-element'))
        row.querySelector('.checkbox-element')?.click();
    });
  }

  open() {
    const tags = getPreviewActiveTags();
    if (tags)
      this._selected = new Set(tags);
    this._search.value = '';
    this._renderTags();
    this._renderMode();
    openModal(this._modal);
  }

  destroy() {
    this._cleanups.forEach(cleanup => cleanup());
    this._modal?.remove();
  }

  /** @param {boolean} filtered */
  _apply(filtered) {
    session.set('previewTagFilter', filtered ? { tags: [...this._selected].sort() } : null);
    this._renderMode();
  }

  _renderMode() {
    const filtered = getPreviewActiveTags() !== null;
    this._modal.querySelectorAll('[data-mode]').forEach(button => {
      const active = (button.dataset.mode === 'tags') === filtered;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    this._hint.textContent = t(filtered ? 'tags.preview.selectedDescription' : 'tags.preview.everythingDescription');
    this._box.classList.toggle('is-inactive', !filtered);
  }

  _renderTags() {
    this._cleanups.forEach(cleanup => cleanup());
    this._cleanups = [];

    const items = getTagCompletionItems(this._getProject());
    this._box.classList.toggle('is-empty', !items.length);
    if (!items.length) {
      this._list.innerHTML = `<span class="preview-filter_empty">${tx('noTags')}</span>`;
      return;
    }

    this._list.innerHTML = items.map(item => {
      const name = normalizeTagName(item.label);
      const checked = this._selected.has(name);
      const search = `${item.label} ${item.detail ?? ''}`.toLowerCase();
      return `
        <div class="preview-filter_row" data-row data-search="${escapeHTML(search)}">
          <button type="button" class="checkbox-element checkbox-element--small${checked ? ' checked' : ''}" data-checkbox="${checked}" data-name="${escapeHTML(name)}" aria-label="${escapeHTML(item.label)}"></button>
          <span class="preview-filter_dot" data-tag="${escapeHTML(name)}"></span>
          <span class="preview-filter_name">${escapeHTML(item.label)}</span>
          <span class="preview-filter_description" title="${escapeHTML(item.detail ?? '')}">${escapeHTML(item.detail ?? '')}</span>
        </div>`;
    }).join('');

    // a tag click selects the tag mode
    this._list.querySelectorAll('[data-name]').forEach(box => {
      this._cleanups.push(addCheckboxEventListener(box, checked => {
        if (checked)
          this._selected.add(box.dataset.name);
        else
          this._selected.delete(box.dataset.name);
        if (!this._bulk)
          this._apply(true);
      }));
    });
  }

  _filterRows() {
    const query = this._search.value.trim().toLowerCase();
    this._list.querySelectorAll('[data-row]').forEach(row => {
      row.classList.toggle('hidden', Boolean(query) && !row.dataset.search.includes(query));
    });
  }

  /** All / none of the rows that match the search. */
  _selectVisible(checked) {
    this._bulk = true;
    this._list.querySelectorAll('[data-row]:not(.hidden) [data-name]').forEach(box => setCheckBox(box, checked));
    this._bulk = false;
    this._apply(true);
  }
}
