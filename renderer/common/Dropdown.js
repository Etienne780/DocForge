/**
 * Dropdown - base of the select-like controls (SearchSelect, EntryPicker, ItemMenu): a button that opens
 * a floating panel in document.body (above modals). Closes on a click outside, scrolling outside the panel,
 * window resize, Escape (without closing a modal around it) and Tab.
 * Styles: .dropdown-button, .popup-panel, .popup-row (main.global.css).
 *
 * Subclasses fill the panel in _renderPanel() and may override _onOpen() and _onKeyDown().
 */
export class Dropdown {
  /**
   * @param {HTMLElement} container - the button is appended here
   * @param {Object} [options]
   * @param {string} [options.id] - id of the button (for a <label for>)
   * @param {string} [options.className] - extra class of the button
   * @param {string} [options.panelClassName] - extra class of the panel
   * @param {string} [options.iconHTML] - icon in front of the label
   * @param {string} [options.popup='listbox'] - aria-haspopup
   * @param {number} [options.minWidth=220] - panel width at least (and at least the button width)
   * @param {boolean} [options.fixedWidth=true] - false: the panel grows with its content
   */
  constructor(container, { id = null, className = '', panelClassName = '', iconHTML = '', popup = 'listbox', minWidth = 220, fixedWidth = true } = {}) {
    this._minWidth = minWidth;
    this._fixedWidth = fixedWidth;

    this._button = document.createElement('button');
    this._button.type = 'button';
    this._button.className = `dropdown-button ${className}`.trim();
    this._button.setAttribute('aria-haspopup', popup);
    this._button.setAttribute('aria-expanded', 'false');
    if (id)
      this._button.id = id;
    this._button.innerHTML = `${iconHTML ? `<span class="dropdown-button__icon">${iconHTML}</span>` : ''}<span class="dropdown-button__label"></span>`;
    this._label = this._button.querySelector('.dropdown-button__label');
    this._button.addEventListener('click', () => this.isOpen() ? this.close() : this.open());
    this._button.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.open();
      }
    });
    container.append(this._button);

    this._panel = document.createElement('div');
    this._panel.className = `popup-panel ${panelClassName} hidden`.replace(/\s+/g, ' ');

    this._onOutside = event => {
      if (!this._panel.contains(event.target) && !this._button.contains(event.target))
        this.close();
    };
    // a scrolling page / modal would leave the fixed panel behind; the panel itself may scroll
    this._onScroll = event => {
      if (!this._panel.contains(event.target))
        this.close();
    };
    this._onResize = () => this.close();
    this._onDocumentKey = event => this._onKeyDown(event);
  }

  /** @returns {HTMLButtonElement} */
  get button() {
    return this._button;
  }

  isOpen() {
    return !this._panel.classList.contains('hidden');
  }

  open() {
    if (this.isOpen() || this._button.disabled)
      return;

    document.body.append(this._panel);
    this._panel.classList.remove('hidden');
    this._renderPanel();
    this._place();
    this._button.classList.add('is-open');
    this._button.setAttribute('aria-expanded', 'true');

    document.addEventListener('mousedown', this._onOutside, true);
    document.addEventListener('keydown', this._onDocumentKey, true);
    window.addEventListener('scroll', this._onScroll, true);
    window.addEventListener('resize', this._onResize);
    this._onOpen();
  }

  close({ focusButton = false } = {}) {
    if (!this.isOpen())
      return;

    this._onClose();
    this._panel.classList.add('hidden');
    this._panel.remove();
    this._button.classList.remove('is-open');
    this._button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', this._onOutside, true);
    document.removeEventListener('keydown', this._onDocumentKey, true);
    window.removeEventListener('scroll', this._onScroll, true);
    window.removeEventListener('resize', this._onResize);
    if (focusButton)
      this._button.focus();
  }

  setDisabled(disabled) {
    this._button.disabled = !!disabled;
    if (disabled)
      this.close();
  }

  destroy() {
    this.close();
    this._button.remove();
  }

  // ─── For subclasses ───────────────────────────────────────────────────────

  /** Button text; empty: shown as a placeholder. */
  _setLabel(text, empty = false) {
    this._label.textContent = text;
    this._button.title = empty ? '' : text;
    this._button.classList.toggle('dropdown-button--empty', empty);
  }

  /** Fills this._panel, called on open (before placing). */
  _renderPanel() {}

  /** After opening (e.g. focus the search). */
  _onOpen() {}

  /** Before closing. */
  _onClose() {}

  /** Keys while open (capture phase of the document). */
  _onKeyDown(event) {
    if (event.key === 'Escape') {
      // only the dropdown closes, not the modal around it
      event.preventDefault();
      event.stopPropagation();
      this.close({ focusButton: true });
    } else if (event.key === 'Tab') {
      this.close();
    }
  }

  /** Below the button (or above if there is more room), inside the window. */
  _place() {
    const rect = this._button.getBoundingClientRect();
    const margin = parseFloat(getComputedStyle(this._panel).getPropertyValue('--dropdown-viewport-margin')) || 12;
    const gap = 4;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const maxWidth = viewportWidth - 2 * margin;
    const minWidth = Math.min(Math.max(rect.width, this._minWidth), maxWidth);
    if (this._fixedWidth) {
      this._panel.style.width = `${minWidth}px`;
    } else {
      this._panel.style.minWidth = `${minWidth}px`;
      this._panel.style.maxWidth = `${maxWidth}px`;
    }
    const width = this._panel.offsetWidth;
    this._panel.style.left = `${Math.max(margin, Math.min(rect.left, viewportWidth - width - margin))}px`;

    const spaceBelow = viewportHeight - margin - rect.bottom - gap;
    const spaceAbove = rect.top - margin - gap;
    const below = spaceBelow >= Math.min(this._panel.offsetHeight, 240) || spaceBelow >= spaceAbove;
    this._panel.style.maxHeight = `${Math.max(below ? spaceBelow : spaceAbove, 120)}px`;
    this._panel.style.top = below ? `${rect.bottom + gap}px` : '';
    this._panel.style.bottom = below ? '' : `${viewportHeight - rect.top + gap}px`;
  }
}
