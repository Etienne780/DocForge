/**
 * DragDropHelper - generic drag & drop for lists, with an optional
 * "nestable" mode for hierarchical trees.
 *
 * Two modes:
 *
 *   FLAT (default, nestable: false). Live
 *   placeholder-based reordering within a single flat list. Used by things
 *   like the tab manager, where items never have children.
 *
 *   NESTABLE (nestable: true). Instead of moving
 *   DOM elements around and inferring the drop target from where the
 *   placeholder ends up (which is ambiguous whenever there's no following
 *   sibling to anchor on, and unsafe when the hovered item is inside the
 *   dragged item's own subtree), this mode computes an explicit intent on
 *   every dragover: which item is hovered, and whether the pointer is in
 *   the top/middle/bottom band of that item. That intent is passed
 *   straight to the caller as `onReorder(draggedId, targetId, position)`
 *   where position is 'before' | 'after' | 'into'. No DOM elements are
 *   moved during the drag — the caller re-renders after mutating its own
 *   data, which is safer for a tree that can be arbitrarily deep.
 *
 *   Dropping onto the dragged item itself, or onto any of its own
 *   descendants, is rejected at the DOM level (via `dragEl.contains(target)`)
 *   so the drop is never even offered. The caller should still re-check
 *   this at the data level (ids don't always map 1:1 to a single DOM
 *   subtree) — see DocSidebarLeft._isDescendant.
 *
 * Escape (the browser ends the drag without a drop) or a drop outside the list cancels the move:
 * nothing changes and the list scrolls back.
 *
 * While dragging, the nearest scrollable parent scrolls when the pointer comes near its top / bottom edge
 * (getScrollTop: the top edge lies lower, e.g. below a sticky element over the list).
 *
 * @example flat
 *   const dnd = new DragDropHelper(listEl, {
 *     itemSelector:   '.tab-element',
 *     handleSelector: '.tab-element__Drag',
 *     idAttribute:    'tabId',               // reads data-tab-id
 *     onReorder: (fromIndex, toIndex, fromId, toId) => { ... },
 *   });
 *
 * @example nestable
 *   const dnd = new DragDropHelper(treeEl, {
 *     itemSelector:   '.tree-node-element',
 *     handleSelector: '.tree-node-element',
 *     idAttribute:    'nodeId',              // reads data-node-id
 *     nestable: true,
 *     getDropPositions: targetEl => ['before', 'after'],  // optional, default all three
 *     onReorder: (draggedId, targetId, position) => { ... },
 *   });
 */
/**
 * For drags with pointer events: while it runs, Escape cancels it. onEscape restores the state from before
 * the drag and ends it; the key reaches no other listener (a modal or tutorial around stays open).
 * @param {() => void} onEscape
 * @returns {() => void} removes the listener: call it when the drag ends
 */
export function addDragEscape(onEscape) {
  const onKey = event => {
    if (event.key !== 'Escape')
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    remove();
    onEscape();
  };
  const remove = () => window.removeEventListener('keydown', onKey, true);
  window.addEventListener('keydown', onKey, true);
  return remove;
}

const AUTO_SCROLL_EDGE = 40; // px from the edge where scrolling starts
const AUTO_SCROLL_STEP = 18; // px per dragover at the very edge

