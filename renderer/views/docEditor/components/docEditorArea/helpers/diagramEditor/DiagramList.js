import { escapeHTML } from '@common/Common.js';
import { DragDropHelper } from '@common/DragDropHelper.js';
import { getGripIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`diagramEditor.list.${key}`));

/**
 * @typedef {Object} DiagramListField
 * @property {string} key - property of the item
 * @property {'text'|'area'|'select'} type - area: text with line breaks
 * @property {string} [label] - title / placeholder
 * @property {string} [placeholder] - overrides label as placeholder
 * @property {'id'|'short'|'grow'} [size]
 * @property {() => Array<{ value: string, label: string }>} [options] - select
 * @property {(value: any, item: Object) => boolean} [valid] - false marks the field
 * @property {boolean} [rerender] - a change renders the row again (other fields depend on it)
 */

/**
 * DiagramList - a list of entries in the diagram editor: every row has fields, a grip to drag it to another
 * place and buttons to insert and remove it. Changes go into the items (the array is changed in place) and call onChange.
 */
export class DiagramList {
  /**
   * @param {object} options
   * @param {Object[]} options.items
   * @param {(item: Object) => DiagramListField[]} options.fields
   * @param {(after: Object|null) => Object|Object[]|null} options.create - new item(s) for the + of a row
   * @param {(item: Object) => string} [options.rowLabel] - small label at the start of a row
   * @param {(index: number) => number} [options.depth] - indent of a row
   * @param {(item: Object) => void} [options.onRemove] - before an item is removed (e.g. remove what uses it)
   * @param {(change: { structural: boolean, item?: Object, key?: string }) => void} options.onChange
   * @param {string} [options.empty] - text of an empty list
   */
  constructor({ items, fields, create, rowLabel = null, depth = null, onRemove = () => {}, onChange, empty = '' }) {
    Object.assign(this, { items, fields, create, rowLabel, depth, onRemove, onChange, empty });
    this.element = document.createElement('div');
    this.element.className = 'dg-list';
    this._bind();
    this._dnd = new DragDropHelper(this.element, {
      itemSelector: '.dg-list__row',
      handleSelector: '.dg-list__grip',
      idAttribute: 'row',
      // the preview of the diagram editor stays over the lists (sticky)
      getScrollTop: () => this.element.closest('.dg-edit')?.querySelector('.dg-edit__preview')?.getBoundingClientRect().bottom ?? null,
      onReorder: (from, to) => {
        const [item] = this.items.splice(from, 1);
        this.items.splice(to, 0, item);
        this.render();
        this.onChange({ structural: true });
      },
    });
    this.render();
  }

  /** Renders all rows again. */
  render() {
    const active = document.activeElement;
    const focused = this.element.contains(active)
      ? { row: active.closest('[data-row]')?.dataset.row, field: active.dataset.field }
      : null;
    this.element.innerHTML = this.items.length
      ? this.items.map((item, index) => this._rowHTML(item, index)).join('')
      : `<div class="list-message">${escapeHTML(this.empty)}</div>`;
    if (focused?.field)
      this.element.querySelector(`[data-row="${focused.row ?? ''}"] [data-field="${focused.field}"]`)?.focus();
  }

  /** Updates the options of the selects (names of other entries changed), keeps the values. */
  refreshOptions() {
    this.element.querySelectorAll('select[data-field]').forEach(select => {
      const item = this.items[Number(select.closest('[data-row]').dataset.row)];
      const field = this.fields(item).find(f => f.key === select.dataset.field);
      const html = _optionsHTML(field, item[field.key]);
      // the serialized options differ from the written ones: compare with the last written
      if (select._optionsHTML !== html) {
        select.innerHTML = html;
        select._optionsHTML = html;
      }
    });
  }

  /** Marks the invalid fields; returns the first one (null: all valid). */
  validate() {
    let first = null;
    this.items.forEach((item, index) => {
      for (const field of this.fields(item)) {
        const ok = !field.valid || field.valid(item[field.key], item);
        const input = this.element.querySelector(`[data-row="${index}"] [data-field="${field.key}"]`);
        input?.classList.toggle('structure-edit__invalid', !ok);
        if (!ok && input && !first)
          first = input;
      }
    });
    return first;
  }

