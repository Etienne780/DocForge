import { eventBus } from '@core/EventBus.js';
import { ResizeController } from '@core/ResizeController.js';
import { state } from '@core/State.js';
import { t } from '@core/i18n/I18n.js';
import { getChevronLeftIcon, getChevronRightIcon } from '@ui/Icon.js';

/** Widths that always stay (also in DocEditorView.css, LanguageEditorView.css): a closed sidebar, the area between both. */
const CLOSED_WIDTH = 28;
const CENTER_MIN_WIDTH = 250;
const CONTAINER_CLASS = 'has-collapsible-sidebar';

/**
 * Width of a sidebar of the doc / language editor. Dragged small only a narrow bar stays,
 * a click on it or pulling it opens the sidebar again. Follows `openState`, so the View menu only sets that.
 */
export class CollapsibleSidebar {

  /**
   * @param {HTMLElement} container - slot of the sidebar
   * @param {object} options
   * @param {'left'|'right'} options.side
   * @param {HTMLElement} options.content - hidden while closed
   * @param {string} options.label - shown in the bar
   * @param {string} options.openState - state key, boolean
   * @param {string} options.widthState - state key, px
   * @param {number} options.initialSize
   * @param {number} options.minSize
   * @param {number} options.maxSize
   */
  constructor(container, { side, content, label, openState, widthState, initialSize, minSize, maxSize }) {
    this._container = container;
    this._content = content;
    this._openState = openState;
    const isLeft = side === 'left';

    this._bar = document.createElement('button');
    this._bar.type = 'button';
    this._bar.className = `sidebar-bar sidebar-bar--${side} hidden`;
    this._bar.title = t(`editor.sidebars.${side}Show`);
    this._bar.setAttribute('aria-label', this._bar.title);
    this._bar.innerHTML = isLeft ? getChevronRightIcon() : getChevronLeftIcon();
    const text = document.createElement('span');
    text.textContent = label;
    this._bar.append(text);
    this._bar.addEventListener('click', () => this.setOpen(true));
    container.append(this._bar);
    container.classList.add(CONTAINER_CLASS);

    this._resize = new ResizeController(container, {
      direction: isLeft ? 'right' : 'left',
      stateName: widthState,
      initialSize,
      minSize,
      maxSize: () => {
        const others = [...container.parentElement.children]
          .filter(element => element !== container && element.classList.contains(CONTAINER_CLASS))
          .reduce((sum, element) => sum + element.offsetWidth, 0);
        const available = container.parentElement.clientWidth;
        return available ? Math.min(maxSize, available - others - CENTER_MIN_WIDTH) : maxSize;
      },
      collapsedSize: CLOSED_WIDTH,
      keepRatio: false,
      onCollapse: collapsed => {
        this._update(!collapsed);
        state.set(openState, !collapsed);
      },
    });
    this._resize.setCollapsed(!state.get(openState));

    this._unsubscribe = [
      eventBus.on(`state:change:${openState}`, ({ value }) => this._resize.setCollapsed(!value)),
      eventBus.on('layout:reset', () => this._resize.reset()),
    ];
  }

  setOpen(open) {
    state.set(this._openState, open);
  }

  destroy() {
    this._unsubscribe.forEach(unsubscribe => unsubscribe());
    this._resize.destroy();
    this._bar.remove();
    this._container.classList.remove(CONTAINER_CLASS);
  }

  _update(open) {
    this._content.classList.toggle('hidden', !open);
    this._bar.classList.toggle('hidden', open);
  }
}
