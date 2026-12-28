import { tokenizeLine, lineStateKey, INITIAL_LINE_STATE, findUnclosedLines } from './EditorTokenizer.js';
import { getFootnoteLabels } from './ToolbarHelper.js';
import { findTagRanges, getExcludedTagSpans, TAG_ISSUE } from '@core/tags/TagFilter.js';
import { t } from '@core/i18n/I18n.js';

/**
 * EditorHighlighter - syntax highlighting for a textarea.
 *
 * The textarea stays the input (undo, selection, IME and all editor helpers keep working),
 * its text is transparent. A layer with the same font, padding and wrapping lies behind it
 * and shows the highlighted text, one element per source line. On a change only the changed
 * lines are tokenized again, plus the following lines whose start state changed
 * (e.g. after opening a code fence).
 *
 * Changes made through the textarea fire `input` and are picked up automatically.
 * After setting `textarea.value` from code, call update().
 */
export class EditorHighlighter {
  /**
   * @param {HTMLTextAreaElement} textarea - Its parent must be positioned (the layer is inserted before it).
   * @param {object} [options]
   * @param {(slug: string) => string|null} [options.getRefError] - Why a [[slug]] link is broken (null = fine), shown as tooltip.
   * @param {(name: string) => { unknown: boolean, description: string }} [options.getTagInfo]
   * @param {() => string[]|null} [options.getActiveTags] - preview tag filter: dims excluded tag sections
   * @param {() => boolean} [options.isTagOverlayOn] - highlights all tag sections in the color of their tag
   * @param {(target: string) => string|null} [options.getEmbedError] - why the target of an embed is broken, shown as tooltip
   */
  constructor(textarea, { getRefError = () => null, getTagInfo = () => ({ unknown: false, description: '' }), getActiveTags = () => null, isTagOverlayOn = () => false, getEmbedError = () => null } = {}) {
    this._textarea = textarea;
    this._getRefError = getRefError;
    this._getEmbedError = getEmbedError;
    this._getTagInfo = getTagInfo;
    this._getActiveTags = getActiveTags;
    this._isTagOverlayOn = isTagOverlayOn;
    this._tagScan = null;
    /** @type {Map<number, Array<string|null>>} line -> problem per tag marker */
    this._tagIssues = new Map();

    this._layer = document.createElement('div');
    this._layer.className = 'editor-highlight';
    this._layer.setAttribute('aria-hidden', 'true');
    this._content = document.createElement('div');
    this._content.className = 'editor-highlight__content';
    // search marks, behind the lines
    this._marksLayer = document.createElement('div');
    this._marksLayer.className = 'editor-highlight__marks';
    // all tag sections (tag overlay), behind the lines
    this._tagLayer = document.createElement('div');
    this._tagLayer.className = 'editor-highlight__tags';
    // tag sections left out by the preview filter, over the lines
    this._dimLayer = document.createElement('div');
    this._dimLayer.className = 'editor-highlight__dims';
    this._content.append(this._tagLayer, this._marksLayer, this._dimLayer);
    this._layer.append(this._content);
    textarea.before(this._layer);

    /** @type {Array<{ element: HTMLElement, startKey: string|null, endState: object|null }>} */
    this._rows = [];
    /** @type {Map<number, { messages: string[], severity: string }>} */
    this._problemLines = new Map();
    this._lines = [];
    this._lineStarts = [0];
    this._value = null;
    /** @type {Array<{ start: number, end: number, type: 'match'|'active'|'range' }>} */
    this._marks = [];
    this._size = '';
    /** @type {Set<() => void>} called after the lines or the size changed (e.g. line numbers) */
    this._layoutListeners = new Set();

    this._onInput = () => this.update();
    this._onScroll = () => this._syncScroll();
    textarea.addEventListener('input', this._onInput);
    textarea.addEventListener('scroll', this._onScroll);

    // tooltips of marked tokens ([data-tooltip], e.g. a missing end): the layer gets no mouse
    // events, so the textarea's own title shows the text of the token under the mouse
    this._tooltipFrame = 0;
    this._onMouseMove = event => {
      if (this._tooltipFrame)
        return;
      const { clientX, clientY } = event;
      this._tooltipFrame = requestAnimationFrame(() => {
        this._tooltipFrame = 0;
        this._updateTooltip(clientX, clientY);
      });
    };
    this._onMouseLeave = () => this._setTooltip('');
    textarea.addEventListener('mousemove', this._onMouseMove);
    textarea.addEventListener('mouseleave', this._onMouseLeave);

    // the textarea's client area changes with the split pane and when its scrollbar appears
    this._resizeObserver = new ResizeObserver(() => this._syncSize());
    this._resizeObserver.observe(textarea);

    this.update();
  }

