import { closeMenu, isMenuOpenFor, toggleMenu } from '@common/MenuManager.js';

const MAX_ROWS = 2;

/**
 * Keeps the Markdown buttons of the editor toolbar in two rows: the last ones that don't fit
 * move into the menu of the "⋯" button.
 */
export class ToolbarOverflow {

  /**
   * @param {HTMLElement} container - the buttons and separators, the "⋯" button is the last child
   * @param {HTMLElement} moreButton
   * @param {HTMLElement} widthSource - its width is watched; its height must not depend on the toolbar
   * @param {(action: string) => void} onAction - data-toolbar-action of the clicked menu item
   */
  constructor(container, moreButton, widthSource, onAction) {
    this._moreButton = moreButton;
    this._onAction = onAction;
    this._items = [...container.children].filter(element => element !== moreButton);

    moreButton.addEventListener('click', () => toggleMenu(moreButton, () => this._getMenuItems(), 'start', 'dropdown--compact'));

    let width = null;
    this._observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width)
        return;
      width = entry.contentRect.width;
      this._update();
    });
    this._observer.observe(widthSource);
  }

  destroy() {
    this._observer.disconnect();
    if (isMenuOpenFor(this._moreButton))
      closeMenu();
  }

  _update() {
    if (isMenuOpenFor(this._moreButton))
      closeMenu();
    this._items.forEach(item => item.classList.remove('hidden'));
    this._moreButton.classList.add('hidden');
    if (this._countRows() <= MAX_ROWS)
      return;

    this._moreButton.classList.remove('hidden');
    for (let i = this._items.length - 1; i >= 0; i--) {
      // a separator at the end goes too
      if (this._countRows() <= MAX_ROWS && _isButton(this._items[i]))
        break;
      this._items[i].classList.add('hidden');
    }
  }

  _countRows() {
    const buttons = [...this._items.filter(_isButton), this._moreButton].filter(button => !button.classList.contains('hidden'));
    return new Set(buttons.map(button => button.offsetTop)).size;
  }

  _getMenuItems() {
    const items = this._items.filter(item => item.classList.contains('hidden')).map(item => _isButton(item) ? {
      name: item.dataset.shortcutTitle,
      shortcut: item.dataset.shortcutLabel,
      shortcutContext: item.dataset.shortcutContext,
      action: () => this._onAction(item.dataset.toolbarAction),
    } : { divider: true });
    return items[0]?.divider ? items.slice(1) : items;
  }
}

const _isButton = element => 'toolbarAction' in element.dataset;
