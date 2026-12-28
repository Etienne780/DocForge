import { escapeHTML } from '@common/Common.js';
import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';

/**
 * PreviewCodeView - the editable, highlighted example of the language editor preview.
 *
 * A transparent textarea lies on top of the highlighted lines (same font, padding and wrapping);
 * both are as large as the text, the outer element scrolls. Highlighted spans carry the data of
 * the annotate mode of the highlighter (data-t type, data-r rule, data-s state, data-k stack),
 * which the tooltip and Ctrl+Click read through a hit test below the textarea.
 * Also used by the style editor preview (plain click on a token, own marks).
 *
 * Debug mode (setDebug): the textarea is off, the lines come from the debugger (renderDebug),
 * a click on a token goes to its step.
 */
export class PreviewCodeView {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.scroll - scroll container
   * @param {HTMLElement} options.gutter - line numbers
   * @param {HTMLElement} options.lines - highlighted lines
   * @param {HTMLTextAreaElement} options.input
   * @param {(token: DOMStringMap) => string} options.describeToken - tooltip HTML of a token span
   * @param {(token: DOMStringMap) => void} [options.onCtrlClick]
   * @param {(token: DOMStringMap, element: HTMLElement) => void} [options.onTokenClick] - click without Ctrl and without a selection
   * @param {() => void} options.onCaret - caret / selection moved
   * @param {(stepIndex: number) => void} [options.onStepClick] - debug mode: a token was clicked
   */
  constructor({ scroll, gutter, lines, input, describeToken, onCtrlClick, onTokenClick, onCaret, onStepClick }) {
    this._scroll = scroll;
    this._gutter = gutter;
    this._lines = lines;
    this._input = input;
    this._describeToken = describeToken;
    this._onCtrlClick = onCtrlClick ?? (() => {});
    this._onTokenClick = onTokenClick ?? null;
    this._onCaret = onCaret;
    this._onStepClick = onStepClick ?? (() => {});

    this._debug = false;
    this._debugLine = 0;
    this._lastDebug = null;
    this._wrap = false;
    this._whitespace = false;
    this._markSelector = null;
    this._activeLine = -1;
    this._lineCount = 0;

    this._tooltip = document.createElement('div');
    this._tooltip.className = 'lang-preview-tooltip hidden';
    document.body.append(this._tooltip);

    this._tipFrame = 0;
    this._onMouseMove = event => {
      const { clientX, clientY } = event;
      if (this._tipFrame)
        return;
      this._tipFrame = requestAnimationFrame(() => {
        this._tipFrame = 0;
        this._showTooltip(clientX, clientY);
      });
    };
    this._onMouseLeave = () => this._hideTooltip();
    this._onClick = event => {
      const ctrl = event.ctrlKey || event.metaKey;
      if (!ctrl && (!this._onTokenClick || input.selectionStart !== input.selectionEnd))
        return;
      const token = this._tokenAt(event.clientX, event.clientY);
      if (ctrl && token?.dataset.r)
        this._onCtrlClick(token.dataset);
      else if (!ctrl && token && token.dataset.t !== 'linebreak')
        this._onTokenClick(token.dataset, token);
    };
    this._onSelection = () => {
      this._updateActiveLine();
      this._onCaret();
    };
    this._onLinesClick = event => {
      if (!this._debug)
        return;
      const step = event.target.closest?.('[data-step]');
      if (step)
        this._onStepClick(Number(step.dataset.step));
    };

    input.addEventListener('mousemove', this._onMouseMove);
    input.addEventListener('mouseleave', this._onMouseLeave);
    input.addEventListener('click', this._onClick);
    input.addEventListener('keyup', this._onSelection);
    input.addEventListener('mouseup', this._onSelection);
    input.addEventListener('focus', this._onSelection);
    input.addEventListener('input', this._onSelection);
    scroll.addEventListener('scroll', this._onMouseLeave);
    lines.addEventListener('click', this._onLinesClick);

    // wrapped lines change their height with the width: numbers follow
    this._resizeObserver = new ResizeObserver(() => {
      if (this._wrap)
        this._layoutGutter();
    });
    this._resizeObserver.observe(lines);
  }