  /** Renders the changed lines of the textarea value. */
  update() {
    const value = this._textarea.value;
    if (value === this._value)
      return;
    this._value = value;

    const lines = value.split('\n');
    const old = this._lines;

    // unchanged lines at the start and at the end
    const max = Math.min(lines.length, old.length);
    let start = 0;
    while (start < max && lines[start] === old[start])
      start++;
    let end = 0;
    while (end < max - start && lines[lines.length - 1 - end] === old[old.length - 1 - end])
      end++;

    // a new / removed footnote definition changes how references in other lines look
    const footnotes = getFootnoteLabels(lines).defined;
    const footnoteKey = [...footnotes].sort().join('\n');
    const retokenizeAll = footnoteKey !== this._footnoteKey;
    this._footnoteKey = footnoteKey;
    this._footnotes = footnotes;

    // missing / extra tag ends need the whole text
    const previousTagIssues = this._tagIssues;
    this._tagIssues = this._findTagIssues(value);

    const insertedCount = lines.length - end - start;
    const inserted = Array.from({ length: insertedCount }, () => this._createRow());

    this._rows.slice(start, old.length - end).forEach(row => row.element.remove());
    const next = this._rows[old.length - end]?.element ?? null;
    const fragment = document.createDocumentFragment();
    inserted.forEach(row => fragment.append(row.element));
    this._content.insertBefore(fragment, next);

    this._rows = [...this._rows.slice(0, start), ...inserted, ...this._rows.slice(old.length - end)];
    this._lines = lines;
    this._lineStarts = [0];
    for (let i = 0, offset = 0; i < lines.length - 1; i++) {
      offset += lines[i].length + 1;
      this._lineStarts.push(offset);
    }

    // tokenize the new lines, then continue as long as the start state of a kept line changed
    let state = start > 0 ? this._rows[start - 1].endState : INITIAL_LINE_STATE;
    for (let i = start; i < lines.length; i++) {
      const row = this._rows[i];
      const startKey = lineStateKey(state);
      if (!retokenizeAll && i >= start + insertedCount && row.startKey === startKey)
        break;

      const result = tokenizeLine(lines[i], state, this._tokenizeOptions(i));
      row.element.innerHTML = result.html || '<br>';
      row.tagKey = this._tagIssueKey(i);
      row.startKey = startKey;
      row.endState = result.state;
      state = result.state;
    }

    this._markUnclosed(lines);
    this._markTagIssues(lines, previousTagIssues);

    this._syncSize();
    this._renderTagLayers();
    this._syncScroll();
    this._notifyLayout('lines');
  }

  /** Tag overlay and dimmed tag sections (after the filter or the overlay setting changed). */
  updateTagLayers() {
    this.update();
    this._renderTagLayers();
  }

  /**
   * Called after the lines changed ('lines') or the client area changed size ('size', other wrapping).
   * @param {(reason: 'lines'|'size') => void} listener
   * @returns {() => void} unsubscribe
   */
  onLayout(listener) {
    this._layoutListeners.add(listener);
    return () => this._layoutListeners.delete(listener);
  }

  _notifyLayout(reason) {
    this._layoutListeners.forEach(listener => listener(reason));
  }

  /** Number of source lines. */
  getLineCount() {
    this.update();
    return this._lines.length;
  }

