import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { escapeHTML } from '@common/Common.js';
import { check, getCaptureGroupNames } from './RegexSupportCheck.js';
import { splitLines } from './RegexMatcher.js';
import { renderRegexDiagram } from './RegexDiagram.js';
import { RegexDiagramView } from './RegexDiagramView.js';
import { RegexDebugBar } from './RegexDebugBar.js';
import { runRegex } from './RegexEngine.js';
import { RegexGlossary } from './RegexGlossary.js';
import { getChevronLeftIcon, getChevronRightIcon, getZoomInIcon, getZoomOutIcon, getFitIcon, getCenterIcon, getBugIcon, getInfoIcon, getBookIcon } from '@ui/Icon.js';

const ZOOM_STEP = 1.25;

const tr = (key, vars) => t(`languageEditor.regexEditor.${key}`, vars);
const tx = (key, vars) => escapeHTML(tr(key, vars));

/** the engine got no answer in this time: catastrophic backtracking, the worker is terminated */
const MATCH_TIMEOUT_MS = 1500;
/** rows of the match list (the marks in the text show all matches) */
const MAX_LIST_ROWS = 500;
/** group colors (--regex-group-1..n) */
const GROUP_COLORS = 6;

/** own example text of the last modal (this session): start text of a modal without a given example */
let _lastOwnText = null;
/** glossary column open in the last modal (this session) */
let _glossaryOpen = false;
let _modalCount = 0;

/**
 * Opens the regex editor: edit a pattern, test it on an example (marks + match list, like the
 * highlighter line by line) and see the warnings of RegexSupportCheck.
 *
 * @param {Object} options
 * @param {string} options.value               - current pattern
 * @param {boolean} [options.caseInsensitive]  - flag i of the rule (shown, used for the matches)
 * @param {string|null} [options.example]      - given example; without it there are no tabs, only the own text
 * @param {string} [options.title]
 * @param {boolean} [options.anchoredAfter]    - balanced lookahead "after": the highlighter tests ^(?:pattern) without flags
 *                                               on the rest of the line behind the brackets (no lexer mode, empty is fine)
 * @param {boolean} [options.allowEmpty]       - an empty match is fine (end regex: it leaves the state), no warning
 * @param {(value: string) => void} options.onApply
 */
export function openRegexEditor({ value, caseInsensitive = false, example = null, title = '', anchoredAfter = false, allowEmpty = false, onApply }) {
  new RegexEditorModal({ value: value ?? '', caseInsensitive, example, title, anchoredAfter, allowEmpty, onApply });
}

class RegexEditorModal {
  constructor({ value, caseInsensitive, example, title, anchoredAfter, allowEmpty, onApply }) {
    this._caseInsensitive = !anchoredAfter && caseInsensitive;
    this._anchoredAfter = anchoredAfter;
    this._allowEmpty = anchoredAfter || allowEmpty;
    this._example = typeof example === 'string' ? splitLines(example).join('\n') : null;
    this._onApply = onApply;
    this._tab = this._example != null ? 'given' : 'own';
    // a new modal with an example starts the own text as a copy of it (also after an earlier modal)
    this._ownText = this._example ?? _lastOwnText ?? '';
    this._mode = 'all';
    this._result = { ok: true, error: null, matches: [], truncated: false };
    this._selected = -1;
    this._requestId = 0;
    this._worker = null;
    this._timeout = 0;
    this._frame = 0;
    this._hoverNode = null;       // diagram node under the mouse
    this._inputHoverPos = null;   // pattern index under the mouse in the input
    this._charWidth = 0;

    const id = `regex-editor-modal-${++_modalCount}`;
    this._overlay = buildStandardModal(id, {
      title: title || tr('title'),
      bodyHTML: this._bodyHTML(),
      footerHTML: `<span class="regex-editor__apply-warning is-invisible" data-role="apply-warning" aria-hidden="true">${tx('applyInvalid')}</span>`,
      primaryLabel: tr('apply'),
      wide: 'xl',
      onPrimary: () => this._apply(),
    });
    this._overlay.classList.add('regex-editor-overlay');
    this._el = role => this._overlay.querySelector(`[data-role="${role}"]`);

    this._input = this._el('pattern');
    this._text = this._el('text');
    this._lines = this._el('lines');
    this._input.value = value;
    this._diagramView = new RegexDiagramView(this._el('diagram'));
    this._caretStart = { line: 0, col: 0 };
    this._debugVisible = false;
    this._debugBar = new RegexDebugBar(this._el('debug'), {
      onChange: () => {
        this._renderLines();
        this._renderDiagram();
      },
      onStop: () => this._setDebugVisible(false),
    });

    this._wire();
    this._setTab(this._tab);
    this._setMode(this._mode);
    this._updatePattern();

    this._stopWatching = onModalClose(this._overlay, () => this._destroy());
    openModal(this._overlay);
    if (_glossaryOpen)
      this._setGlossaryVisible(true);
    this._input.focus();
    this._input.setSelectionRange(value.length, value.length);
  }