export class DragDropHelper {
  constructor(containerEl, {
    itemSelector,
    handleSelector,
    idAttribute,
    placeHolderClass = '',
    nestable = false,
    nestZoneRatio = 0.25, // size of the top/bottom "before"/"after" bands, as a fraction of item height
    getDropPositions = null, // nestable: (targetEl, draggedEl) => allowed positions ('before' | 'into' | 'after'), [] = no drop
    getScrollTop = null, // () => viewport y of the top edge for scrolling (default: the scroll parent's top)
    onReorder,
  }) {
    this._container = containerEl;
    this._itemSelector = itemSelector;
    this._handleSelector = handleSelector;
    this._idAttr = idAttribute; // camelCase of data-* attribute
    this._placeHolderClass = placeHolderClass;
    this._nestable = nestable;
    this._nestZoneRatio = nestZoneRatio;
    this._getDropPositions = getDropPositions;
    this._onReorder = onReorder;
    this._getScrollTop = getScrollTop;
    this._scroller = null;

    // Drag state
    this._dragEl = null;
    this._dragId = null;
    this._targetId = null;
    this._startIndex = null;
    this._dragClone = null;
    this._placeholder = null;
    this._allowDrag = false;

    // Nestable-mode drop indicator state
    this._dropTargetEl = null;
    this._dropPosition = null; // 'before' | 'after' | 'into'

    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onDragStart = this._handleDragStart.bind(this);
    this._onDragOver = this._nestable ? this._handleDragOverNestable.bind(this) : this._handleDragOver.bind(this);
    this._onDragEnd = this._nestable ? this._handleDragEndNestable.bind(this) : this._handleDragEnd.bind(this);
    this._onDragLeave = this._handleDragLeave.bind(this);
    // on the document: the edge can lie outside the list
    this._onAutoScroll = this._handleAutoScroll.bind(this);
    // only a drop on the list applies the move (not Escape, not outside)
    this._dropped = false;
    this._scrollStart = null;
    this._onDrop = e => {
      if (this._dragId === null)
        return;
      e.preventDefault();
      this._dropped = true;
    };
    this._container.addEventListener('drop', this._onDrop);

    this._container.addEventListener('mousedown', this._onMouseDown);
    this._container.addEventListener('dragstart', this._onDragStart);
    this._container.addEventListener('dragover',  this._onDragOver);
    this._container.addEventListener('dragend',   this._onDragEnd);
    if (this._nestable)
      this._container.addEventListener('dragleave', this._onDragLeave);
  }

  destroy() {
    this._container.removeEventListener('drop', this._onDrop);
    this._container.removeEventListener('mousedown', this._onMouseDown);
    this._container.removeEventListener('dragstart', this._onDragStart);
    this._container.removeEventListener('dragover',  this._onDragOver);
    this._container.removeEventListener('dragend',   this._onDragEnd);
    if (this._nestable)
      this._container.removeEventListener('dragleave', this._onDragLeave);
    this._stopAutoScroll();
    this._removeDragClone();
    this._clearDropIndicator();
  }

  // ─── Shared handlers ──────────────────────────────────────────────────────

  _handleMouseDown(e) {
    this._allowDrag = !!e.target.closest(this._handleSelector);
  }

  _handleDragStart(e) {
    const item = e.target.closest(this._itemSelector);
    if (!item || !this._allowDrag) {
      e.preventDefault();
      return;
    }

    this._removeDragClone();

    this._dragEl = item;
    this._dragId = item.dataset[this._idAttr];
    this._startIndex = [...item.parentElement.children].indexOf(item);
    const offset = this._calculatePosOffset(e, item);

    // Invisible ghost so the browser default ghost doesn't show
    this._dragClone = item.cloneNode(true);

    Object.assign(this._dragClone.style, {
      position: 'fixed',
      top: '0px',
      left: '0px',
      transform: 'translate(-9999px, -9999px)',
      width: item.offsetWidth + 'px',
      height: item.offsetHeight + 'px',
      overflow: 'visible',
      pointerEvents: 'none',
    });
    // next to the list, not in document.body: the scoped CSS of the component (@scope) must apply to the copy.
    // Not inside the list itself, so the item order of the list stays the same.
    (this._container.parentElement ?? document.body).appendChild(this._dragClone);
    e.dataTransfer.setDragImage(this._dragClone, offset.x, offset.y);

    this._dropped = false;
    this._scroller = this._findScroller();
    if (this._scroller) {
      this._scrollStart = this._scroller.scrollTop;
      document.addEventListener('dragover', this._onAutoScroll);
    }

    if (this._nestable)
      return; // nestable mode never moves DOM elements, see below

    // Placeholder holds the gap while dragging (flat mode only)
    this._placeholder = document.createElement('div');
    this._placeholder.className = `drag-placeholder ${this._placeHolderClass}`;
    this._placeholder.style.height = item.offsetHeight + 'px';

    // setTimeout: let the browser register the drag before we hide the element
    setTimeout(() => {
      item.after(this._placeholder);
      item.style.display = 'none';
    }, 0);
  }

