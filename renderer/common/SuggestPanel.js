const VIEWPORT_MARGIN = 4;
const GAP = 2;

/**
 * Suggestion list (`.editor-suggest`) as a popover in the top layer: not clipped, above modals.
 * Items: { label, detail? }. Clicks keep the focus where it is and call onAccept(index);
 * the keys are handled by the caller (move(), activeIndex).
 */
export class SuggestPanel {
  /** @param {{ onAccept: (index: number) => void }} options */
  constructor({ onAccept }) {
    this._items = [];
    this._active = 0;

    this._panel = document.createElement('div');
    this._panel.className = 'popup-panel editor-suggest';
    this._panel.setAttribute('popover', 'manual');
    this._panel.setAttribute('role', 'listbox');
    document.body.append(this._panel);

    this._panel.addEventListener('mousedown', event => event.preventDefault()); // keep the focus
    this._panel.addEventListener('click', event => {
      const item = event.target.closest('[data-index]');
      if (item)
        onAccept(Number(item.dataset.index));
    });
  }

  get activeIndex() {
    return this._active;
  }

  /**
   * Shows the items (the first one active) next to `anchor`.
   * @param {Array<{ label: string, detail?: string }>} items
   * @param {{ top: number, bottom: number, left: number }} anchor - viewport rect, e.g. of the input or the caret
   */
  show(items, anchor) {
    this._items = items;
    this._panel.replaceChildren(...items.map((item, index) => {
      const element = document.createElement('div');
      element.className = 'popup-row editor-suggest__item';
      element.setAttribute('role', 'option');
      element.dataset.index = index;

      const label = document.createElement('span');
      label.className = 'popup-row__name editor-suggest__label';
      label.textContent = item.label;
      element.append(label);

      if (item.detail) {
        const detail = document.createElement('span');
        detail.className = 'popup-row__hint';
        detail.textContent = item.detail;
        element.append(detail);
      }
      return element;
    }));
    this._setActive(0);
    if (!this._panel.matches(':popover-open'))
      this._panel.showPopover();
    this.place(anchor);
  }

  hide() {
    if (this._panel.matches(':popover-open'))
      this._panel.hidePopover();
  }

  /** @param {number} step - 1 down, -1 up (wraps) */
  move(step) {
    const count = this._items.length;
    if (count)
      this._setActive((this._active + step + count) % count);
  }

  /** Below `anchor`, above it if there is more room there. */
  place(anchor) {
    const { width, height } = this._panel.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const spaceBelow = viewportHeight - VIEWPORT_MARGIN - anchor.bottom - GAP;
    const spaceAbove = anchor.top - VIEWPORT_MARGIN - GAP;
    const top = height <= spaceBelow || spaceBelow >= spaceAbove ? anchor.bottom + GAP : anchor.top - height - GAP;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(anchor.left, viewportWidth - VIEWPORT_MARGIN - width));

    this._panel.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`;
    this._panel.style.left = `${left}px`;
  }

  destroy() {
    this._panel.remove();
  }

  _setActive(index) {
    this._active = index;
    [...this._panel.children].forEach((element, i) => element.classList.toggle('popup-row--highlighted', i === index));
    this._panel.children[index]?.scrollIntoView({ block: 'nearest' });
  }
}