  // ─── Markup ───────────────────────────────────────────────────────────────

  _bodyHTML() {
    const flags = this._anchoredAfter ? '' : `gd${this._caseInsensitive ? 'i' : ''}`;
    const tabs = this._example != null
      ? `<div class="regex-editor__seg" data-role="tabs" role="tablist">
          <button type="button" class="regex-editor__seg-button" data-tab="given" role="tab">${tx('tabGiven')}</button>
          <button type="button" class="regex-editor__seg-button" data-tab="own" role="tab">${tx('tabOwn')}</button>
        </div>`
      : `<span class="regex-editor__label">${tx('example')}</span>`;
    const modes = this._anchoredAfter
      ? ''
      : `<div class="regex-editor__seg" data-role="modes" role="radiogroup">
          <button type="button" class="regex-editor__seg-button" data-mode="all" role="radio" title="${tx('modeAllTitle')}">${tx('modeAll')}</button>
          <button type="button" class="regex-editor__seg-button" data-mode="lexer" role="radio" title="${tx('modeLexerTitle')}">${tx('modeLexer')}</button>
        </div>`;

    return `
      <div class="regex-editor">
        <section class="regex-editor__diagram">
          <div class="regex-editor__diagram-canvas" data-role="diagram" title="${tx('diagramControls')}"></div>
          <div class="regex-editor__diagram-tools" data-role="diagram-tools">
            <button type="button" class="icon-button icon-button--small" data-view="fit" title="${tx('diagramFit')}" aria-label="${tx('diagramFit')}">${getFitIcon()}</button>
            <button type="button" class="icon-button icon-button--small" data-view="center" title="${tx('diagramCenter')}" aria-label="${tx('diagramCenter')}">${getCenterIcon()}</button>
            <button type="button" class="icon-button icon-button--small" data-view="out" title="${tx('diagramZoomOut')}" aria-label="${tx('diagramZoomOut')}">${getZoomOutIcon()}</button>
            <button type="button" class="icon-button icon-button--small" data-view="in" title="${tx('diagramZoomIn')}" aria-label="${tx('diagramZoomIn')}">${getZoomInIcon()}</button>
          </div>
        </section>

        <section class="regex-editor__section regex-editor__pattern">
          <span class="regex-editor__label">${tx('pattern')}</span>
          <div class="regex-editor__pattern-row">
            <span class="regex-editor__delimiter" aria-hidden="true">/</span>
            <div class="regex-editor__input-wrap">
              <div class="regex-editor__mirror" data-role="mirror" aria-hidden="true"></div>
              <input class="form-input regex-editor__input" data-role="pattern" spellcheck="false" autocomplete="off" aria-label="${tx('pattern')}">
            </div>
            <span class="regex-editor__delimiter" aria-hidden="true">/</span>
            <span class="regex-editor__flags" title="${escapeHTML(this._anchoredAfter ? tr('flagsAfterTitle') : tr('flagsTitle'))}">${escapeHTML(flags || '–')}</span>
            <button type="button" class="icon-button regex-editor__debug-toggle" data-role="debug-toggle" aria-pressed="false"
              title="${tx('debugToggle')}" aria-label="${tx('debugToggle')}">${getBugIcon()}</button>
            <button type="button" class="icon-button regex-editor__glossary-toggle" data-role="glossary-toggle" aria-pressed="false"
              title="${escapeHTML(t('regexGlossary.toggle'))}" aria-label="${escapeHTML(t('regexGlossary.toggle'))}">${getBookIcon()}</button>
          </div>
          <ul class="regex-editor__issues" data-role="issues"></ul>
        </section>

        <section class="regex-debug hidden" data-role="debug"></section>

        <section class="regex-editor__section regex-editor__example">
          <div class="regex-editor__example-head">
            ${tabs}
            ${modes}
            <span class="regex-editor__hint" data-role="hint" tabindex="0">${getInfoIcon()}</span>
            <div class="regex-editor__nav">
              <span class="regex-editor__count" data-role="count"></span>
              <button type="button" class="icon-button icon-button--small" data-role="prev" title="${tx('prevMatch')}" aria-label="${tx('prevMatch')}"
                data-shortcut-label="LanguageEditor:regexPrevMatch" data-shortcut-context="languageEditor" data-shortcut-target="title" data-shortcut-title="${tx('prevMatch')}">${getChevronLeftIcon()}</button>
              <button type="button" class="icon-button icon-button--small" data-role="next" title="${tx('nextMatch')}" aria-label="${tx('nextMatch')}"
                data-shortcut-label="LanguageEditor:regexNextMatch" data-shortcut-context="languageEditor" data-shortcut-target="title" data-shortcut-title="${tx('nextMatch')}">${getChevronRightIcon()}</button>
            </div>
          </div>
          <div class="regex-editor__example-body">
            <div class="regex-editor__code-scroll" data-role="scroll">
              <div class="regex-editor__code">
                <div class="regex-editor__lines" data-role="lines"></div>
                <textarea class="regex-editor__text" data-role="text" spellcheck="false" autocomplete="off" wrap="off" aria-label="${tx('example')}"></textarea>
              </div>
            </div>
            <div class="regex-editor__matches" data-role="matches"></div>
          </div>
        </section>
      </div>
      <aside class="regex-glossary hidden" data-role="glossary"></aside>`;
  }

