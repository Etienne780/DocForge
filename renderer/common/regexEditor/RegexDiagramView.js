import { clamp } from '@common/Common.js';
import { addDragEscape } from '@common/DragDropHelper.js';

/**
 * RegexDiagramView - pan and zoom for the diagram of the regex editor.
 *
 * The container is a fixed viewport, the SVG lies in it at (x, y) with the scale s (CSS transform,
 * set through el.style). Start view: the whole diagram if it fits with a scale of at least MIN_FIT,
 * otherwise MIN_FIT with the start (left edge) in view. Until the user moves or zooms, every new
 * diagram (typing) gets the start view again; after that the view stays.
 *
 * Mouse wheel zooms around the mouse, dragging moves, double click on a node zooms to it
 * (focusElement), elsewhere it goes back to the start view; buttons call fitAll() / center() /
 * zoomBy(). The diagram can be moved until one of its edges is in the middle of the viewport.
 */

const MIN_FIT = 0.6;     // smallest scale of the start view
const MIN_SCALE = 0.2;
const MAX_SCALE = 3;
const FIT_MARGIN = 8;    // px around the diagram in the start view
const DRAG_THRESHOLD = 3;
const FOCUS_SELECTOR = '.rx-node';
const FOCUS_FILL = 0.6;       // part of the viewport a double clicked node takes (width or height)
const FOCUS_MAX_SCALE = 2;    // a small node (one char) is not blown up further

export class RegexDiagramView {
  /** @param {HTMLElement} container - viewport (overflow hidden) */
  constructor(container) {
    this._container = container;
    this._content = null;
    this._width = 0;
    this._height = 0;
    this._x = 0;
    this._y = 0;
    this._scale = 1;
    this._userMoved = false;
    this._drag = null;

    this._onWheel = event => this._wheel(event);
    this._onPointerDown = event => this._pointerDown(event);
    this._onPointerMove = event => this._pointerMove(event);
    this._onPointerUp = event => this._pointerUp(event);
    // on a node: zoom to it, elsewhere: start view
    this._onDoubleClick = event => {
      const node = this._content?.contains(event.target) ? event.target.closest(FOCUS_SELECTOR) : null;
      if (node)
        this.focusElement(node);
      else
        this.reset();
    };

    container.addEventListener('wheel', this._onWheel, { passive: false });
    container.addEventListener('pointerdown', this._onPointerDown);
    container.addEventListener('pointermove', this._onPointerMove);
    container.addEventListener('pointerup', this._onPointerUp);
    container.addEventListener('pointercancel', this._onPointerUp);
    container.addEventListener('dblclick', this._onDoubleClick);

    // the size is only known once the modal is open; a new size before any user move: start view again
    this._resize = new ResizeObserver(() => {
      if (this._userMoved)
        this._apply();
      else
        this._fit();
    });
    this._resize.observe(container);
  }

  /**
   * New diagram (the SVG, already in the container) or null (no diagram).
   * @param {SVGSVGElement|null} svg
   */
  setContent(svg) {
    this._content = svg;
    if (!svg)
      return;
    this._width = Number(svg.getAttribute('width')) || 0;
    this._height = Number(svg.getAttribute('height')) || 0;
    if (this._userMoved)
      this._apply();
    else
      this._fit();
  }

  /** start view, the next diagrams follow it again */
  reset() {
    this._userMoved = false;
    this._fit();
  }

  /** the whole diagram in view (at most 100 %), centered */
  fitAll() {
    this._userMoved = true;
    this._fit(MIN_SCALE);
  }

  /** centered at the current scale */
  center() {
    const { clientWidth: vw, clientHeight: vh } = this._container;
    this._x = (vw - this._width * this._scale) / 2;
    this._y = (vh - this._height * this._scale) / 2;
    this._userMoved = true;
    this._apply();
  }

  /**
   * Zooms to an element of the diagram (it takes FOCUS_FILL of the viewport, at most
   * FOCUS_MAX_SCALE) and centers it.
   * @param {SVGGraphicsElement} element
   */
  focusElement(element) {
    const { clientWidth: vw, clientHeight: vh } = this._container;
    const box = element.getBBox();
    if (!vw || !vh || !box.width || !box.height)
      return;
    this._scale = clamp(Math.min(vw * FOCUS_FILL / box.width, vh * FOCUS_FILL / box.height), MIN_SCALE, FOCUS_MAX_SCALE);
    this._x = vw / 2 - (box.x + box.width / 2) * this._scale;
    this._y = vh / 2 - (box.y + box.height / 2) * this._scale;
    this._userMoved = true;
    this._apply();
  }