  destroy() {
    cancelAnimationFrame(this._tipFrame);
    this._resizeObserver.disconnect();
    this._tooltip.remove();
    const input = this._input;
    input.removeEventListener('mousemove', this._onMouseMove);
    input.removeEventListener('mouseleave', this._onMouseLeave);
    input.removeEventListener('click', this._onClick);
    input.removeEventListener('keyup', this._onSelection);
    input.removeEventListener('mouseup', this._onSelection);
    input.removeEventListener('focus', this._onSelection);
    input.removeEventListener('input', this._onSelection);
    this._scroll.removeEventListener('scroll', this._onMouseLeave);
    this._lines.removeEventListener('click', this._onLinesClick);
  }

  // ─── Public ───────────────────────────────────────────────────────────────

  /** @param {boolean} wrap */
  setWrap(wrap) {
    this._wrap = wrap;
    this._input.setAttribute('wrap', wrap ? 'soft' : 'off');
    this._scroll.classList.toggle('is-wrapping', wrap);
    this._layoutGutter();
  }

  /** @param {boolean} show */
  setWhitespace(show) {
    if (this._whitespace === show)
      return;
    this._whitespace = show;
    // the markers are part of the rendered lines
    if (this._debug && this._lastDebug)
      this.renderDebug(this._lastDebug.lines, this._lastDebug.activeLine);
    else
      this.render(this._lastHtml, this._input.value);
  }

  /**
   * Debug mode on / off: the textarea is hidden (the text can't be edited), no tooltip.
   * Off draws the last live highlight again.
   * @param {boolean} debug
   */
  setDebug(debug) {
    if (this._debug === debug)
      return;
    this._debug = debug;
    this._lastDebug = null;
    this._hideTooltip();
    this._scroll.classList.toggle('is-debugging', debug);
    if (!debug)
      this.render(this._lastHtml, this._input.value);
  }

