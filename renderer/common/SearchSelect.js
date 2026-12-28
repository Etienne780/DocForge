import { SearchDropdown } from '@common/SearchDropdown.js';
import { t } from '@core/i18n/I18n.js';

/**
 * SearchSelect - a select-like button that opens a searchable list of options (@common/SearchDropdown.js).
 * Optionally a typed name that is no option yet can be created (e.g. a custom token type).
 *
 * Option: { value: string|null, label: string, hint?: string, group?: string }
 *
 * @example
 *   const select = new SearchSelect(container, { getOptions: () => [...], onChange: value => ... });
 *   select.setValue('keyword');
 */
export class SearchSelect extends SearchDropdown {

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
    super(container, { id, className, searchPlaceholder: t('common.searchSelect.search') });
    this._getOptions = getOptions;
    this._placeholder = placeholder;
    this._create = create;
    this._onChange = onChange;
    this._value = null;
    this._renderButton();
  }

  getValue() {
    return this._value;
  }

  /** @param {string|null} value */
  setValue(value) {
    this._value = value ?? null;
    this._renderButton();
  }

  _renderButton() {
    const option = this._getOptions().find(o => o.value === this._value);
    const label = option ? option.label : (this._value ?? null);
    this._setLabel(label ?? this._placeholder, label == null);
  }

  _buildItems(query) {
    const lower = query.toLowerCase();
    const options = this._getOptions().filter(o => !lower
      || o.label.toLowerCase().includes(lower)
      || (o.hint ?? '').toLowerCase().includes(lower));

    const items = [];
    let group = null;
    for (const option of options) {
      if (option.group && option.group !== group) {
        group = option.group;
        items.push({ isGroup: true, label: group, selectable: false });
      }
      items.push({ ...option, selectable: true });
    }

    // typed text that is no option yet -> "Create …"
    if (this._create && query && !this._getOptions().some(o => o.label.toLowerCase() === lower || o.value === query)) {
      const error = this._create.validate(query);
      items.push({ isCreate: true, value: query, label: this._create.label(query), hint: error, hintError: true, selectable: !error });
    }
    return items;
  }

  _isSelected(item) {
    return !item.isGroup && !item.isCreate && item.value === this._value;
  }

  _emptyText() {
    return t('common.searchSelect.empty');
  }

  _pick(item) {
    this._value = item.value ?? null;
    this._renderButton();
    this.close({ focusButton: true });
    this._onChange(this._value);
  }
}