  /** zooms around the middle of the viewport, factor > 1 = in */
  zoomBy(factor) {
    const { clientWidth: vw, clientHeight: vh } = this._container;
    this._zoomAt(vw / 2, vh / 2, this._scale * factor);
  }

  destroy() {
    const c = this._container;
    c.removeEventListener('wheel', this._onWheel);
    c.removeEventListener('pointerdown', this._onPointerDown);
    c.removeEventListener('pointermove', this._onPointerMove);
    c.removeEventListener('pointerup', this._onPointerUp);
    c.removeEventListener('pointercancel', this._onPointerUp);
    c.removeEventListener('dblclick', this._onDoubleClick);
    this._resize.disconnect();
  }

  // ─── View ─────────────────────────────────────────────────────────────────

  /** @param {number} [minScale] - smallest scale: start view MIN_FIT, "fit all" MIN_SCALE */
  _fit(minScale = MIN_FIT) {
    const { clientWidth: vw, clientHeight: vh } = this._container;
    if (!this._content || !vw || !vh || !this._width || !this._height)
      return;
    const fit = Math.min(1, (vw - FIT_MARGIN * 2) / this._width, (vh - FIT_MARGIN * 2) / this._height);
    this._scale = Math.max(minScale, fit);
    const w = this._width * this._scale;
    const h = this._height * this._scale;
    // fits: centered, too large: start (left / top) in view
    this._x = w <= vw ? (vw - w) / 2 : FIT_MARGIN;
    this._y = h <= vh ? (vh - h) / 2 : FIT_MARGIN;
    this._apply();
  }

  /** keeps an edge at most in the middle of the viewport, then sets the transform */
  _apply() {
    if (!this._content)
      return;
    const { clientWidth: vw, clientHeight: vh } = this._container;
    const w = this._width * this._scale;
    const h = this._height * this._scale;
    this._x = clamp(this._x, vw / 2 - w, vw / 2);
    this._y = clamp(this._y, vh / 2 - h, vh / 2);
    this._content.style.transform = `translate(${this._x}px, ${this._y}px) scale(${this._scale})`;
  }

  // ─── Input ────────────────────────────────────────────────────────────────

  _wheel(event) {
    if (!this._content)
      return;
    event.preventDefault();
    const rect = this._container.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    // line mode (Firefox) has small deltas
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    this._zoomAt(px, py, this._scale * Math.exp(-delta * 0.0015));
  }

  /** new scale, the viewport point (px, py) stays in place */
  _zoomAt(px, py, scale) {
    if (!this._content)
      return;
    scale = clamp(scale, MIN_SCALE, MAX_SCALE);
    this._x = px - (px - this._x) * (scale / this._scale);
    this._y = py - (py - this._y) * (scale / this._scale);
    this._scale = scale;
    this._userMoved = true;
    this._apply();
  }

  _pointerDown(event) {
    if (event.button !== 0 || !this._content)
      return;
    // no text selection / native drag while moving
    event.preventDefault();
    this._drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: this._x, y: this._y, moved: false, userMoved: this._userMoved };
    // Escape: back to the view from before the drag
    this._drag.stopEscape = addDragEscape(() => {
      const drag = this._drag;
      this._pointerUp({ pointerId: drag.id });
      this._x = drag.x;
      this._y = drag.y;
      this._userMoved = drag.userMoved;
      this._apply();
    });
  }

  _pointerMove(event) {
    const drag = this._drag;
    if (!drag || drag.id !== event.pointerId)
      return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD)
        return;
      drag.moved = true;
      this._container.setPointerCapture(event.pointerId);
      this._container.classList.add('is-dragging');
    }
    this._x = drag.x + dx;
    this._y = drag.y + dy;
    this._userMoved = true;
    this._apply();
  }

  _pointerUp(event) {
    const drag = this._drag;
    if (!drag || drag.id !== event.pointerId)
      return;
    this._drag = null;
    drag.stopEscape();
    this._container.classList.remove('is-dragging');
    if (this._container.hasPointerCapture(event.pointerId))
      this._container.releasePointerCapture(event.pointerId);
  }
}