  /**
   * Debug mode: shows lines built by the debugger, the line of the current step is the active one.
   * @param {string[]} lineHtml - HTML per line
   * @param {number} activeLine - 0-based
   */
  renderDebug(lineHtml, activeLine) {
    this._lastDebug = { lines: lineHtml, activeLine };
    this._debugLine = activeLine;
    this._renderLines(lineHtml, lineHtml.length);
    this._lines.querySelector('.lang-debug__current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** Underlines the tokens of a rule (the selected one in the tree). */
  setSelectedRule(ruleId) {
    this.setMarkSelector(ruleId ? `[data-r="${CSS.escape(ruleId)}"]` : null);
  }

  /** Marks the token spans matching a selector (null: none). */
  setMarkSelector(selector) {
    this._markSelector = selector ?? null;
    this._markTokens();
  }

  /** Puts a new text into the input (another example), caret at the start. */
  setText(text) {
    this._input.value = text;
    this._input.setSelectionRange(0, 0);
    this._scroll.scrollTo(0, 0);
    this.render(null, text);
  }

  /**
   * Keeps the input as large as its text while the highlight of a new text is on its way
   * (the lines still show the old one).
   */
  syncSize() {
    const lines = this._lines;
    lines.style.minHeight = '';
    lines.style.minWidth = '';
    lines.style.minHeight = `${this._input.scrollHeight}px`;
    if (!this._wrap)
      lines.style.minWidth = `${this._input.scrollWidth}px`;
    this._renderGutter(this._input.value.split('\n').length);
  }

  /**
   * Shows the lines of `text`: highlighted (`html` of the highlighter) or plain (null).
   * @param {string|null} html
   * @param {string} text
   */
  render(html, text) {
    this._lastHtml = html;
    if (this._debug)
      return; // the debugger draws the lines
    const count = text.split('\n').length;
    const lineHtml = html != null
      ? syntaxHighlighter.splitHighlightedHtmlIntoLines(html)
      : text.split('\n').map(line => escapeHTML(line));
    this._renderLines(lineHtml, count);
  }

  _renderLines(lineHtml, count) {
    const parts = [];
    for (let i = 0; i < count; i++)
      parts.push(`<div class="lang-preview__line">${lineHtml[i] ?? ''}</div>`);

    const lines = this._lines;
    lines.innerHTML = parts.join('');
    lines.style.minHeight = '';
    lines.style.minWidth = '';

    if (this._whitespace)
      this._markWhitespace();
    this._markTokens();
    this._activeLine = -1;
    this._renderGutter(count);
    this._updateActiveLine();
  }

  /** @returns {{ line: number, col: number }} 1-based position of the caret */
  getCaretPosition() {
    const value = this._input.value;
    const offset = this._input.selectionStart ?? 0;
    const before = value.slice(0, offset);
    const line = before.split('\n').length;
    const col = offset - before.lastIndexOf('\n');
    return { line, col };
  }

  // ─── Lines ────────────────────────────────────────────────────────────────

  _renderGutter(count) {
    if (count !== this._lineCount) {
      this._lineCount = count;
      const numbers = [];
      for (let i = 1; i <= count; i++)
        numbers.push(`<div class="lang-preview__number">${i}</div>`);
      this._gutter.innerHTML = numbers.join('');
      this._activeLine = -1;
    }
    this._layoutGutter();
    this._updateActiveLine();
  }

  /** With word wrap a line can be higher than one row: its number gets the same height. */
  _layoutGutter() {
    const numbers = this._gutter.children;
    const lines = this._lines.children;
    for (let i = 0; i < numbers.length; i++)
      numbers[i].style.height = this._wrap && lines[i] ? `${lines[i].offsetHeight}px` : '';
  }

  _updateActiveLine() {
    const index = this._debug ? this._debugLine : this.getCaretPosition().line - 1;
    if (index === this._activeLine)
      return;
    this._gutter.children[this._activeLine]?.classList.remove('is-active');
    this._lines.children[this._activeLine]?.classList.remove('is-active');
    this._activeLine = index;
    this._gutter.children[index]?.classList.add('is-active');
    this._lines.children[index]?.classList.add('is-active');
  }

  /** Spaces and tabs get a marker (drawn by CSS, the text keeps its width). */
  _markWhitespace() {
    const walker = document.createTreeWalker(this._lines, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (/[ \t]/.test(walker.currentNode.nodeValue))
        nodes.push(walker.currentNode);
    }

    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/([ \t])/)) {
        if (part === ' ' || part === '\t') {
          const marker = document.createElement('span');
          marker.className = `lang-preview__ws lang-preview__ws--${part === ' ' ? 'space' : 'tab'}`;
          marker.textContent = part;
          fragment.append(marker);
        } else if (part) {
          fragment.append(part);
        }
      }
      node.replaceWith(fragment);
    }
  }

  _markTokens() {
    this._lines.querySelectorAll('.is-marked').forEach(el => el.classList.remove('is-marked'));
    if (this._markSelector)
      this._lines.querySelectorAll(this._markSelector).forEach(el => el.classList.add('is-marked'));
  }

  // ─── Tooltip ──────────────────────────────────────────────────────────────

  /** The token span below the textarea at a screen point. */
  _tokenAt(clientX, clientY) {
    const input = this._input;
    input.style.pointerEvents = 'none';
    const element = document.elementFromPoint(clientX, clientY);
    input.style.pointerEvents = '';
    if (!element || !this._lines.contains(element))
      return null;
    return element.closest('[data-t]');
  }

  _showTooltip(clientX, clientY) {
    // the mouse can have left the input since the move (fast into a sidebar)
    if (this._debug || !this._input.matches(':hover')) {
      this._hideTooltip();
      return;
    }
    const token = this._tokenAt(clientX, clientY);
    if (!token || token.dataset.t === 'linebreak') {
      this._hideTooltip();
      return;
    }

    if (token !== this._tipToken) {
      this._tipToken = token;
      this._tooltip.innerHTML = this._describeToken(token.dataset);
    }
    this._tooltip.classList.remove('hidden');

    // next to the mouse, inside the window
    const tip = this._tooltip;
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const left = Math.min(clientX + 14, window.innerWidth - width - 8);
    const top = clientY + 18 + height > window.innerHeight ? clientY - height - 10 : clientY + 18;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  _hideTooltip() {
    // a move still waiting for its frame would show it again
    cancelAnimationFrame(this._tipFrame);
    this._tipFrame = 0;
    this._tipToken = null;
    this._tooltip.classList.add('hidden');
  }
}
