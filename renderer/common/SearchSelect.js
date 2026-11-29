import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';

/**
 * SearchSelect - a select-like button that opens a searchable list of options
 * (same look as EntryPicker). Optionally a typed name that is no option yet can
 * be created (e.g. a custom token type).
 *
 * Option: { value: string|null, label: string, hint?: string, group?: string }
 * Keyboard: Up / Down move the highlight, Enter picks, Escape / Tab close.
 *
 * @example
 *   const select = new SearchSelect(container, { getOptions: () => [...], onChange: value => ... });
 *   select.setValue('keyword');
 */
export class SearchSelect {

  /**
   * @param {HTMLElement} container - the button is appended here
   * @param {Object} options
   * @param {() => Array<Object>} options.getOptions
   * @param {string} [options.placeholder]
   * @param {string} [options.id] - id of the button (for a <label for>)
   * @param {string} [options.className] - extra class of the button
   * @param {{ validate: (name: string) => string|null, label: (name: string) => string }} [options.create]
   *        allows creating the typed text: validate returns an error text or null
   * @param {(value: string|null) => void} [options.onChange]
   */
  constructor(container, { getOptions, placeholder = t('common.searchSelect.placeholder'), id = null, className = '', create = null, onChange = () => {} }) {
    this._getOptions = getOptions;
    this._placeholder = placeholder;
    this._create = create;
    this._onChange = onChange;
    this._value = null;
    this._items = [];
    this._highlighted = -1;

    this._button = document.createElement('button');
    this._button.type = 'button';
    this._button.className = `entry-picker__button ${className}`.trim();
    this._button.setAttribute('aria-haspopup', 'listbox');
    if (id)
      this._button.id = id;
    this._button.addEventListener('click', () => this.isOpen() ? this.close() : this.open());
    this._button.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.open();
      }
    });
    container.append(this._button);

    this._panel = document.createElement('div');
    this._panel.className = 'entry-picker__panel hidden';
    this._panel.innerHTML = `
      <input type="text" class="entry-picker__search" placeholder="${escapeHTML(t('common.searchSelect.search'))}" autocomplete="off" spellcheck="false">
      <div class="entry-picker__list" role="listbox"></div>`;
    this._search = this._panel.querySelector('.entry-picker__search');
    this._list = this._panel.querySelector('.entry-picker__list');

    this._search.addEventListener('input', () => this._renderList());
    this._panel.addEventListener('keydown', event => this._onKeyDown(event));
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

    this._onOutside = event => {
      if (!this._panel.contains(event.target) && !this._button.contains(event.target))
        this.close();
    };
    this._onViewportChange = () => this.close();
    this._onScroll = event => {
      if (!this._panel.contains(event.target))
        this.close();
    };

    this._renderButton();
  }

  /** @returns {HTMLButtonElement} */
  get button() {
    return this._button;
  }

  getValue() {
    return this._value;
  }

  /** @param {string|null} value */
  setValue(value) {
    this._value = value ?? null;
    this._renderButton();
  }

  /** Re-reads the options (e.g. after they changed). */
  refresh() {
    this._renderButton();
    if (this.isOpen())
      this._renderList();
  }

  setDisabled(disabled) {
    this._button.disabled = !!disabled;
    if (disabled)
      this.close();
  }

  isOpen() {
    return !this._panel.classList.contains('hidden');
  }

  open() {
    if (this.isOpen() || this._button.disabled)
      return;

    document.body.append(this._panel);
    this._panel.classList.remove('hidden');
    this._search.value = '';
    this._renderList();
    this._place();
    this._search.focus();
    this._button.setAttribute('aria-expanded', 'true');

    document.addEventListener('mousedown', this._onOutside, true);
    window.addEventListener('resize', this._onViewportChange);
    window.addEventListener('scroll', this._onScroll, true);
  }

  close({ focusButton = false } = {}) {
    if (!this.isOpen())
      return;

    this._panel.classList.add('hidden');
    this._panel.remove();
    this._button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', this._onOutside, true);
    window.removeEventListener('resize', this._onViewportChange);
    window.removeEventListener('scroll', this._onScroll, true);
    if (focusButton)
      this._button.focus();
  }

  destroy() {
    this.close();
    this._button.remove();
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _renderButton() {
    const option = this._getOptions().find(o => o.value === this._value);
    const label = option ? option.label : (this._value ?? null);
    this._button.textContent = label ?? this._placeholder;
    this._button.classList.toggle('entry-picker__button--empty', label == null);
    this._button.title = label ?? '';
  }

  _renderList() {
    const query = this._search.value.trim();
    const lower = query.toLowerCase();
    const options = this._getOptions().filter(o => !lower
      || o.label.toLowerCase().includes(lower)
      || (o.hint ?? '').toLowerCase().includes(lower));

    this._items = [];
    let group = null;
    for (const option of options) {
      if (option.group && option.group !== group) {
        group = option.group;
        this._items.push({ isGroup: true, label: group });
      }
      this._items.push({ ...option, selectable: true });
    }

    // typed text that is no option yet -> "Create …"
    this._createError = null;
    if (this._create && query && !this._getOptions().some(o => o.label.toLowerCase() === lower || o.value === query)) {
      this._createError = this._create.validate(query);
      this._items.push({ isCreate: true, value: query, label: this._create.label(query), selectable: !this._createError });
    }

    this._list.innerHTML = '';
    if (!this._items.length) {
      this._list.innerHTML = `<div class="entry-picker__empty">${escapeHTML(t('common.searchSelect.empty'))}</div>`;
      this._highlighted = -1;
      return;
    }

    this._items.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = item.isGroup ? 'entry-picker__tab' : 'entry-picker__item';
      if (item.selectable) {
        row.dataset.pickerIndex = String(index);
        row.setAttribute('role', 'option');
        row.classList.add('entry-picker__row--selectable');
      }
      if (item.isCreate) {
        row.innerHTML = `<span class="entry-picker__name">${escapeHTML(item.label)}</span>`
          + (this._createError ? `<span class="entry-picker__hint text-error">${escapeHTML(this._createError)}</span>` : '');
      } else {
        row.innerHTML = `<span class="entry-picker__name">${escapeHTML(item.label)}</span>`
          + (item.hint ? `<span class="entry-picker__hint">${escapeHTML(item.hint)}</span>` : '');
      }
      if (!item.isGroup && !item.isCreate && item.value === this._value)
        row.classList.add('entry-picker__row--selected');
      this._list.append(row);
    });

    const selectedIndex = this._items.findIndex(item => item.selectable && !item.isCreate && item.value === this._value);
    const firstIndex = this._items.findIndex(item => item.selectable);
    this._highlight(!query && selectedIndex !== -1 ? selectedIndex : firstIndex, true);
  }

  _highlight(index, scroll) {
    this._list.querySelector('.entry-picker__row--highlighted')?.classList.remove('entry-picker__row--highlighted');
    this._highlighted = index;
    const row = this._list.querySelector(`[data-picker-index="${index}"]`);
    row?.classList.add('entry-picker__row--highlighted');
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
      case 'Escape':
        // only the select closes, not the modal around it
        event.preventDefault();
        event.stopPropagation();
        this.close({ focusButton: true });
        break;
      case 'Tab':
        this.close();
        break;
    }
  }

  _pick(item) {
    this._value = item.value ?? null;
    this._renderButton();
    this.close({ focusButton: true });
    this._onChange(this._value);
  }

  /** Below the button (or above if there is more room), inside the window. */
  _place() {
    const rect = this._button.getBoundingClientRect();
    const margin = parseFloat(getComputedStyle(this._panel).getPropertyValue('--dropdown-viewport-margin')) || 12;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const gap = 4;

    const width = Math.min(Math.max(rect.width, 220), viewportWidth - 2 * margin);
    this._panel.style.width = `${width}px`;
    this._panel.style.left = `${Math.max(margin, Math.min(rect.left, viewportWidth - width - margin))}px`;

    const spaceBelow = viewportHeight - margin - rect.bottom - gap;
    const spaceAbove = rect.top - margin - gap;
    const below = spaceBelow >= 240 || spaceBelow >= spaceAbove;
    this._panel.style.maxHeight = `${Math.max(below ? spaceBelow : spaceAbove, 120)}px`;
    this._panel.style.top = below ? `${rect.bottom + gap}px` : '';
    this._panel.style.bottom = below ? '' : `${viewportHeight - rect.top + gap}px`;
  }
}