  /** Index of the source line that contains a text position. */
  getLineIndexAt(position) {
    this.update();
    const clamped = Math.max(0, Math.min(position, this._value.length));
    let low = 0;
    let high = this._lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this._lineStarts[mid] <= clamped)
        low = mid;
      else
        high = mid - 1;
    }
    return low;
  }

  /** Text range of a source line: `end` is after its line break (end of the text for the last line). */
  getLineRange(lineIndex) {
    this.update();
    const start = this._lineStarts[lineIndex] ?? this._value.length;
    const end = this._lineStarts[lineIndex + 1] ?? this._value.length;
    return { start, end };
  }

  /**
   * Source line at a y position of the content (scroll position included, padding counts to the
   * first / last line).
   */
  getLineIndexAtY(y) {
    this.update();
    let low = 0;
    let high = this._rows.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this._rows[mid].element.offsetTop <= y)
        low = mid;
      else
        high = mid - 1;
    }
    return low;
  }

  /**
   * Source lines that are (partly) visible in the textarea, with their top in the client area
   * (scroll position applied). Wrapped lines are one entry.
   * @returns {Array<{ index: number, top: number }>}
   */
  getVisibleLines() {
    this.update();
    const { scrollTop, clientHeight } = this._textarea;
    const lines = [];
    for (let i = this.getLineIndexAtY(scrollTop); i < this._rows.length; i++) {
      const top = this._rows[i].element.offsetTop - scrollTop;
      if (top >= clientHeight)
        break;
      lines.push({ index: i, top });
    }
    return lines;
  }

  /** Renders every line again (e.g. after the project links changed). */
  refresh() {
    this._rows.forEach(row => row.element.remove());
    this._rows = [];
    this._lines = [];
    this._value = null;
    this._unclosed = new Set();
    this._tagIssues = new Map();
    this.update();
    this.setProblemLines(this._problemLines);
  }

  /**
   * Underlines source lines with a problem, with the messages as tooltip. The marks move along with
   * their lines, a line that is edited loses its mark until this is called again.
   * @param {Map<number, { messages: string[], severity: string }>} problems - line index -> problem
   */
  setProblemLines(problems) {
    this.update();
    this._problemLines = problems;
    this._rows.forEach(({ element }, i) => {
      const problem = problems.get(i);
      element.classList.toggle('editor-highlight__line--error', problem?.severity === 'error');
      element.classList.toggle('editor-highlight__line--warning', problem?.severity === 'warning');
      if (problem)
        element.dataset.tooltip = problem.messages.join('\n');
      else
        delete element.dataset.tooltip;
    });
  }

  /**
   * Marks the opening line of every block without an end (findUnclosedLines). Only lines whose
   * mark changed, or that were just re-tokenized without it, are rendered again.
   */
  _markUnclosed(lines) {
    const startState = i => (i > 0 ? this._rows[i - 1]?.endState : null) ?? INITIAL_LINE_STATE;
    const next = findUnclosedLines(lines, startState, i => this._rows[i]?.endState ?? null);
    const previous = this._unclosed ?? new Set();

    for (const i of new Set([...previous, ...next])) {
      const row = this._rows[i];
      if (!row || i >= lines.length)
        continue;
      const marked = next.has(i);
      // rows render unmarked when tokenized in update(), so a still marked row needs it again too
      if (!marked && row.element.dataset.unclosed !== '1')
        continue;
      const result = tokenizeLine(lines[i], startState(i), this._tokenizeOptions(i, marked));
      row.element.innerHTML = result.html || '<br>';
      row.element.dataset.unclosed = marked ? '1' : '';
      row.tagKey = this._tagIssueKey(i);
    }

    this._unclosed = next;
  }

  _tokenizeOptions(lineIndex, unclosed = false) {
    return {
      getRefError: this._getRefError,
      isFootnoteValid: label => this._footnotes.has(label),
      getTagInfo: this._getTagInfo,
      getEmbedError: this._getEmbedError,
      tagMarkerIssues: this._tagIssues.get(lineIndex) ?? null,
      unclosed,
    };
  }

  /** Missing end / end without section, per line and marker. */
  _findTagIssues(value) {
    const result = new Map();
    this._tagScan = null;
    if (!value.includes('<!--'))
      return result;

    const scan = findTagRanges(value);
    this._tagScan = scan;
    const issueAt = new Map();
    for (const issue of scan.issues) {
      if (issue.code === TAG_ISSUE.MISSING_END)
        issueAt.set(issue.start, t('tags.missingEnd'));
      else if (issue.code === TAG_ISSUE.ORPHAN_END)
        issueAt.set(issue.start, t('tags.orphanEnd'));
      else if (issue.code === TAG_ISSUE.CROSSES_SECTION)
        issueAt.set(issue.start, t('tags.crossesSection'));
    }
    if (!issueAt.size)
      return result;

    const perLine = new Map();
    for (const marker of scan.markers) {
      // the tokenizer only sees one-line markers
      if (value.slice(marker.start, marker.end).includes('\n'))
        continue;
      const list = perLine.get(marker.line) ?? [];
      list.push(issueAt.get(marker.start) ?? null);
      perLine.set(marker.line, list);
    }
    for (const [line, list] of perLine) {
      if (list.some(Boolean))
        result.set(line, list);
    }
    return result;
  }

  _tagIssueKey(lineIndex) {
    return this._tagIssues.get(lineIndex)?.map(issue => issue ?? '').join('|') ?? '';
  }

  /** Re-renders lines whose tag problems changed. */
  _markTagIssues(lines, previous) {
    for (const i of new Set([...previous.keys(), ...this._tagIssues.keys()])) {
      const row = this._rows[i];
      if (!row || i >= lines.length || row.tagKey === this._tagIssueKey(i))
        continue;
      const startState = (i > 0 ? this._rows[i - 1]?.endState : null) ?? INITIAL_LINE_STATE;
      const result = tokenizeLine(lines[i], startState, this._tokenizeOptions(i, this._unclosed?.has(i) ?? false));
      row.element.innerHTML = result.html || '<br>';
      row.tagKey = this._tagIssueKey(i);
    }
  }

  /** @returns {import('./EditorTokenizer.js').LineState} state at the start of a line */
  getLineStartState(lineIndex) {
    this.update();
    return lineIndex > 0 ? this._rows[lineIndex - 1]?.endState ?? INITIAL_LINE_STATE : INITIAL_LINE_STATE;
  }

  /**
   * Screen position of a text position, measured in the highlighted line (same layout as the textarea).
   * @param {number} position - index in the textarea value
   * @returns {{ left: number, top: number, bottom: number }|null}
   */
  getCaretRect(position) {
    this.update();
    const location = this._locate(position);
    if (!location)
      return null;

    if (location.node.nodeType === Node.TEXT_NODE) {
      const range = document.createRange();
      range.setStart(location.node, location.offset);
      range.collapse(true);
      const rect = range.getClientRects()[0];
      if (rect)
        return { left: rect.left, top: rect.top, bottom: rect.bottom };
    }

    // empty line
    const element = location.element;
    const rect = element.getBoundingClientRect();
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight) || rect.height;
    return { left: rect.left, top: rect.top, bottom: rect.top + lineHeight };
  }

  /**
   * Marks ranges of the text (search matches) behind the highlighted text.
   * Call it again after the text changed, the positions are not moved along.
   * @param {Array<{ start: number, end: number, type?: 'match'|'active'|'range' }>} marks
   */
  setMarks(marks) {
    this._marks = marks ?? [];
    this._renderMarks();
  }

  /**
   * Position of a source line inside the textarea's client area (scroll position applied).
   * @returns {{ top: number, height: number }|null} height of the first visual line (wrapped lines are taller)
   */
  getLineBox(lineIndex) {
    this.update();
    const element = this._rows[lineIndex]?.element;
    if (!element)
      return null;
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight) || element.offsetHeight;
    return { top: element.offsetTop - this._textarea.scrollTop, height: lineHeight };
  }

  /**
   * Highlights one source line (go to line preview), null removes it.
   * Meant for a short time without edits: a re-rendered line loses it.
   * @param {number|null} lineIndex
   */
  setTargetLine(lineIndex) {
    this._targetLine?.classList.remove('editor-highlight__line--target');
    this._targetLine = null;
    if (lineIndex == null)
      return;
    this.update();
    this._targetLine = this._rows[lineIndex]?.element ?? null;
    this._targetLine?.classList.add('editor-highlight__line--target');
  }

  /** Scrolls the textarea so that `position` is visible (about a third from the top if it wasn't). */
  scrollToPosition(position) {
    this.update();
    const location = this._locate(position);
    if (!location)
      return;

    const textarea = this._textarea;
    const lineTop = location.element.offsetTop;
    const lineHeight = location.element.offsetHeight;
    if (lineTop < textarea.scrollTop || lineTop + lineHeight > textarea.scrollTop + textarea.clientHeight)
      textarea.scrollTop = Math.max(0, lineTop - textarea.clientHeight / 3);

    // without word wrap the position can be outside horizontally
    const caret = this.getCaretRect(position);
    const area = textarea.getBoundingClientRect();
    if (caret && (caret.left < area.left || caret.left > area.left + textarea.clientWidth))
      textarea.scrollLeft += caret.left - area.left - textarea.clientWidth / 2;
  }

  destroy() {
    this._textarea.removeEventListener('input', this._onInput);
    this._textarea.removeEventListener('scroll', this._onScroll);
    this._textarea.removeEventListener('mousemove', this._onMouseMove);
    this._textarea.removeEventListener('mouseleave', this._onMouseLeave);
    cancelAnimationFrame(this._tooltipFrame);
    this._resizeObserver.disconnect();
    this._layer.remove();
  }

  /** Text of the [data-tooltip] token or line at a screen point (only a few have one), a token before its line. */
  _updateTooltip(x, y) {
    let text = '';
    for (const token of this._content.querySelectorAll('[data-tooltip]')) {
      for (const rect of token.getClientRects()) {
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          text = token.dataset.tooltip;
          break;
        }
      }
    }
    this._setTooltip(text);
  }

  _setTooltip(text) {
    if (text)
      this._textarea.title = text;
    else
      this._textarea.removeAttribute('title');
  }

  _createRow() {
    const element = document.createElement('div');
    element.className = 'editor-highlight__line';
    return { element, startKey: null, endState: null, tagKey: '' };
  }

  /**
   * Text node and offset of a text position inside its line element.
   * The line's text nodes hold the source text 1:1 (entities are single characters).
   * @returns {{ element: HTMLElement, node: Node, offset: number }|null} node is the line element for empty lines
   */
  _locate(position) {
    const clamped = Math.max(0, Math.min(position, this._value.length));
    let low = 0;
    let high = this._lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this._lineStarts[mid] <= clamped)
        low = mid;
      else
        high = mid - 1;
    }

    const element = this._rows[low]?.element;
    if (!element)
      return null;

    let remaining = clamped - this._lineStarts[low];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node;
    let last = null;
    while ((node = walker.nextNode())) {
      if (remaining <= node.length)
        return { element, node, offset: remaining };
      remaining -= node.length;
      last = node;
    }

    return last ? { element, node: last, offset: last.length } : { element, node: element, offset: 0 };
  }

  /**
   * Overlay: every section in the color of its first tag; dims: outermost excluded sections. Markers included.
   * Sections of whole lines are one box each. A nested one cuts its lines out of the outer one, so the colors
   * don't add up; the bar on the left shows all sections a line is in.
   */
  _renderTagLayers() {
    this._tagLayer.replaceChildren();
    this._dimLayer.replaceChildren();
    const ranges = this._tagScan?.ranges ?? [];
    if (!ranges.length)
      return;

    if (this._isTagOverlayOn()) {
      const fragment = document.createDocumentFragment();
      const blocks = ranges.filter(range => this._isLineRange(range));
      for (const range of ranges) {
        const tag = range.parsed.names[0] ?? '';
        if (!blocks.includes(range)) {
          this._getTextRects(range).forEach(rect => fragment.append(_buildTagBox('editor-highlight__tag editor-highlight__tag--text', rect, tag)));
          continue;
        }
        const nested = blocks.filter(other => other !== range && other.start >= range.start && other.end <= range.end);
        this._getLineBoxes(range, nested).forEach(rect => fragment.append(_buildTagBox('editor-highlight__tag', rect, tag)));
        const [box] = this._getLineBoxes(range);
        const bar = _buildTagBox('editor-highlight__tag-bar', box, tag);
        bar.style.left = `${box.left - (range.depth ? 3 : 6)}px`;
        bar.style.width = '';
        fragment.append(bar);
      }
      this._tagLayer.append(fragment);
    }

    for (const span of getExcludedTagSpans(ranges, this._getActiveTags())) {
      const range = ranges.find(other => other.start === span.start);
      const rects = this._isLineRange(range) ? this._getLineBoxes(range) : this._getTextRects(range);
      this._dimLayer.append(...rects.map(rect => _buildTagBox('editor-highlight__dim', rect)));
    }
  }

  /** Both markers are alone on their lines (or the end is missing). */
  _isLineRange(range) {
    return range.open.block && (!range.close || range.close.block);
  }

  /** @returns {number[]} first and last line of a section, markers included */
  _getRangeLines(range) {
    return [this.getLineIndexAt(range.start), this.getLineIndexAt(range.end)];
  }

  /**
   * Boxes over the whole lines of a section, without the lines of the nested ones.
   * @returns {{ left: number, top: number, width: number, height: number }[]}
   */
  _getLineBoxes(range, nested = []) {
    const [first, last] = this._getRangeLines(range);
    const skipped = nested.map(other => this._getRangeLines(other)).sort((a, b) => a[0] - b[0]);
    const boxes = [];
    const add = (from, to) => {
      const start = this._rows[from]?.element;
      const end = this._rows[to]?.element;
      if (from <= to && start && end)
        boxes.push({ left: start.offsetLeft, top: start.offsetTop, width: start.offsetWidth, height: end.offsetTop + end.offsetHeight - start.offsetTop });
    };

    let line = first;
    for (const [from, to] of skipped) {
      add(line, from - 1);
      line = Math.max(line, to + 1);
    }
    add(line, last);
    return boxes;
  }

  /** One rect per visual line of a section inside the text (the browser gives one per token). */
  _getTextRects(range) {
    const from = this._locate(range.start);
    const to = this._locate(range.end);
    if (!from || !to)
      return [];

    const origin = this._content.getBoundingClientRect();
    const domRange = document.createRange();
    const merged = [];
    const [first, last] = this._getRangeLines(range);
    for (let line = first; line <= last; line++) {
      const walker = document.createTreeWalker(this._rows[line].element, NodeFilter.SHOW_TEXT);
      let started = line > first || from.node === from.element;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        started ||= node === from.node;
        if (!started)
          continue;
        domRange.setStart(node, node === from.node ? from.offset : 0);
        domRange.setEnd(node, node === to.node ? to.offset : node.length);
        for (const rect of domRange.getClientRects()) {
          if (rect.width)
            _mergeLineRect(merged, rect.left - origin.left, rect.top - origin.top, rect.right - origin.left, rect.bottom - origin.top);
        }
        if (node === to.node)
          break;
      }
    }
    return merged.map(({ left, top, right, bottom }) => ({ left, top, width: right - left, height: bottom - top }));
  }

  _renderMarks() {
    // the positions refer to the current textarea value (first: update() can render the marks itself)
    this.update();

    this._marksLayer.replaceChildren();
    if (!this._marks.length)
      return;

    const origin = this._content.getBoundingClientRect();
    const fragment = document.createDocumentFragment();

    for (const { start, end, type = 'match' } of this._marks) {
      const from = this._locate(start);
      const to = this._locate(end);
      if (!from || !to)
        continue;

      const range = document.createRange();
      range.setStart(from.node, from.offset);
      range.setEnd(to.node, to.offset);

      for (const rect of range.getClientRects()) {
        if (!rect.width && type !== 'range')
          continue;
        const mark = document.createElement('div');
        mark.className = `editor-highlight__mark editor-highlight__mark--${type}`;
        mark.style.left = `${rect.left - origin.left}px`;
        mark.style.top = `${rect.top - origin.top}px`;
        mark.style.width = `${rect.width}px`;
        mark.style.height = `${rect.height}px`;
        fragment.append(mark);
      }
    }

    this._marksLayer.append(fragment);
  }

  /** The layer covers the textarea's client area (without its scrollbars). */
  _syncSize() {
    const { clientWidth, clientHeight } = this._textarea;
    this._layer.style.width = `${clientWidth}px`;
    this._layer.style.height = `${clientHeight}px`;

    // other line wrapping: the marks move
    const size = `${clientWidth}x${clientHeight}`;
    if (size !== this._size) {
      this._size = size;
      if (this._marks.length)
        this._renderMarks();
      this._renderTagLayers();
      this._notifyLayout('size');
    }
  }

  _syncScroll() {
    const { scrollLeft, scrollTop } = this._textarea;
    this._content.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`;
  }
}

/** Adds a rect to the one of the same visual line, if there is one. */
function _mergeLineRect(rects, left, top, right, bottom) {
  const middle = (top + bottom) / 2;
  const same = rects.find(rect => middle > rect.top && middle < rect.bottom);
  if (!same) {
    rects.push({ left, top, right, bottom });
    return;
  }
  same.left = Math.min(same.left, left);
  same.top = Math.min(same.top, top);
  same.right = Math.max(same.right, right);
  same.bottom = Math.max(same.bottom, bottom);
}

/** Positioned box of a tag layer. */
function _buildTagBox(className, { left, top, width, height }, tag = '') {
  const element = document.createElement('div');
  element.className = className;
  if (tag)
    element.dataset.tag = tag;
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
  return element;
}
