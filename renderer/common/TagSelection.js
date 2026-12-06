import { escapeHTML } from '@common/Common.js';
import { addCheckboxEventListener, setCheckBox } from '@common/UIUtils.js';
import { getTagCompletionItems } from '@common/TagExpressionInput.js';
import { normalizeTagName } from '@core/tags/TagExpression.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`tags.select.${key}`));

/**
 * "Everything" / "Selected tags" switch with a searchable tag list.
 * Value: sorted tag names, null = everything. The tag choice is kept while "Everything" is selected.
 *
 * @example
 *   const selection = new TagSelection(container, { getProject, onChange: tags => ... });
 *   selection.setValue(['public']);
 */
export class TagSelection {
  /**
   * @param {HTMLElement} container
   * @param {Object} options
   * @param {() => Object|null} options.getProject
   * @param {string} [options.everythingHint] - text below the switch for "Everything"
   * @param {string} [options.selectedHint] - for "Selected tags"
   * @param {(tags: string[]|null) => void} [options.onChange]
   */
  constructor(container, { getProject, everythingHint = '', selectedHint = '', onChange = () => {} }) {
    this._getProject = getProject;
    this._hints = { all: everythingHint, tags: selectedHint };
    this._onChange = onChange;
    this._selected = new Set();
    this._filtered = false;
    this._cleanups = [];

    this._root = document.createElement('div');
    this._root.className = 'tag-select';
    this._root.innerHTML = `
      <div class="segmented segmented--fill" role="radiogroup">
        <button type="button" class="segmented__button" data-mode="all" role="radio">${tx('everything')}</button>
        <button type="button" class="segmented__button" data-mode="tags" role="radio">${tx('selected')}</button>
      </div>
      <p class="tag-select_hint" data-role="hint"></p>
      <div class="tag-select_box" data-role="box">
        <div class="tag-select_toolbar">
          <input type="text" class="tag-select_search" data-role="search" placeholder="${tx('search')}" spellcheck="false" autocomplete="off">
          <button type="button" class="tag-select_link" data-select="all">${tx('selectAll')}</button>
          <button type="button" class="tag-select_link" data-select="none">${tx('selectNone')}</button>
        </div>
        <div class="tag-select_list" data-role="list"></div>
      </div>`;
    container.append(this._root);

    this._list = this._root.querySelector('[data-role="list"]');
    this._box = this._root.querySelector('[data-role="box"]');
    this._hint = this._root.querySelector('[data-role="hint"]');
    this._search = this._root.querySelector('[data-role="search"]');

    this._root.querySelectorAll('[data-mode]').forEach(button => {
      button.addEventListener('click', () => this._apply(button.dataset.mode === 'tags'));
    });
    this._root.querySelectorAll('[data-select]').forEach(button => {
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

  /** @returns {string[]|null} */
  getValue() {
    return this._filtered ? [...this._selected].sort() : null;
  }

  /** Re-reads the project tags, clears the search. @param {string[]|null} tags */
  setValue(tags) {
    this._filtered = tags !== null && tags !== undefined;
    if (this._filtered)
      this._selected = new Set(tags);
    this._search.value = '';
    this._renderTags();
    this._renderMode();
  }

  destroy() {
    this._cleanups.forEach(cleanup => cleanup());
    this._root.remove();
  }

  /** @param {boolean} filtered */
  _apply(filtered) {
    this._filtered = filtered;
    this._renderMode();
    this._onChange(this.getValue());
  }

  _renderMode() {
    this._root.querySelectorAll('[data-mode]').forEach(button => {
      const active = (button.dataset.mode === 'tags') === this._filtered;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    this._hint.textContent = this._hints[this._filtered ? 'tags' : 'all'];
    this._hint.classList.toggle('hidden', !this._hint.textContent);
    this._box.classList.toggle('is-inactive', !this._filtered);
  }

  _renderTags() {
    this._cleanups.forEach(cleanup => cleanup());
    this._cleanups = [];

    const items = getTagCompletionItems(this._getProject());
    this._box.classList.toggle('is-empty', !items.length);
    if (!items.length) {
      this._list.innerHTML = `<span class="tag-select_empty">${tx('noTags')}</span>`;
      return;
    }

    this._list.innerHTML = items.map(item => {
      const name = normalizeTagName(item.label);
      const checked = this._selected.has(name);
      const search = `${item.label} ${item.detail ?? ''}`.toLowerCase();
      return `
        <div class="tag-select_row" data-row data-search="${escapeHTML(search)}">
          <button type="button" class="checkbox-element checkbox-element--small${checked ? ' checked' : ''}" data-checkbox="${checked}" data-name="${escapeHTML(name)}" aria-label="${escapeHTML(item.label)}"></button>
          <span class="tag-select_dot" data-tag="${escapeHTML(name)}"></span>
          <span class="tag-select_name">${escapeHTML(item.label)}</span>
          <span class="tag-select_description" title="${escapeHTML(item.detail ?? '')}">${escapeHTML(item.detail ?? '')}</span>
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
