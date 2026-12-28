import { escapeHTML } from '@common/Common.js';
import { Dropdown } from '@common/Dropdown.js';
import { startInlineRename } from '@common/InlineRename.js';
import { getEditIcon, getCopyIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

/**
 * ItemMenu - Dropdown (@common/Dropdown.js) to manage a list of named items (examples of a language,
 * export profiles): pick one, rename it inline, duplicate, delete, plus actions at the bottom (e.g. "New").
 * The row actions show on hover.
 *
 * Item: { id, name, meta?: string (right, hidden on hover), badgeHTML?: string (after the name) }
 * Footer action: { id, label, iconHTML?, isEnabled?: () => boolean, onClick: () => void, keepOpen?: boolean }
 *
 * @example
 *   const menu = new ItemMenu(container, { header: 'Examples', getItems, getCurrentId, onSelect, onRename, ... });
 *   menu.render(); // after the items or the current one changed
 */
export class ItemMenu extends Dropdown {
  /**
   * @param {HTMLElement} container - the button is put in here
   * @param {Object} options
   * @param {() => Array<Object>} options.getItems
   * @param {() => string|null} options.getCurrentId
   * @param {(id: string|null) => void} options.onSelect - null: the "none" row
   * @param {string} [options.header] - text above the list
   * @param {string} [options.iconHTML] - icon in front of the name on the button
   * @param {string} [options.emptyLabel] - button text without a current item
   * @param {string|null} [options.noneLabel] - first row that picks no item (onSelect(null))
   * @param {(item: Object|null) => string} [options.getLabel] - button text, default the name / emptyLabel
   * @param {((id: string, name: string) => void)|null} [options.onRename]
   * @param {((id: string) => void)|null} [options.onDuplicate]
   * @param {((id: string) => void)|null} [options.onDelete]
   * @param {Array<Object>} [options.footer]
   */
  constructor(container, {
    getItems, getCurrentId, onSelect,
    header = '', iconHTML = '', emptyLabel = '', noneLabel = null, getLabel = null,
    onRename = null, onDuplicate = null, onDelete = null, footer = [],
  }) {
    super(container, { iconHTML, popup: 'menu', panelClassName: 'item-menu', minWidth: 300, fixedWidth: false });
    this._options = { getItems, getCurrentId, onSelect, header, noneLabel, onRename, onDuplicate, onDelete, footer };
    this._getLabel = getLabel ?? (item => item?.name ?? emptyLabel);
    this._renaming = null;

    this._panel.setAttribute('role', 'menu');
    this._panel.addEventListener('click', event => this._onMenuClick(event));
    this.render();
  }

  /** Button (name) and, if open, the list. */
  render() {
    const current = this._options.getItems().find(item => item.id === this._options.getCurrentId()) ?? null;
    this._setLabel(this._getLabel(current));
    if (this.isOpen() && !this._renaming)
      this._renderPanel();
  }

  /** Opens the list and starts renaming an item (e.g. right after creating it). */
  startRename(id) {
    this.open();
    this._startRename(this._panel.querySelector(`[data-item-id="${CSS.escape(id)}"]`));
  }

  _onClose() {
    this._renaming?.finish(true);
  }

  _onKeyDown(event) {
    // the rename input handles its own keys
    if (!this._renaming)
      super._onKeyDown(event);
  }

  _renderPanel() {
    const { getItems, getCurrentId, header, noneLabel, onRename, onDuplicate, onDelete, footer } = this._options;
    const currentId = getCurrentId();

    const row = (id, name, { meta = '', badgeHTML = '', actions = true } = {}) => {
      const active = id === currentId;
      return `
        <div class="popup-row item-menu__row${active ? ' popup-row--selected' : ''}" data-item-id="${escapeHTML(id ?? '')}" role="menuitem">
          <span class="item-menu__check">${active ? '✓' : ''}</span>
          <span class="popup-row__name">${escapeHTML(name)}</span>
          ${badgeHTML}
          ${meta ? `<span class="popup-row__hint item-menu__meta">${escapeHTML(meta)}</span>` : ''}
          ${actions ? `<span class="item-menu__actions">
            ${onRename ? `<button type="button" class="icon-button icon-button--small" data-item-action="rename" title="${escapeHTML(t('common.rename'))}">${getEditIcon()}</button>` : ''}
            ${onDuplicate ? `<button type="button" class="icon-button icon-button--small" data-item-action="duplicate" title="${escapeHTML(t('common.duplicate'))}">${getCopyIcon()}</button>` : ''}
            ${onDelete ? `<button type="button" class="icon-button icon-button--small item-menu__danger" data-item-action="delete" title="${escapeHTML(t('common.delete'))}">${getTrashIcon()}</button>` : ''}
          </span>` : ''}
        </div>`;
    };

    const rows = [
      noneLabel !== null ? row(null, noneLabel, { actions: false }) : '',
      ...getItems().map(item => row(item.id, item.name, item)),
    ].join('');
    const footerHTML = footer.map(action => `
      <button type="button" class="popup-row item-menu__action" data-footer-action="${escapeHTML(action.id)}"${action.isEnabled && !action.isEnabled() ? ' disabled' : ''}>
        ${action.iconHTML ?? ''}<span class="popup-row__name">${escapeHTML(action.label)}</span>
      </button>`).join('');

    this._panel.innerHTML = `
      ${header ? `<div class="section-label popup-header">${escapeHTML(header)}</div>` : ''}
      ${rows}
      ${footerHTML ? `<div class="popup-separator"></div>${footerHTML}` : ''}`;
  }

  _onMenuClick(event) {
    if (event.target.closest('.inline-rename'))
      return;

    const footerEl = event.target.closest('[data-footer-action]');
    if (footerEl) {
      const action = this._options.footer.find(a => a.id === footerEl.dataset.footerAction);
      if (!action.keepOpen)
        this.close();
      action.onClick();
      return;
    }

    const row = event.target.closest('[data-item-id]');
    if (!row)
      return;
    const id = row.dataset.itemId || null;
    const { getCurrentId, onSelect, onDuplicate, onDelete } = this._options;

    switch (event.target.closest('[data-item-action]')?.dataset.itemAction) {
      case 'rename':    this._startRename(row); return;
      case 'duplicate': onDuplicate(id); return;
      case 'delete':    this.close(); onDelete(id); return;
    }

    this.close();
    if (id !== getCurrentId())
      onSelect(id);
  }

  _startRename(row) {
    const id = row?.dataset.itemId;
    const item = this._options.getItems().find(item => item.id === id);
    const nameEl = row?.querySelector('.popup-row__name');
    if (!item || !nameEl || !this._options.onRename)
      return;

    this._renaming?.finish(true);
    this._renaming = startInlineRename(nameEl, {
      row,
      value: item.name,
      ariaLabel: t('common.rename'),
      onSave: name => this._options.onRename(id, name),
      onEnd: () => {
        this._renaming = null;
        if (this.isOpen())
          this._renderPanel();
      },
    });
  }
}