  // ─── Flat mode (unchanged) ────────────────────────────────────────────────

  _handleDragOver(e) {
    e.preventDefault();

    const target = e.target.closest(this._itemSelector);
    if (!target || target.dataset[this._idAttr] === this._dragId || !this._placeholder)
      return;

    const list = target.parentElement;
    const children = [...list.children];

    const placeholderIdx = children.indexOf(this._placeholder);
    const targetIdx = children.indexOf(target);

    if (placeholderIdx === targetIdx)
      return;

    if (placeholderIdx < targetIdx) {
      target.after(this._placeholder);
    } else {
      target.before(this._placeholder);
    }
  }

  _handleDragEnd(e) {
    let dropIndex = null;
    if (this._placeholder) {
      const list = this._placeholder.parentElement;
      if (list) {
        const allChildren = [...list.children];
        const placeholderPos = allChildren.indexOf(this._placeholder);

        dropIndex = allChildren
          .slice(0, placeholderPos)
          .filter(c => c !== this._placeholder && c.dataset[this._idAttr] !== this._dragId)
          .length;
      }

      let next = this._placeholder.nextElementSibling;
      while (next && next.dataset[this._idAttr] === this._dragId) {
        next = next.nextElementSibling;
      }
      this._targetId = next ? next.dataset[this._idAttr] : null;
    }

    this._placeholder?.remove();
    this._placeholder = null;

    const dragEl = this._container.querySelector(
      `[data-${this._toKebab(this._idAttr)}="${this._dragId}"]`
    );
    if (dragEl)
      dragEl.style.display = '';

    if (!this._dropped)
      this._restoreScroll();
    else if (dropIndex !== null && dropIndex !== this._startIndex)
      this._onReorder?.(this._startIndex, dropIndex, this._dragId, this._targetId);

    this._reset();
  }

  // ─── Nestable mode (tree) ─────────────────────────────────────────────────

  /**
   * On every dragover, figures out which item is hovered and which band of
   * it the pointer is in, then just records that as the current intent.
   * Nothing in the DOM moves — the actual tree mutation happens in the
   * caller's onReorder, after which the caller re-renders from data.
   */
  _handleDragOverNestable(e) {
    const target = e.target.closest(this._itemSelector);

    // No valid target, hovering the dragged item itself, or hovering one of
    // its own descendants (which would create a cycle) -> refuse the drop
    // here by *not* calling preventDefault, so the browser shows a
    // "not allowed" cursor and our own indicator stays cleared.
    if (!target || target.dataset[this._idAttr] === this._dragId || (this._dragEl && this._dragEl.contains(target))) {
      this._clearDropIndicator();
      return;
    }

    e.preventDefault();

    const rect = target.getBoundingClientRect();
    const ratio = (e.clientY - rect.top) / rect.height;
    const allowed = this._getDropPositions?.(target, this._dragEl) ?? ['before', 'into', 'after'];
    if (!allowed.length) {
      this._clearDropIndicator();
      return;
    }

    let position;
    if (!allowed.includes('before') && !allowed.includes('after')) {
      position = 'into';
    } else if (!allowed.includes('into')) {
      // only before / after: the item is split in two halves
      position = ratio < 0.5 ? 'before' : 'after';
      if (!allowed.includes(position))
        position = allowed[0];
    } else if (ratio < this._nestZoneRatio && allowed.includes('before')) {
      position = 'before';
    } else if (ratio > 1 - this._nestZoneRatio && allowed.includes('after')) {
      position = 'after';
    } else {
      position = 'into';
    }

    this._setDropIndicator(target, position);
  }

