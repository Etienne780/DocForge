import { escapeHTML } from '@common/Common.js';
import { Dropdown } from '@common/Dropdown.js';

/**
 * SearchDropdown - Dropdown with a search field and a list driven by the keyboard (base of SearchSelect and
 * EntryPicker). Up / Down move the highlight, Enter picks, Escape / Tab close.
 *
 * Subclasses: _buildItems(query), _pick(item), _renderButton(); optional _isSelected(item), _emptyText(query),
 * _firstIndex(query).
 * Item: { label, hint?, hintError?: boolean, isGroup?: boolean, selectable: boolean, depth?: number }
 */
export class SearchDropdown extends Dropdown {
  /**
   * @param {HTMLElement} container
   * @param {Object} options - Dropdown options plus:
   * @param {string} [options.searchPlaceholder]
   */
  constructor(container, { searchPlaceholder = '', panelClassName = '', ...options } = {}) {
    super(container, { ...options, panelClassName: `popup-panel--search ${panelClassName}` });
    this._items = [];
    this._highlighted = -1;

    this._panel.innerHTML = `
      <input type="text" class="popup-panel__search" placeholder="${escapeHTML(searchPlaceholder)}" autocomplete="off" spellcheck="false">
      <div class="popup-panel__list" role="listbox"></div>`;
    this._search = this._panel.querySelector('.popup-panel__search');
    this._list = this._panel.querySelector('.popup-panel__list');

    this._search.addEventListener('input', () => this._renderList());
    this._list.addEventListener('mousedown', event => event.preventDefault()); // keep the focus in the search
    this._list.addEventListener('click', event => {
      const row = event.target.closest('[data-picker-index]');
      if (row)
        this._pick(this._items[Number(row.dataset.pickerIndex)]);
    });
    this._list.addEventListener('mousemove', event => {
      const row = event.target.closest('[data-picker-index]');
      if (row)
        this._highlight(Number(row.dataset.pickerIndex), false);
    });
  }

  /** Re-reads the options (e.g. after they changed). */
  refresh() {
    this._renderButton();
    if (this.isOpen())
      this._renderList();
  }

  _renderPanel() {
    this._search.value = '';
    this._renderList();
  }

  _onOpen() {
    this._search.focus();
  }

  _renderList() {
    const query = this._search.value.trim();
    this._items = this._buildItems(query);

    this._list.innerHTML = '';
    if (!this._items.length) {
      this._list.innerHTML = `<div class="popup-empty">${escapeHTML(this._emptyText(query))}</div>`;
      this._highlighted = -1;
      return;
    }

    this._items.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = item.isGroup ? 'popup-group' : 'popup-row';
      if (item.selectable) {
        row.dataset.pickerIndex = String(index);
        row.setAttribute('role', 'option');
        row.classList.add('popup-row--selectable');
      }
      if (item.depth)
        row.style.paddingLeft = `calc(var(--spacing-s) + ${Math.min(item.depth, 10)} * var(--spacing-m))`;
      row.innerHTML = `<span class="popup-row__name">${escapeHTML(item.label)}</span>`
        + (item.hint ? `<span class="popup-row__hint${item.hintError ? ' text-error' : ''}">${escapeHTML(item.hint)}</span>` : '');
      if (this._isSelected(item))
        row.classList.add('popup-row--selected');
      this._list.append(row);
    });

    // start at the selected item, while searching at the first match
    const selectedIndex = this._items.findIndex(item => item.selectable && this._isSelected(item));
    this._highlight(!query && selectedIndex !== -1 ? selectedIndex : this._firstIndex(query), true);
  }

  _isSelected() {
    return false;
  }

  _emptyText() {
    return '';
  }

  _firstIndex() {
    return this._items.findIndex(item => item.selectable);
  }

  _highlight(index, scroll) {
    this._list.querySelector('.popup-row--highlighted')?.classList.remove('popup-row--highlighted');
    this._highlighted = index;
    const row = this._list.querySelector(`[data-picker-index="${index}"]`);
    row?.classList.add('popup-row--highlighted');
    if (scroll)
      row?.scrollIntoView({ block: 'nearest' });
  }

  _moveHighlight(direction) {
    let index = this._highlighted;
    do {
      index += direction;
    } while (index >= 0 && index < this._items.length && !this._items[index].selectable);
    if (index >= 0 && index < this._items.length)
      this._highlight(index, true);
  }

  _onKeyDown(event) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this._moveHighlight(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this._moveHighlight(-1);
        break;
      case 'Enter':
        event.preventDefault();
        event.stopPropagation();
        if (this._items[this._highlighted]?.selectable)
          this._pick(this._items[this._highlighted]);
        break;
      default:
        super._onKeyDown(event);
    }
  }
}