  _wire() {
    this._input.addEventListener('input', () => this._updatePattern());
    this._input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this._apply();
      }
    });

    this._text.addEventListener('input', () => {
      if (this._tab !== 'own')
        return;
      this._ownText = this._text.value;
      _lastOwnText = this._ownText;
      this._syncSize();
      this._requestMatches();
      this._updateDebugRun();
    });
    // the caret in the example is the start of the step debugger (without a selected match)
    for (const type of ['click', 'keyup'])
      this._text.addEventListener(type, () => this._setCaretStart());

    this._el('tabs')?.addEventListener('click', event => {
      const button = event.target.closest('[data-tab]');
      if (button)
        this._setTab(button.dataset.tab);
    });
    this._el('modes')?.addEventListener('click', event => {
      const button = event.target.closest('[data-mode]');
      if (button)
        this._setMode(button.dataset.mode);
    });

    this._el('issues').addEventListener('click', event => {
      const row = event.target.closest('[data-start]');
      if (!row)
        return;
      this._input.focus();
      this._input.setSelectionRange(Number(row.dataset.start), Number(row.dataset.end));
    });

    this._el('matches').addEventListener('click', event => {
      const row = event.target.closest('[data-match]');
      if (row)
        this._select(Number(row.dataset.match), { scroll: true });
    });
    this._el('prev').addEventListener('click', () => this._step(-1));
    this._el('next').addEventListener('click', () => this._step(1));
    // F3 / Shift+F3 (InitHotkeys.js, context languageEditor)
    this._stopStepShortcut = eventBus.on('regexEditor:step', ({ direction }) => this._step(direction));
    // F10 / Shift+F10 / F5 / Shift+F5: the keys of the language debugger
    // a key opens the bar first
    this._stopDebugShortcut = eventBus.on('regexEditor:debug-step', ({ action }) => {
      if (!this._debugVisible)
        this._setDebugVisible(true);
      else
        this._debugBar.action(action);
    });

    this._el('diagram-tools').addEventListener('click', event => {
      const action = event.target.closest('[data-view]')?.dataset.view;
      if (action === 'fit')
        this._diagramView.fitAll();
      else if (action === 'center')
        this._diagramView.center();
      else if (action === 'in')
        this._diagramView.zoomBy(ZOOM_STEP);
      else if (action === 'out')
        this._diagramView.zoomBy(1 / ZOOM_STEP);
    });
    this._el('debug-toggle').addEventListener('click', () => this._setDebugVisible(!this._debugVisible));
    this._el('glossary-toggle').addEventListener('click', () => this._setGlossaryVisible(this._el('glossary').classList.contains('hidden')));

    // diagram <-> pattern: the hovered node (or the one at the mouse / caret in the input) is marked in both
    const diagram = this._el('diagram');
    diagram.addEventListener('mouseover', event => {
      this._hoverNode = event.target.closest?.('.rx-node') ?? null;
      this._updateHighlight();
    });
    diagram.addEventListener('mouseleave', () => {
      this._hoverNode = null;
      this._updateHighlight();
    });
    this._input.addEventListener('mousemove', event => {
      this._inputHoverPos = this._positionAt(event.clientX);
      this._updateHighlight();
    });
    this._input.addEventListener('mouseleave', () => {
      this._inputHoverPos = null;
      this._updateHighlight();
    });
    for (const type of ['keyup', 'click', 'select', 'focus', 'blur', 'scroll'])
      this._input.addEventListener(type, () => this._updateHighlight());
  }

  // ─── Pattern ──────────────────────────────────────────────────────────────

  _source() {
    return this._input.value;
  }

  _updatePattern() {
    const source = this._source();
    const issues = check(source, { caseInsensitive: this._caseInsensitive, allowEmpty: this._allowEmpty });
    const error = issues.some(issue => issue.level === 'error');
    _setVisible(this._el('apply-warning'), error);

    this._el('issues').innerHTML = issues.map(issue => {
      const snippet = source.slice(issue.start, issue.end);
      const where = issue.end > issue.start
        ? `<code class="regex-editor__issue-where">${escapeHTML(_shorten(snippet))}</code>`
        : '';
      return `
        <li class="regex-editor__issue regex-editor__issue--${issue.level}" data-start="${issue.start}" data-end="${issue.end}"
          title="${tx('issueSelect')}">
          <span class="regex-editor__issue-level">${tx(issue.level)}</span>
          ${where}
          <span class="regex-editor__issue-text">${escapeHTML(issue.message)}</span>
        </li>`;
    }).join('');

    this._groupNames = getCaptureGroupNames(source);
    // renders the diagram too (new run of the step debugger)
    this._updateDebugRun();
    this._requestMatches();
  }

  // ─── Diagram ──────────────────────────────────────────────────────────────

  /**
   * The diagram with the captured texts: of the current debugger step, else of the selected match.
   * The node of the debugger step is marked.
   */
  _renderDiagram() {
    const diagram = this._el('diagram');
    const lines = splitLines(this._currentText());
    const step = this._debugBar.getStep();
    const match = this._result.matches[this._selected];
    let captures = null;
    if (step) {
      const line = lines[this._debugBar.getStart().lineIndex] ?? '';
      captures = step.captures.map(range => (range ? line.slice(range[0], range[1]) : null));
    } else if (match) {
      const line = lines[match.line] ?? '';
      captures = match.groups.map(range => (range ? line.slice(range[0], range[1]) : null));
    }
    const { ok, svg } = renderRegexDiagram(this._source(), { captures });
    diagram.innerHTML = ok ? svg : `<span class="regex-editor__placeholder">${tx('diagramInvalid')}</span>`;
    // keeps the view (pan / zoom) of the user, else the start view of the new diagram
    const svgElement = diagram.querySelector('svg');
    this._diagramView.setContent(svgElement);
    if (step && svgElement) {
      const node = _nodeForRange(svgElement, step.start, step.end);
      node?.classList.add('is-step', `is-step--${step.kind}`);
    }
    this._hoverNode = null;
    this._updateHighlight();
  }

  // ─── Step debugger ────────────────────────────────────────────────────────

  /**
   * New run of the own engine: at the start of the selected match, else at the caret in the
   * example (one attempt at that position, like the lexer).
   */
  _updateDebugRun() {
    const source = this._source();
    const lines = splitLines(this._currentText());
    const match = this._result.matches[this._selected];
    const start = match ? { line: match.line, col: match.start } : this._caretStart;
    const lineIndex = Math.max(0, Math.min(start.line, lines.length - 1));
    const line = lines[lineIndex] ?? '';
    const col = Math.min(start.col, line.length);

    let valid = true;
    try {
      new RegExp(source, this._caseInsensitive ? 'i' : '');
    } catch {
      valid = false;
    }
    const run = valid ? runRegex(source, line, col, { ignoreCase: this._caseInsensitive }) : null;
    this._debugBar.setRun(run, {
      source,
      line,
      lineIndex,
      col,
      startLabel: tr(match ? 'debug.startMatch' : 'debug.startCaret', { line: lineIndex + 1, col: col + 1 }),
    });
    // open bar without a step (the regex was invalid): the first step of the new run
    if (this._debugVisible && !this._debugBar.getStep())
      this._debugBar.action('first');
  }

  /**
   * Bug button / stop: shows the bar between the pattern and the example and goes to the first
   * step, or hides it (the example and the diagram show the matches again).
   */
  _setDebugVisible(visible) {
    this._debugVisible = visible;
    this._el('debug').classList.toggle('hidden', !visible);
    const toggle = this._el('debug-toggle');
    toggle.classList.toggle('is-active', visible);
    toggle.setAttribute('aria-pressed', String(visible));
    if (visible)
      this._debugBar.action('first');
    else
      this._debugBar.stop();
    // the marked line depends on the open bar (caret start)
    this._renderLines();
  }

  /**
   * Glossary column right of the editor (built on the first open); the modal gets wider for it.
   * Its visibility is kept for the session.
   */
  _setGlossaryVisible(visible) {
    const column = this._el('glossary');
    if (visible && !this._glossary)
      this._glossary = new RegexGlossary(column, { onClose: () => this._setGlossaryVisible(false) });
    column.classList.toggle('hidden', !visible);
    this._overlay.querySelector('.modal').classList.toggle('has-glossary', visible);
    const toggle = this._el('glossary-toggle');
    toggle.classList.toggle('is-active', visible);
    toggle.setAttribute('aria-pressed', String(visible));
    _glossaryOpen = visible;
    if (visible)
      this._glossary.focusSearch();
  }

  /** the caret in the example becomes the start of the debugger (a selected match is let go) */
  _setCaretStart() {
    const before = this._text.value.slice(0, this._text.selectionStart ?? 0);
    const line = before.split('\n').length - 1;
    const start = { line, col: before.length - (before.lastIndexOf('\n') + 1) };

    // caret in a match: that match is selected, like a click on its row in the list
    const hit = this._result.matches.findIndex(match => match.line === start.line
      && (match.end > match.start ? match.start <= start.col && start.col < match.end : match.start === start.col));
    if (hit >= 0) {
      if (hit !== this._selected) {
        this._caretStart = start;
        this._select(hit);
        this._el('matches').querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }

    if (start.line === this._caretStart.line && start.col === this._caretStart.col && this._selected < 0)
      return;
    this._caretStart = start;
    if (this._selected >= 0) {
      this._selected = -1;
      this._el('matches').querySelectorAll('.is-selected').forEach(row => row.classList.remove('is-selected'));
      this._renderCount();
    }
    this._updateDebugRun();
  }

  /** marks the active diagram node and its place in the pattern */
  _updateHighlight() {
    if (!this._overlay)
      return;
    const svg = this._el('diagram').querySelector('svg');
    let node = this._hoverNode && svg?.contains(this._hoverNode) ? this._hoverNode : null;
    if (!node && svg) {
      const focused = document.activeElement === this._input;
      const pos = this._inputHoverPos ?? (focused ? this._input.selectionStart : null);
      if (pos != null)
        node = _innermostNodeAt(svg, pos);
    }
    svg?.querySelectorAll('.rx-node.is-active').forEach(element => element.classList.remove('is-active'));
    node?.classList.add('is-active');
    this._renderMirror(node ? [Number(node.dataset.start), Number(node.dataset.end)] : null);
  }

  /** layer behind the input: the text (invisible) with the marked range, scrolled like the input */
  _renderMirror(range) {
    const mirror = this._el('mirror');
    const value = this._source();
    mirror.innerHTML = range && range[1] > range[0]
      ? `${escapeHTML(value.slice(0, range[0]))}<span class="regex-editor__source-mark">${escapeHTML(value.slice(range[0], range[1]))}</span>${escapeHTML(value.slice(range[1]))} `
      : `${escapeHTML(value)} `;
    mirror.scrollLeft = this._input.scrollLeft;
  }

  /** index of the char under the mouse in the input (monospace), null outside the text */
  _positionAt(clientX) {
    const input = this._input;
    const style = getComputedStyle(input);
    if (!this._charWidth) {
      const canvas = document.createElement('canvas').getContext('2d');
      canvas.font = style.font;
      this._charWidth = canvas.measureText('0'.repeat(10)).width / 10 || 7;
    }
    const x = clientX - input.getBoundingClientRect().left - parseFloat(style.paddingLeft) - parseFloat(style.borderLeftWidth) + input.scrollLeft;
    const pos = Math.floor(x / this._charWidth);
    return x < 0 || pos >= input.value.length ? null : pos;
  }

  // ─── Example ──────────────────────────────────────────────────────────────

  _currentText() {
    return this._tab === 'given' ? (this._example ?? '') : this._ownText;
  }

  _setTab(tab) {
    this._tab = tab;
    this._el('tabs')?.querySelectorAll('[data-tab]').forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    this._text.readOnly = tab === 'given';
    this._text.value = this._currentText();
    this._text.placeholder = tab === 'own' ? tr('ownPlaceholder') : '';
    this._el('scroll').classList.toggle('is-readonly', tab === 'given');
    this._el('scroll').scrollTo(0, 0);
    this._selected = -1;
    // the marks of the other text don't fit: plain until the new ones are there
    this._result = { ok: true, error: null, matches: [], truncated: false };
    this._caretStart = { line: 0, col: 0 };
    // renders the lines too
    this._updateDebugRun();
    this._requestMatches();
  }

  _setMode(mode) {
    this._mode = mode;
    this._el('modes')?.querySelectorAll('[data-mode]').forEach(button => {
      const active = button.dataset.mode === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
    });
    const hint = this._el('hint');
    // info icon next to the mode switch (text in the tooltip), invisible in "all": the row doesn't move
    hint.title = this._anchoredAfter ? tr('hintAfter') : tr('hintLexer');
    hint.setAttribute('aria-label', hint.title);
    _setVisible(hint, this._anchoredAfter || mode === 'lexer');
    this._selected = -1;
    this._requestMatches();
  }

  /** keeps the lines as large as the textarea text until the marks of the new text are drawn */
  _syncSize() {
    this._lines.style.minHeight = '';
    this._lines.style.minWidth = '';
    this._lines.style.minHeight = `${this._text.scrollHeight}px`;
    this._lines.style.minWidth = `${this._text.scrollWidth}px`;
  }

  // ─── Matching (worker) ────────────────────────────────────────────────────

  _requestMatches() {
    if (!this._overlay)
      return;
    // one request per frame (typing)
    if (this._frame)
      return;
    this._frame = requestAnimationFrame(() => {
      this._frame = 0;
      this._runMatches();
    });
  }

  _runMatches() {
    const source = this._source();
    const text = this._currentText();
    const id = ++this._requestId;

    // a running request is outdated: a hanging engine would block the next one
    if (this._timeout) {
      this._terminateWorker();
    }
    const worker = this._ensureWorker();
    clearTimeout(this._timeout);
    this._timeout = setTimeout(() => {
      this._timeout = 0;
      this._terminateWorker();
      if (id === this._requestId)
        this._showResult({ ok: false, error: tr('timeout'), matches: [], truncated: false, timeout: true });
    }, MATCH_TIMEOUT_MS);

    // anchoredAfter: the pattern alone (with 'd' for the groups); the highlighter puts ^(?: ) around it
    worker.postMessage({ id, source, text, caseInsensitive: this._caseInsensitive, mode: this._anchoredAfter ? 'all' : this._mode });
  }

  _ensureWorker() {
    if (!this._worker) {
      this._worker = new Worker(new URL('./RegexMatchWorker.js', import.meta.url), { type: 'module' });
      this._worker.onmessage = event => {
        if (event.data.id !== this._requestId)
          return;
        clearTimeout(this._timeout);
        this._timeout = 0;
        this._showResult(event.data);
      };
    }
    return this._worker;
  }

  _terminateWorker() {
    clearTimeout(this._timeout);
    this._timeout = 0;
    this._worker?.terminate();
    this._worker = null;
  }

  _showResult(result) {
    if (!this._overlay)
      return;
    this._result = result;
    if (this._selected >= result.matches.length)
      this._selected = -1;
    this._renderMatchList();
    // the selected match can be another one now: new debugger start; renders lines + diagram
    this._updateDebugRun();
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _renderLines() {
    const lines = splitLines(this._currentText());
    const byLine = new Map();
    this._result.matches.forEach((match, index) => {
      if (!byLine.has(match.line))
        byLine.set(match.line, []);
      byLine.get(match.line).push({ match, index });
    });

    // the line of the debugger shows the current step instead of the matches
    const step = this._debugBar.getStep();
    const debugStart = this._debugBar.getStart();
    // line of the selected match, else (debugger open) the line of the caret start: lighter background
    const selected = this._result.matches[this._selected];
    const markedLine = selected ? selected.line : (this._debugVisible ? this._caretStart.line : -1);
    this._lines.innerHTML = lines.map((line, lineIndex) => {
      const html = step && lineIndex === debugStart.lineIndex
        ? _debugLineHTML(line, debugStart.start, step)
        : _lineHTML(line, byLine.get(lineIndex) ?? [], this._selected);
      return `<div class="regex-editor__line${lineIndex === markedLine ? ' is-marked' : ''}">${html}</div>`;
    }).join('');
    this._lines.style.minHeight = '';
    this._lines.style.minWidth = '';
    if (step)
      this._lines.querySelector('.regex-debug__cursor')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  _renderMatchList() {
    const { ok, error, matches, timeout } = this._result;
    const list = this._el('matches');
    this._renderCount();

    if (!ok) {
      list.innerHTML = timeout || this._source()
        ? `<p class="regex-editor__empty ${timeout ? 'is-error' : ''}">${escapeHTML(timeout ? error : tr('noMatchInvalid'))}</p>`
        : '';
      return;
    }

    if (!matches.length) {
      list.innerHTML = `<p class="regex-editor__empty">${tx('noMatch')}</p>`;
      return;
    }

    const lines = splitLines(this._currentText());
    const rows = matches.slice(0, MAX_LIST_ROWS).map((match, index) => {
      const line = lines[match.line] ?? '';
      const groups = match.groups.map((range, g) => {
        const name = this._groupNames?.[g];
        const label = name ? `${g + 1} ${name}` : String(g + 1);
        const classes = `regex-editor__group regex-editor__group--${(g % GROUP_COLORS) + 1}`;
        // a group around the whole match: its text is the match text, not shown twice
        if (range && range[0] === match.start && range[1] === match.end && match.end > match.start)
          return `<span class="${classes}" title="${tx('groupWholeMatch')}"><span class="regex-editor__group-label">${escapeHTML(label)}</span></span>`;
        const value = range ? `<code>${escapeHTML(_shorten(_visible(line.slice(range[0], range[1]))))}</code>` : `<span class="regex-editor__undefined">${tx('groupUnset')}</span>`;
        return `<span class="${classes}"><span class="regex-editor__group-label">${escapeHTML(label)}</span>${value}</span>`;
      }).join('');
      const text = match.end > match.start
        ? `<code>${escapeHTML(_shorten(_visible(line.slice(match.start, match.end))))}</code>`
        : `<span class="regex-editor__undefined">${tx('emptyMatch')}</span>`;
      return `
        <div class="regex-editor__match-row ${index === this._selected ? 'is-selected' : ''}" data-match="${index}" role="button" tabindex="0">
          <span class="regex-editor__match-pos">${tx('position', { line: match.line + 1, col: match.start + 1 })}</span>
          <span class="regex-editor__match-text">${text}</span>
          <span class="regex-editor__match-groups">${groups}</span>
        </div>`;
    });
    const more = matches.length > MAX_LIST_ROWS
      ? `<p class="regex-editor__empty">${tx('moreMatches', { count: matches.length - MAX_LIST_ROWS })}</p>`
      : '';
    list.innerHTML = rows.join('') + more;
  }

  /** previous / next match, from the last one back to the first (and the other way) */
  _step(direction) {
    const count = this._result.matches.length;
    if (!count)
      return;
    const index = this._selected < 0
      ? (direction > 0 ? 0 : count - 1)
      : (this._selected + direction + count) % count;
    this._select(index, { scroll: true });
  }

  _select(index, { scroll = false } = {}) {
    this._selected = index;
    this._el('matches').querySelectorAll('[data-match]').forEach(row =>
      row.classList.toggle('is-selected', Number(row.dataset.match) === index));
    // the debugger starts at the match; renders lines + diagram
    this._updateDebugRun();
    this._renderCount();
    if (scroll) {
      this._lines.querySelector('.is-selected-match')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this._el('matches').querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
    }
  }

  /** "12 matches" or "3 / 12" with a selected match; prev / next only with matches */
  _renderCount() {
    const { ok, matches, truncated } = this._result;
    const count = ok ? matches.length : 0;
    let text = '';
    if (ok && this._selected >= 0)
      text = tr('countSelected', { index: this._selected + 1, count });
    else if (ok)
      text = truncated ? tr('countTruncated', { count }) : tr('count', { count });
    this._el('count').textContent = text;
    this._el('prev').disabled = !count;
    this._el('next').disabled = !count;
  }

  // ─── Apply / close ────────────────────────────────────────────────────────

  _apply() {
    const value = this._source();
    closeModal(this._overlay);
    this._onApply?.(value);
  }

  _destroy() {
    this._stopWatching?.();
    this._stopStepShortcut?.();
    this._stopDebugShortcut?.();
    this._diagramView?.destroy();
    cancelAnimationFrame(this._frame);
    this._terminateWorker();
    this._overlay?.remove();
    this._overlay = null;
  }
}

// ─── Line markup ─────────────────────────────────────────────────────────────

/**
 * The line of the step debugger: the range from the start to the current position and a cursor
 * bar there, colored by the kind of the step (fail, backtrack, success).
 * @param {string} line
 * @param {number} start - start position of the run
 * @param {import('./RegexEngine.js').RegexStep} step
 */
function _debugLineHTML(line, start, step) {
  const from = Math.min(start, step.pos);
  const to = Math.max(start, step.pos);
  const cursor = `<span class="regex-debug__cursor regex-debug__cursor--${step.kind}"></span>`;
  const range = to > from ? `<span class="regex-debug__range">${escapeHTML(line.slice(from, to))}</span>` : '';
  const atEnd = step.pos === to;
  return escapeHTML(line.slice(0, from))
    + (atEnd ? range + cursor : cursor + range)
    + escapeHTML(line.slice(to));
}

/** diagram node of a range: the deepest one with exactly that range, else the smallest around it */
function _nodeForRange(svg, start, end) {
  let exact = null;
  let around = null;
  let aroundLength = Infinity;
  for (const node of svg.querySelectorAll('.rx-node[data-start]')) {
    const s = Number(node.dataset.start);
    const e = Number(node.dataset.end);
    if (s === start && e === end)
      exact = node;
    else if (s <= start && e >= end && e - s <= aroundLength) {
      around = node;
      aroundLength = e - s;
    }
  }
  return exact ?? around;
}

/**
 * One line with its matches: the match as a mark, each group inside it in its color (the innermost
 * group wins where they nest), an empty match as a thin bar.
 * @param {string} line
 * @param {Array<{ match: Object, index: number }>} entries - matches of this line, in order
 * @param {number} selected - index of the selected match
 */
function _lineHTML(line, entries, selected) {
  if (!entries.length)
    return escapeHTML(line);

  let html = '';
  let pos = 0;
  for (const { match, index } of entries) {
    if (match.start < pos)
      continue; // overlaps (can't happen line by line, to be safe)
    html += escapeHTML(line.slice(pos, match.start));
    const classes = ['regex-editor__mark', index % 2 ? 'is-odd' : '', index === selected ? 'is-selected-match' : ''].filter(Boolean).join(' ');
    if (match.end === match.start) {
      html += `<span class="${classes} regex-editor__mark--empty" data-match="${index}"></span>`;
      continue;
    }
    html += `<span class="${classes}" data-match="${index}">${_groupsHTML(line, match)}</span>`;
    pos = match.end;
  }
  return html + escapeHTML(line.slice(pos));
}

function _groupsHTML(line, match) {
  const groups = match.groups
    .map((range, g) => (range && range[1] > range[0] ? { start: range[0], end: range[1], g } : null))
    .filter(Boolean);
  if (!groups.length)
    return escapeHTML(line.slice(match.start, match.end));

  const cuts = new Set([match.start, match.end]);
  groups.forEach(group => { cuts.add(group.start); cuts.add(group.end); });
  const points = [...cuts].filter(p => p >= match.start && p <= match.end).sort((a, b) => a - b);

  let html = '';
  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i];
    const to = points[i + 1];
    const text = escapeHTML(line.slice(from, to));
    // innermost group: the shortest one around the segment (the later one when equal)
    let inner = null;
    for (const group of groups) {
      if (group.start <= from && group.end >= to && (!inner || group.end - group.start <= inner.end - inner.start))
        inner = group;
    }
    html += inner
      ? `<span class="regex-editor__group-mark regex-editor__group-mark--${(inner.g % GROUP_COLORS) + 1}">${text}</span>`
      : text;
  }
  return html;
}

/**
 * Innermost diagram node at a place of the pattern (shortest range, the deeper one when equal).
 * At the end of a node (caret behind it) the node before counts.
 */
function _innermostNodeAt(svg, pos) {
  const nodes = [...svg.querySelectorAll('.rx-node[data-start]')];
  const find = p => {
    let best = null;
    let bestLength = Infinity;
    for (const node of nodes) {
      const start = Number(node.dataset.start);
      const end = Number(node.dataset.end);
      if (start <= p && p < end && end - start <= bestLength) {
        best = node;
        bestLength = end - start;
      }
    }
    return best;
  };
  return find(pos) ?? (pos > 0 ? find(pos - 1) : null);
}

/** shows / hides an element without changing the layout (it keeps its place) */
function _setVisible(element, visible) {
  element.classList.toggle('is-invisible', !visible);
  element.setAttribute('aria-hidden', String(!visible));
}

/** tabs and spaces visible in the match list */
function _visible(text) {
  return text.replace(/\t/g, '→').replace(/ /g, '·');
}

function _shorten(text, max = 80) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