  _handleDragLeave(e) {
    // dragleave also fires when moving between child elements of the same
    // item; only clear once the pointer actually leaves the container.
    if (!this._container.contains(e.relatedTarget)) {
      this._clearDropIndicator();
    }
  }

  _handleDragEndNestable() {
    const targetEl = this._dropTargetEl;
    const position = this._dropPosition;
    this._clearDropIndicator();

    if (!this._dropped)
      this._restoreScroll();
    else if (targetEl && position) {
      const targetId = targetEl.dataset[this._idAttr];
      this._onReorder?.(this._dragId, targetId, position);
    }

    this._stopAutoScroll();
    this._removeDragClone();
    this._dragEl = null;
    this._dragId = null;
    this._startIndex = null;
    this._allowDrag = false;
  }

  _setDropIndicator(target, position) {
    if (this._dropTargetEl === target && this._dropPosition === position)
      return;

    this._clearDropIndicator();
    target.classList.add(`drag-over-${position}`);
    this._dropTargetEl = target;
    this._dropPosition = position;
  }

  _clearDropIndicator() {
    this._dropTargetEl?.classList.remove('drag-over-before', 'drag-over-after', 'drag-over-into');
    this._dropTargetEl = null;
    this._dropPosition = null;
  }

  // ─── Internals ────────────────────────────────────────────────────────────

  // ─── Auto scroll ──────────────────────────────────────────────────────────

  /** Nearest parent that scrolls vertically. */
  _findScroller() {
    for (let el = this._container; el && el !== document.body; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight)
        return el;
    }
    return null;
  }

  /** dragover also fires while the pointer stands still, so holding it at the edge keeps scrolling. */
  _handleAutoScroll(e) {
    const scroller = this._scroller;
    if (!scroller)
      return;
    const rect = scroller.getBoundingClientRect();
    const top = Math.max(rect.top, this._getScrollTop?.() ?? rect.top);
    const edge = Math.min(AUTO_SCROLL_EDGE, (rect.bottom - top) / 4);
    if (e.clientY < top + edge && e.clientY >= rect.top)
      scroller.scrollTop -= Math.ceil(((top + edge - e.clientY) / edge) * AUTO_SCROLL_STEP);
    else if (e.clientY > rect.bottom - edge && e.clientY <= rect.bottom)
      scroller.scrollTop += Math.ceil(((e.clientY - (rect.bottom - edge)) / edge) * AUTO_SCROLL_STEP);
  }

  _stopAutoScroll() {
    document.removeEventListener('dragover', this._onAutoScroll);
    this._scroller = null;
  }

  /** A cancelled drag: back to the scroll position at its start. */
  _restoreScroll() {
    if (this._scroller && this._scrollStart !== null)
      this._scroller.scrollTop = this._scrollStart;
  }

  _reset() {
    this._stopAutoScroll();
    this._removeDragClone();
    this._dragEl = null;
    this._dragId = null;
    this._targetId = null;
    this._startIndex = null;
    this._placeholder = null;
    this._allowDrag = false;
  }

  _removeDragClone() {
    this._dragClone?.remove();
    this._dragClone = null;
  }

  _calculatePosOffset(e, el) {
    const rect = el.getBoundingClientRect();

    const x = rect.left;
    const y = rect.top;
    const mX = e.clientX;
    const mY = e.clientY;

    return { x: (mX - x), y: (mY - y) };
  }

  /** tabId  ->  tab-id   (for querySelector with data-* attributes) */
  _toKebab(camel) {
    return camel.replace(/([A-Z])/g, '-$1').toLowerCase();
  }
}