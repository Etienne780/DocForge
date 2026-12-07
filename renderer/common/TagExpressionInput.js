import { eventBus } from '@core/EventBus.js';
import { t } from '@core/i18n/I18n.js';
import { parseTagExpression, TAG_NAME_AT_END_REGEX } from '@core/tags/TagExpression.js';
import { getProjectTags, findProjectTagByName, collectUsedTagNames } from '@data/TagManager.js';

const MAX_ITEMS = 50;
const GAP = 2;
const VIEWPORT_MARGIN = 4;

/** Tag names to suggest: the project's tag list, else the names used in the project. */
export function getTagCompletionItems(project) {
  const tags = getProjectTags(project);
  if (tags.length)
    return tags.map(tag => ({ label: tag.name, detail: tag.description, insert: tag.name }));
  return collectUsedTagNames(project).map(name => ({ label: name, detail: t('tags.completions.used'), insert: name }));
}

/**
 * Checks an expression. Empty is valid (= no condition).
 * Unknown names only count if the project has a tag list.
 * @returns {{ error: string|null, unknown: string[] }}
 */
export function checkTagExpression(text, project) {
  if (!text.trim())
    return { error: null, unknown: [] };

  const parsed = parseTagExpression(text);
  if (parsed.error)
    return { error: t(`tags.expressionErrors.${parsed.error.code}`), unknown: [] };

  const unknown = getProjectTags(project).length
    ? [...new Set(parsed.names)].filter(name => !findProjectTagByName(project, name))
    : [];
  return { error: null, unknown };
}

/**
 * Tag name suggestions for a text input with a tag expression, list like the editor's
 * (`.editor-suggest`). Arrows select, Enter / Tab insert, Escape closes the list only.
 */
export class TagExpressionInput {
  /**
   * @param {HTMLInputElement} input
   * @param {{ getProject: () => Object|null }} options
   */
  constructor(input, { getProject }) {
    this._input = input;
    this._getProject = getProject;
    this._result = null;
    this._active = 0;

    // popover in the top layer: above the modal, not clipped
    this._panel = document.createElement('div');
    this._panel.className = 'popup-panel editor-suggest';
    this._panel.setAttribute('popover', 'manual');
    this._panel.setAttribute('role', 'listbox');
    document.body.append(this._panel);

    this._panel.addEventListener('mousedown', event => event.preventDefault()); // keep the focus
    this._panel.addEventListener('click', event => {
      const item = event.target.closest('[data-index]');
      if (item)
        this._accept(Number(item.dataset.index));
    });

    this._onInput = () => this.open();
    this._onKeyDown = event => this._handleKeyDown(event);
    this._onClose = () => this.close();

    input.addEventListener('input', this._onInput);
    input.addEventListener('keydown', this._onKeyDown, true);
    input.addEventListener('blur', this._onClose);
    window.addEventListener('resize', this._onClose);
    eventBus.on('modal:open', this._onClose);
  }

  /** @param {boolean} [manual] - also without a typed name (Ctrl+Space) */
  open(manual = false) {
    const input = this._input;
    const position = input.selectionStart;
    if (position !== input.selectionEnd) {
      this.close();
      return;
    }

    const match = input.value.slice(0, position).match(TAG_NAME_AT_END_REGEX);
    const query = match?.[1] ?? '';
    if (!match || (!manual && !query)) {
      this.close();
      return;
    }

    const lower = query.toLowerCase();
    const items = getTagCompletionItems(this._getProject())
      .map(item => ({ item, label: item.label.toLowerCase() }))
      .filter(({ label }) => label.includes(lower) && (manual || label !== lower))
      .sort((a, b) => Number(!a.label.startsWith(lower)) - Number(!b.label.startsWith(lower)))
      .slice(0, MAX_ITEMS)
      .map(({ item }) => item);

    if (!items.length) {
      this.close();
      return;
    }

    this._result = { items, start: position - query.length, end: position };
    this._render();
    if (!this._panel.matches(':popover-open'))
      this._panel.showPopover();
    this._place();
  }

  close() {
    if (!this._result)
      return;
    this._result = null;
    this._panel.hidePopover();
  }

  destroy() {
    this._input.removeEventListener('input', this._onInput);
    this._input.removeEventListener('keydown', this._onKeyDown, true);
    this._input.removeEventListener('blur', this._onClose);
    window.removeEventListener('resize', this._onClose);
    eventBus.off('modal:open', this._onClose);
    this._panel.remove();
  }

  _handleKeyDown(event) {
    if (event.key === ' ' && event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
      event.preventDefault();
      this.open(true);
      return;
    }
    if (!this._result)
      return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        const count = this._result.items.length;
        this._setActive((this._active + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
        break;
      }
      case 'Enter':
      case 'Tab':
        this._accept(this._active);
        break;
      case 'Escape':
        this.close();
        break;
      default:
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
          this.close();
        return;
    }
    event.preventDefault();
    event.stopImmediatePropagation(); // not the modal (Enter = save, Escape = close)
  }

  _accept(index) {
    const item = this._result?.items[index];
    if (!item)
      return;
    const { start, end } = this._result;
    this.close();
    this._input.focus();
    this._input.setRangeText(item.insert, start, end, 'end');
    this._input.dispatchEvent(new Event('input', { bubbles: true }));
    this.close(); // the input event reopened it
  }

  _render() {
    this._panel.replaceChildren(...this._result.items.map((item, index) => {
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
  }

  _setActive(index) {
    this._active = index;
    [...this._panel.children].forEach((element, i) => element.classList.toggle('popup-row--highlighted', i === index));
    this._panel.children[index]?.scrollIntoView({ block: 'nearest' });
  }

  /** Below the input, above it if there is more room there. */
  _place() {
    const rect = this._input.getBoundingClientRect();
    const { width, height } = this._panel.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const spaceBelow = viewportHeight - VIEWPORT_MARGIN - rect.bottom - GAP;
    const spaceAbove = rect.top - VIEWPORT_MARGIN - GAP;
    const top = height <= spaceBelow || spaceBelow >= spaceAbove ? rect.bottom + GAP : rect.top - height - GAP;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, viewportWidth - VIEWPORT_MARGIN - width));

    this._panel.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`;
    this._panel.style.left = `${left}px`;
  }
}