  /** Adds items at the end (or after `after`). */
  add(items, after = null) {
    const list = Array.isArray(items) ? items : [items];
    const at = after ? this.items.indexOf(after) + 1 : this.items.length;
    this.items.splice(at, 0, ...list);
    this.render();
    this.element.querySelector(`[data-row="${at}"] [data-field]`)?.focus();
    this.onChange({ structural: true });
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _rowHTML(item, index) {
    const depth = Math.min(this.depth?.(index) ?? 0, 6);
    const label = this.rowLabel?.(item);
    const fields = this.fields(item).map(field => _fieldHTML(field, item)).join('');
    return `
      <div class="dg-list__row${depth ? ` dg-list__row--depth-${depth}` : ''}" data-row="${index}">
        <span class="dg-list__grip" title="${tx('drag')}" aria-hidden="true">${getGripIcon()}</span>
        ${label ? `<span class="dg-list__label">${escapeHTML(label)}</span>` : ''}
        ${fields}
        <span class="dg-list__buttons">
          ${_button('insert', '+', tx('insert'))}
          ${_button('remove', getTrashIcon(), tx('remove'))}
        </span>
      </div>`;
  }

  _bind() {
    const itemOf = target => {
      const row = target.closest('[data-row]');
      return row ? this.items[Number(row.dataset.row)] : null;
    };
    const update = (target, value) => {
      const item = itemOf(target);
      const key = target.dataset.field;
      item[key] = value;
      target.classList.remove('structure-edit__invalid');
      const field = this.fields(item).find(f => f.key === key);
      if (field?.rerender)
        this.render();
      this.onChange({ structural: false, item, key });
    };

    // only draggable while the grip is held: text in the fields stays selectable
    this.element.addEventListener('mousedown', event => {
      const grip = event.target.closest('.dg-list__grip');
      if (grip)
        grip.closest('[data-row]').draggable = true;
    });
    const stopDrag = () => this.element.querySelectorAll('[draggable="true"]').forEach(row => { row.draggable = false; });
    this.element.addEventListener('mouseup', stopDrag);
    this.element.addEventListener('dragend', stopDrag);

    this.element.addEventListener('input', event => {
      const target = event.target.closest('[data-field]');
      if (target && target.tagName !== 'SELECT')
        update(target, target.value);
    });
    this.element.addEventListener('change', event => {
      const target = event.target.closest('select[data-field]');
      if (target)
        update(target, target.value);
    });
    this.element.addEventListener('click', event => {
      const button = event.target.closest('[data-list-action]');
      if (button)
        this._action(button.dataset.listAction, itemOf(button));
    });
  }

  _action(action, item) {
    if (action === 'insert') {
      const created = this.create(item);
      if (created)
        this.add(created, item);
      return;
    } else if (action === 'remove') {
      this.onRemove(item);
      const at = this.items.indexOf(item);
      if (at >= 0)
        this.items.splice(at, 1);
      this.render();
    }
    this.onChange({ structural: true });
  }
}

function _button(action, label, title) {
  return `<button class="table-grid__button" data-list-action="${action}" title="${title}" aria-label="${title}">${label}</button>`;
}

function _optionsHTML(field, value) {
  return field.options().map(option =>
    `<option value="${escapeHTML(option.value)}"${option.value === String(value ?? '') ? ' selected' : ''}>${escapeHTML(option.label)}</option>`).join('');
}

function _fieldHTML(field, item) {
  const value = item[field.key];
  const size = ` dg-list__field--${field.size ?? 'short'}`;
  const title = field.label ? ` title="${escapeHTML(field.label)}" aria-label="${escapeHTML(field.label)}"` : '';
  const placeholder = escapeHTML(field.placeholder ?? field.label ?? '');
  const invalid = field.valid && !field.valid(value, item) ? ' structure-edit__invalid' : '';
  switch (field.type) {
    case 'select':
      return `<select class="structure-edit__select dg-list__field${size}${invalid}" data-field="${field.key}"${title}>${_optionsHTML(field, value)}</select>`;
    case 'area':
      return `<textarea class="form-input dg-list__field dg-list__area${size}${invalid}" data-field="${field.key}" rows="1"
        placeholder="${placeholder}" spellcheck="false"${title}>${escapeHTML(value ?? '')}</textarea>`;
    default:
      return `<input class="form-input dg-list__field${size}${invalid}" data-field="${field.key}" value="${escapeHTML(value ?? '')}"
        placeholder="${placeholder}" spellcheck="false" autocomplete="off"${title}>`;
  }
}
