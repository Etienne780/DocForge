import { getActiveEnd } from '@common/GoToLine.js';
import { addDragEscape } from '@common/DragDropHelper.js';

/**
 * EditorLineNumbers - line numbers left of the doc editor input (like VS Code).
 *
 * One number per source line, at the top of its highlighter line (a wrapped line gets one number).
 * Only the visible numbers are rendered, again on scroll, on text / size changes of the highlighter
 * and when the cursor moves (the cursor line is marked). Click selects a line, dragging selects
 * several; the wheel over the numbers scrolls the input.
 */
export class EditorLineNumbers {
  /**
   * @param {HTMLTextAreaElement} textarea
   * @param {import('./EditorHighlighter.js').EditorHighlighter} highlighter
   * @param {HTMLElement} before - the gutter is inserted before this element (the input container)
   */
  constructor(textarea, highlighter, before) {
    this._textarea = textarea;
    this._highlighter = highlighter;
    this._enabled = true;
    this._frame = 0;
    this._digits = 0;
    /** @type {HTMLElement[]} reused number elements */
    this._pool = [];

    this._element = document.createElement('div');
    this._element.className = 'editor-line-numbers';
    this._element.setAttribute('aria-hidden', 'true');
    before.before(this._element);

    this._schedule = () => this._scheduleRender();
    textarea.addEventListener('scroll', this._schedule);
    textarea.addEventListener('selectionchange', this._schedule);

    // without word wrap a new width doesn't move the lines: only a new height (more / fewer visible lines) counts
    this._height = textarea.clientHeight;
    this._unsubscribeLayout = highlighter.onLayout(reason => {
      const height = textarea.clientHeight;
      const heightChanged = height !== this._height;
      this._height = height;
      if (reason === 'size' && !heightChanged && textarea.classList.contains('editor-input-nowrap'))
        return;
      this._scheduleRender();
    });

    // wheel over the numbers scrolls the input
    this._onWheel = event => {
      const factor = event.deltaMode === 1 ? parseFloat(getComputedStyle(textarea).lineHeight) || 20 : 1;
      textarea.scrollTop += event.deltaY * factor;
    };
    this._element.addEventListener('wheel', this._onWheel, { passive: true });

    this._setupSelection();
    this._scheduleRender();
  }

  /** Shows or hides the numbers. */
  setEnabled(enabled) {
    this._enabled = enabled;
    this._element.classList.toggle('hidden', !enabled);
    this._scheduleRender();
  }

  /** Renders again on the next frame (e.g. after the word wrap changed). */
  refresh() {
    this._scheduleRender();
  }

  destroy() {
    cancelAnimationFrame(this._frame);
    this._textarea.removeEventListener('scroll', this._schedule);
    this._textarea.removeEventListener('selectionchange', this._schedule);
    this._unsubscribeLayout();
    this._element.remove();
  }

  _scheduleRender() {
    if (this._frame)
      return;
    this._frame = requestAnimationFrame(() => {
      this._frame = 0;
      this._render();
    });
  }

  _render() {
    if (!this._enabled)
      return;

    const textarea = this._textarea;
    const visible = textarea.disabled ? [] : this._highlighter.getVisibleLines();

    // width for the largest number (at least 2 digits), set through the CSSOM
    const digits = Math.max(String(this._highlighter.getLineCount()).length, 2);
    if (digits !== this._digits) {
      this._digits = digits;
      this._element.style.setProperty('--line-number-digits', String(digits));
    }

    const activeLine = textarea.disabled ? -1 : this._highlighter.getLineIndexAt(getActiveEnd(textarea));

    while (this._pool.length < visible.length) {
      const number = document.createElement('div');
      number.className = 'editor-line-numbers__number';
      this._element.append(number);
      this._pool.push(number);
    }

    this._pool.forEach((number, i) => {
      const line = visible[i];
      number.classList.toggle('hidden', !line);
      if (!line)
        return;
      number.textContent = String(line.index + 1);
      number.style.top = `${line.top}px`;
      number.classList.toggle('editor-line-numbers__number--active', line.index === activeLine);
    });
  }

  // ─── Selecting lines ─────────────────────────────────────────────────────

  /** Line under a screen y position (above / below the input: the line at its edge). */
  _lineAtClientY(clientY) {
    const rect = this._element.getBoundingClientRect();
    return this._highlighter.getLineIndexAtY(clientY - rect.top + this._textarea.scrollTop);
  }

  _selectLines(anchor, line) {
    const from = this._highlighter.getLineRange(Math.min(anchor, line));
    const to = this._highlighter.getLineRange(Math.max(anchor, line));
    this._textarea.setSelectionRange(from.start, to.end, line < anchor ? 'backward' : 'forward');
  }

  _setupSelection() {
    let anchor = null;
    let stopEscape = null;

    this._element.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this._textarea.disabled)
        return;
      event.preventDefault();
      // Escape: the selection and scroll position from before
      const { selectionStart, selectionEnd, selectionDirection, scrollTop } = this._textarea;
      stopEscape?.();
      stopEscape = addDragEscape(() => {
        end();
        if (this._element.hasPointerCapture(event.pointerId))
          this._element.releasePointerCapture(event.pointerId);
        this._textarea.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        this._textarea.scrollTop = scrollTop;
      });
      anchor = this._lineAtClientY(event.clientY);
      this._textarea.focus({ preventScroll: true });
      this._selectLines(anchor, anchor);
      this._element.setPointerCapture(event.pointerId);
    });

    this._element.addEventListener('pointermove', event => {
      if (anchor === null)
        return;
      // above / below the input: scroll along while dragging
      const rect = this._element.getBoundingClientRect();
      if (event.clientY < rect.top)
        this._textarea.scrollTop -= rect.top - event.clientY;
      else if (event.clientY > rect.bottom)
        this._textarea.scrollTop += event.clientY - rect.bottom;
      this._selectLines(anchor, this._lineAtClientY(event.clientY));
    });

    const end = () => {
      anchor = null;
      stopEscape?.();
      stopEscape = null;
    };
    this._element.addEventListener('pointerup', end);
    this._element.addEventListener('pointercancel', end);
  }
}
