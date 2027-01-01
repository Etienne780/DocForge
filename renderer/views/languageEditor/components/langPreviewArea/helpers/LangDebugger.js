import { escapeHTML, clamp } from '@common/Common.js';
import { buildSearchFieldHTML } from '@common/SearchField.js';
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { ResizeController } from '@core/ResizeController.js';
import {
  getSkipBackIcon,
  getChevronLeftIcon,
  getChevronRightIcon,
  getTrackNextIcon,
  getSkipForwardIcon,
  getStopIcon,
  getCheckMarkIcon,
  getXIcon,
  getStackIcon,
} from '@ui/Icon.js';
import { getStateName, findRuleOwnerState } from '../../helpers/LangEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.debug.${key}`, vars));

/** Max length of the matched text in the list of rules tried. */
const MATCH_PREVIEW_LENGTH = 14;
/** Max length of a token in the result. */
const TOKEN_PREVIEW_LENGTH = 22;
/** Same as MAX_DEBUG_STEPS in SyntaxHighlightWorker.js (only for the notice). */
const MAX_STEPS = 20000;

const shorten = (text, max) => text.length > max ? `${text.slice(0, max)}…` : text;

/**
 * LangDebugger - the debugger of the language editor preview: the steps of a debug run of the
 * highlighter (see DebugStep in SyntaxHighlightWorker.js), the step bar (buttons, counter,
 * slider with the matches of the marked rule) and the details below the code (rules tried,
 * result, state stack). The code itself is drawn by PreviewCodeView from buildLines().
 *
 * Steps of whitespace only content are skipped by the navigation (they are still colored).
 */
export class LangDebugger {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.bar
   * @param {HTMLElement} options.details
   * @param {() => Object|null} options.getLang
   * @param {(stateId: string, ruleId: string|null) => void} options.onSelectRule
   * @param {() => void} options.onChange - the current step changed (draw the code again)
   * @param {() => void} options.onStop - leave the debug mode
   */
  constructor({ bar, details, getLang, onSelectRule, onChange, onStop }) {
    this._bar = bar;
    this._details = details;
    this._getLang = getLang;
    this._onSelectRule = onSelectRule;
    this._onChange = onChange;
    this._onStop = onStop;

    this._steps = [];
    this._nav = [];       // indices of the steps the navigation stops at
    this._navPos = 0;     // position in _nav
    this._text = '';
    this._truncated = false;
    this._markRuleId = null;
    this._lastStackKey = '';
    this._symbolSources = new Map(); // name -> { type, source } of the predefined / hoisted symbols
    this._collapsed = new Set();     // closed sections of the stack column (_sectionKey)
    this._stackQuery = '';

    this._buildBar();
    this._buildDetails();

    this._resize = new ResizeController(details, {
      initialSize: 230,
      minSize: 120,
      maxSize: 520,
      keepRatio: false,
      direction: 'top',
    });
    this._stopLayoutReset = eventBus.on('layout:reset', () => this._resize.reset());
  }

  destroy() {
    this._stopLayoutReset();
    this._resize.destroy();
  }

  // ─── Run ──────────────────────────────────────────────────────────────────

  /**
   * A new debug run (first one, or the language / text changed): stays at the same text position.
   * @param {{ steps: Object[], truncated: boolean, symbols: Array<{ name: string, type: string, source: string }> }|null} run
   * @param {string} text
   */
  setRun(run, text) {
    const offset = this.currentStep()?.start ?? null;
    this._steps = run?.steps ?? [];
    this._symbolSources = new Map((run?.symbols ?? []).map(sym => [sym.name, sym]));
    this._truncated = !!run?.truncated;
    this._text = text;
    this._nav = [];
    this._steps.forEach((step, index) => {
      if (!step.blank)
        this._nav.push(index);
    });

    this._navPos = 0;
    if (offset !== null) {
      const found = this._nav.findIndex(index => this._steps[index].start >= offset);
      this._navPos = found >= 0 ? found : Math.max(0, this._nav.length - 1);
    }
    this._update();
  }

  /** Back to the first step (a new run of the debug mode). */
  reset() {
    this._steps = [];
    this._nav = [];
    this._navPos = 0;
    this._lastStackKey = '';
  }

  /** @param {string|null} ruleId - the rule of the matches on the timeline and of "run to" */
  setMarkRule(ruleId) {
    const lang = this._getLang();
    this._markRuleId = ruleId && findRuleOwnerState(lang, ruleId) ? ruleId : null;
    this._renderMark();
    this._renderTicks();
    this._renderButtons();
  }

  /** @returns {Object|null} DebugStep */
  currentStep() {
    return this._steps[this._nav[this._navPos]] ?? null;
  }

  /** @returns {number} index of the current step in all steps (-1 without one) */
  currentIndex() {
    return this._nav.length ? this._nav[this._navPos] : -1;
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  step(delta) {
    this._goTo(this._navPos + delta);
  }

  first() {
    this._goTo(0);
  }

  last() {
    this._goTo(this._nav.length - 1);
  }

  /** To the next match of the marked rule (begin counts, the end of a begin/end rule doesn't). */
  runToRule() {
    const next = this._nextMarkPos();
    if (next >= 0)
      this._goTo(next);
  }

  /** A click on a token: its step (a blank one goes to the next step). */
  goToStepIndex(stepIndex) {
    const pos = this._nav.findIndex(index => index >= stepIndex);
    if (pos >= 0)
      this._goTo(pos);
  }

  _goTo(pos) {
    const clamped = clamp(pos, 0, this._nav.length - 1);
    if (clamped === this._navPos || !this._nav.length)
      return;
    this._navPos = clamped;
    this._update();
  }

  _isMarkHit(step) {
    return !!this._markRuleId && step.ruleId === this._markRuleId && step.kind !== 'end';
  }

  _nextMarkPos() {
    if (!this._markRuleId)
      return -1;
    for (let pos = this._navPos + 1; pos < this._nav.length; pos++) {
      if (this._isMarkHit(this._steps[this._nav[pos]]))
        return pos;
    }
    return -1;
  }

  _update() {
    this._renderButtons();
    this._renderCount();
    this._renderSlider();
    this._renderTicks();
    this._renderDetails();
    this._onChange();
  }

  // ─── Code ─────────────────────────────────────────────────────────────────

  /**
   * The code as HTML per line: the steps before the current one colored, the current one marked
   * (with a label of its token types and rule), the rest not processed yet.
   * @returns {{ lines: string[], activeLine: number }}
   */
  buildLines() {
    const text = this._text;
    const current = this.currentIndex();
    const parts = [];
    let pos = 0;

    this._steps.forEach((step, index) => {
      if (step.start < pos)
        return;
      if (step.start > pos)
        parts.push(escapeHTML(text.slice(pos, step.start)));

      if (index > current) {
        parts.push(`<span class="lang-debug__todo" data-step="${index}">${escapeHTML(text.slice(step.start, step.end))}</span>`);
      } else if (index === current) {
        const firstLine = step.line === 0 ? ' is-first-line' : '';
        const label = escapeHTML(this._stepLabel(step));
        parts.push(step.start === step.end
          ? `<span class="lang-debug__current lang-debug__current--empty${firstLine}" data-step="${index}" data-label="${label}"></span>`
          : `<span class="lang-debug__current${firstLine}" data-step="${index}" data-label="${label}">${this._tokensHTML(step)}</span>`);
      } else {
        parts.push(`<span data-step="${index}">${this._tokensHTML(step)}</span>`);
      }
      pos = step.end;
    });

    if (pos < text.length)
      parts.push(escapeHTML(text.slice(pos)));

    // steps never span lines, so a split at the line breaks keeps the spans whole
    return {
      lines: parts.join('').split('\n'),
      activeLine: this.currentStep()?.line ?? 0,
    };
  }

  /** The tokens of a step colored, text without a token (e.g. a rule without action) plain. */
  _tokensHTML(step) {
    const text = this._text;
    let pos = step.start;
    let html = '';
    for (const token of step.tokens) {
      if (token.start > pos)
        html += escapeHTML(text.slice(pos, token.start));
      html += `<span class="${escapeHTML(token.className)}" data-r="${escapeHTML(token.ruleId ?? '')}">${escapeHTML(token.text)}</span>`;
      pos = Math.max(pos, token.start + token.text.length);
    }
    if (pos < step.end)
      html += escapeHTML(text.slice(pos, step.end));
    return html;
  }

  _stepLabel(step) {
    const types = [...new Set(step.tokens.map(token => token.type))].join(' + ');
    const name = step.kind === 'content' ? t('languageEditor.debug.content') : this._ruleName(step.ruleId);
    const phase = step.kind === 'begin' ? ` (${t('languageEditor.debug.phaseBegin')})`
      : step.kind === 'end' ? ` (${t('languageEditor.debug.phaseEnd')})` : '';
    return types ? `${types} · ${name}${phase}` : `${name}${phase}`;
  }

  _ruleName(ruleId) {
    const lang = this._getLang();
    const owner = findRuleOwnerState(lang, ruleId);
    return owner?.rules.find(rule => rule.id === ruleId)?.name ?? '—';
  }

  _stateName(stateId) {
    return getStateName(this._getLang(), stateId);
  }

  // ─── Bar ──────────────────────────────────────────────────────────────────

  _buildBar() {
    const button = (action, icon, title, shortcut) => `
      <button type="button" class="icon-button lang-debug__step-button${action === 'next' ? ' is-go' : ''}" data-debug="${action}"
        ${shortcut ? `data-shortcut-label="${shortcut}" data-shortcut-context="languageEditor" data-shortcut-target="title" data-shortcut-title="${title}"` : ''}
        title="${title}" aria-label="${title}">${icon}</button>`;

    this._bar.innerHTML = `
      <div class="lang-debug__steps" role="group">
        ${button('first', getSkipBackIcon(), tx('restart'), 'LanguageEditor:debugRestart')}
        ${button('back', getChevronLeftIcon(), tx('back'), 'LanguageEditor:debugBack')}
        ${button('next', getChevronRightIcon(), tx('step'), 'LanguageEditor:debugStep')}
        ${button('run', getTrackNextIcon(), tx('runToRule'), 'LanguageEditor:debugRunToRule')}
        ${button('last', getSkipForwardIcon(), tx('toEnd'), null)}
      </div>
      <div class="lang-debug__count" data-debug-count></div>
      <div class="lang-debug__scrub">
        <input type="range" class="range-input lang-debug__slider" data-debug-slider min="0" max="0" value="0" aria-label="${tx('stepSlider')}">
        <div class="lang-debug__ticks" data-debug-ticks aria-hidden="true"></div>
      </div>
      <div class="lang-debug__mark" data-debug-mark title="${tx('markTitle')}"></div>
      ${button('stop', getStopIcon(), tx('stop'), null)}`;

    this._bar.addEventListener('click', event => {
      const action = event.target.closest('[data-debug]')?.dataset.debug;
      switch (action) {
        case 'first': this.first(); break;
        case 'back':  this.step(-1); break;
        case 'next':  this.step(1); break;
        case 'run':   this.runToRule(); break;
        case 'last':  this.last(); break;
        case 'stop':  this._onStop(); break;
      }
    });
    this._bar.querySelector('[data-debug-slider]').addEventListener('input', event => this._goTo(Number(event.target.value)));
  }

  _renderButtons() {
    const atStart = this._navPos <= 0;
    const atEnd = this._navPos >= this._nav.length - 1;
    const set = (action, disabled) => {
      const element = this._bar.querySelector(`[data-debug="${action}"]`);
      if (element)
        element.disabled = disabled;
    };
    set('first', atStart);
    set('back', atStart);
    set('next', atEnd);
    set('last', atEnd);
    set('run', this._nextMarkPos() < 0);
  }

  _renderCount() {
    const count = this._bar.querySelector('[data-debug-count]');
    count.innerHTML = this._nav.length
      ? tx('stepCount', { current: '\u0000', total: this._nav.length }).replace('\u0000', `<b>${this._navPos + 1}</b>`)
      : tx('stepCount', { current: 0, total: 0 });
  }

  _renderSlider() {
    const slider = this._bar.querySelector('[data-debug-slider]');
    slider.max = String(Math.max(0, this._nav.length - 1));
    slider.value = String(this._navPos);
    slider.disabled = this._nav.length < 2;
    // fill of the shared slider style (.range-input) up to the value
    const last = this._nav.length - 1;
    slider.style.setProperty('--range-fill', `${last > 0 ? (this._navPos / last) * 100 : 0}%`);
  }

  /** The matches of the marked rule on the timeline. */
  _renderTicks() {
    const ticks = this._bar.querySelector('[data-debug-ticks]');
    const last = this._nav.length - 1;
    if (!this._markRuleId || last < 1) {
      ticks.innerHTML = '';
      return;
    }
    const parts = [];
    this._nav.forEach((index, pos) => {
      // the ticks lie over the track: the one under the handle is hidden
      if (this._isMarkHit(this._steps[index]))
        parts.push(`<span class="lang-debug__tick${pos === this._navPos ? ' is-current' : ''}" data-tick="${(pos / last).toFixed(4)}"></span>`);
    });
    ticks.innerHTML = parts.join('');
    // no inline styles in HTML (CSP), the position is set from JS
    ticks.querySelectorAll('[data-tick]').forEach(tick => {
      tick.style.left = `${Number(tick.dataset.tick) * 100}%`;
    });
  }

  _renderMark() {
    const mark = this._bar.querySelector('[data-debug-mark]');
    const name = this._markRuleId ? this._ruleName(this._markRuleId) : null;
    mark.innerHTML = `<span class="lang-debug__muted">${tx('mark')}</span>`
      + (name
        ? `<span class="lang-debug__mono">${escapeHTML(name)}</span>`
        : `<span class="lang-debug__muted">${tx('markNone')}</span>`);
  }

  // ─── Details ──────────────────────────────────────────────────────────────

  _buildDetails() {
    this._details.innerHTML = `
      <div class="lang-debug__column lang-debug__column--attempts">
        <div class="section-label lang-debug__column-header"><span>${tx('triedIn')}</span><span class="lang-debug__mono" data-debug-state></span></div>
        <div class="lang-debug__column-body" data-debug-attempts></div>
      </div>
      <div class="lang-debug__column">
        <div class="section-label lang-debug__column-header"><span>${tx('result')}</span></div>
        <div class="lang-debug__column-body" data-debug-result></div>
      </div>
      <div class="lang-debug__column lang-debug__column--stack">
        <div class="section-label lang-debug__column-header" title="${tx('stackTitle')}"><span>${tx('stack')}</span></div>
        ${buildSearchFieldHTML({ placeholder: t('languageEditor.debug.stackSearch'), className: 'lang-debug__stack-search', attributes: 'data-debug-stack-search' })}
        <div class="lang-debug__column-body" data-debug-stack></div>
      </div>`;

    this._details.querySelector('[data-debug-attempts]').addEventListener('click', event => {
      const row = event.target.closest('[data-rule-id]');
      if (row)
        this._onSelectRule(row.dataset.stateId, row.dataset.ruleId);
    });

    this._details.querySelector('[data-debug-stack-search]').addEventListener('input', event => {
      this._stackQuery = event.target.value.trim().toLowerCase();
      this._renderStack();
    });

    this._details.querySelector('[data-debug-stack]').addEventListener('click', event => {
      const toggle = event.target.closest('[data-section]');
      if (!toggle)
        return;
      const key = toggle.dataset.section;
      if (this._collapsed.has(key))
        this._collapsed.delete(key);
      else
        this._collapsed.add(key);
      this._renderStack();
    });
  }

  _renderDetails() {
    const step = this.currentStep();
    const stateEl = this._details.querySelector('[data-debug-state]');
    const attemptsEl = this._details.querySelector('[data-debug-attempts]');
    const resultEl = this._details.querySelector('[data-debug-result]');

    if (!step) {
      stateEl.textContent = '';
      const notice = this._steps.length ? '' : `<div class="list-message">${tx('empty')}</div>`;
      attemptsEl.innerHTML = notice;
      resultEl.innerHTML = '';
      this._renderStack();
      return;
    }

    stateEl.textContent = this._stateName(step.stateId);
    attemptsEl.innerHTML = this._attemptsHTML(step)
      + (this._truncated ? `<div class="list-message">${tx('truncated', { max: MAX_STEPS })}</div>` : '');
    resultEl.innerHTML = this._resultHTML(step);
    this._renderStack();
  }

  _renderStack() {
    const step = this.currentStep();
    this._details.querySelector('[data-debug-stack]').innerHTML = step ? this._stackHTML(step) : '';
  }

  _attemptsHTML(step) {
    const rows = step.attempts.map(attempt => {
      const isEnd = attempt.phase === 'end';
      const via = attempt.via.map(id => this._ruleName(id)).join(' › ');
      const name = this._ruleName(attempt.ruleId) + (isEnd ? ` · ${t('languageEditor.debug.endPattern')}` : '');
      const [modifier, icon, why] = this._attemptResult(attempt, step);
      return `
        <div class="lang-debug__attempt lang-debug__attempt--${modifier}" data-rule-id="${escapeHTML(attempt.ruleId)}" data-state-id="${escapeHTML(attempt.stateId ?? '')}">
          <span class="lang-debug__attempt-icon" aria-hidden="true">${icon}</span>
          ${via ? `<span class="lang-debug__attempt-via">${escapeHTML(via)} ›</span>` : ''}
          <span class="lang-debug__attempt-name">${escapeHTML(name)}</span>
          <span class="lang-debug__attempt-why">${why}</span>
        </div>`;
    });

    if (step.kind === 'content') {
      const type = step.tokens[0]?.type ?? '';
      rows.push(`
        <div class="lang-debug__attempt lang-debug__attempt--fallback">
          <span class="lang-debug__attempt-icon" aria-hidden="true">${getChevronRightIcon()}</span>
          <span class="lang-debug__attempt-name">${tx('noRule')}</span>
          <span class="lang-debug__attempt-why">${tx('contentToken', { type })}</span>
        </div>`);
    }
    return rows.join('');
  }

  /** @returns {[string, string, string]} modifier, icon, text */
  _attemptResult(attempt, step) {
    switch (attempt.result) {
      case 'match': {
        const text = this._text.slice(step.start, step.end);
        const why = text ? tx('resultMatch', { text: shorten(text, MATCH_PREVIEW_LENGTH) }) : tx('resultEmptyMatch');
        return ['match', getCheckMarkIcon(), why];
      }
      case 'guard':
        return ['guard', getXIcon(), tx('resultGuard', { type: step.lastTokenType ?? '—' })];
      case 'lookahead':
        return ['guard', getXIcon(), tx('resultLookahead')];
      case 'include': {
        const owner = findRuleOwnerState(this._getLang(), attempt.ruleId);
        const rule = owner?.rules.find(r => r.id === attempt.ruleId);
        return ['include', getStackIcon(), tx('resultInclude', { state: this._stateName(rule?.includeStateId) })];
      }
      case 'missing':
        return ['no', getXIcon(), tx('resultMissing')];
      case 'notTried':
        return ['skip', '–', tx('resultNotTried')];
      default:
        return ['no', getXIcon(), tx('resultNoMatch')];
    }
  }

  _resultHTML(step) {
    const tokens = step.tokens.length
      ? step.tokens.map(token => `
          <div class="lang-debug__token">
            <span class="lang-debug__token-text ${escapeHTML(token.className)}">${escapeHTML(shorten(token.text, TOKEN_PREVIEW_LENGTH))}</span>
            <span class="lang-debug__token-type">${escapeHTML(token.type)}</span>
          </div>`).join('')
      : `<span class="lang-debug__muted">${tx('noTokens')}</span>`;

    const rows = [];
    const row = (key, value, modifier = '') => rows.push(
      `<span class="lang-debug__key">${tx(key)}</span><span class="lang-debug__value${modifier ? ` lang-debug__value--${modifier}` : ''}">${value}</span>`);

    const { line, col: from } = this._lineCol(step.start);
    const to = from + (step.end - step.start);
    row('keyRange', tx('rangeValue', { line: line + 1, from: from + 1, to }) + (step.atLineEnd ? ` · ${tx('atLineEnd')}` : ''));

    if (step.kind !== 'content') {
      const phase = step.kind === 'begin' ? ` (${tx('phaseBegin')})` : step.kind === 'end' ? ` (${tx('phaseEnd')})` : '';
      row('keyRule', `${escapeHTML(this._ruleName(step.ruleId))}${phase}`);
      const via = step.attempts.find(attempt => attempt.ruleId === step.ruleId && attempt.result === 'match')?.via ?? [];
      if (via.length)
        row('keyVia', escapeHTML(via.map(id => this._ruleName(id)).join(' › ')));
    } else if (step.regionRuleId) {
      row('keyRegion', escapeHTML(this._ruleName(step.regionRuleId)));
    }

    if (step.captures.length)
      row('keyCaptures', step.captures.map(cap => `#${cap.group} ${escapeHTML(shorten(cap.text, TOKEN_PREVIEW_LENGTH))} → ${escapeHTML(cap.type)}`).join('<br>'));
    if (step.registered.length)
      row('keyRegister', step.registered.map(sym => tx('registerValue', { name: sym.name, type: sym.type, scope: sym.scope })).join('<br>'), 'symbol');
    if (step.lookups.length)
      row('keyLookup', step.lookups.map(sym => tx('lookupValue', { name: sym.name, type: sym.type })).join('<br>'), 'symbol');

    const transition = step.transition;
    if (transition?.type === 'push')
      row('keyTransition', tx('transitionPush', { states: transition.states.map(id => this._stateName(id)).join(', ') }), 'transition');
    else if (transition?.type === 'pop')
      row('keyTransition', tx('transitionPop', { count: transition.count, state: this._stateName(step.stackAfter.at(-1)) }), 'transition');
    else if (transition?.type === 'set')
      row('keyTransition', tx('transitionSet', { state: this._stateName(transition.target) }), 'transition');

    return `<div class="lang-debug__tokens">${tokens}</div><div class="lang-debug__kv">${rows.join('')}</div>`;
  }

  _stackHTML(step) {
    const stack = step.stackAfter;
    const pushed = step.transition?.type === 'push' ? step.transition.states.length : 0;
    // a new frame only animates once, not on every redraw of the same step
    const key = `${this.currentIndex()}:${stack.join('>')}`;
    const animate = key !== this._lastStackKey;
    this._lastStackKey = key;

    // symbol tables after the step: level 0 is the global one (also the scope of the root state),
    // every pushed state has its own
    const scopes = step.scopes ?? [];
    const frames = stack.map((stateId, level) => {
      const classes = `lang-debug__frame${level === stack.length - 1 ? ' is-top' : ''}${animate && level >= stack.length - pushed ? ' is-new' : ''}`;
      const name = `<span class="lang-debug__mono lang-debug__frame-name">${escapeHTML(this._stateName(stateId))}</span>`;
      if (level === 0) {
        return `
          <div class="${classes}" title="${tx('rootScopeTitle')}">
            <span class="lang-debug__frame-chevron"></span>${name}
            <span class="lang-debug__frame-level">${level}</span>
          </div>`;
      }
      return this._sectionHTML(`${level}:${stateId}`, classes, name, level, scopes[level], step, false);
    }).reverse();

    const globalName = `<span class="lang-debug__frame-name">${tx('globalScope')}</span>`;
    frames.push(this._sectionHTML('global', 'lang-debug__frame lang-debug__frame--global', globalName, '', scopes[0], step, true));
    return frames.join('');
  }

  /**
   * A frame of the stack column that opens / closes, with the symbols of its table below.
   * While searching, only the matching symbols are shown (also of closed sections).
   */
  _sectionHTML(key, classes, nameHTML, level, table, step, isGlobal) {
    const entries = Object.entries(table ?? {});
    const query = this._stackQuery;
    const shown = query
      ? entries.filter(([name, type]) => name.toLowerCase().includes(query) || type.toLowerCase().includes(query))
      : entries;
    const open = query ? shown.length > 0 : !this._collapsed.has(key);
    const count = query ? `${shown.length}/${entries.length}` : String(entries.length);

    let body = '';
    if (open) {
      body = shown.length
        ? shown.map(([name, type]) => this._symbolHTML(name, type, step, isGlobal)).join('')
        : `<div class="lang-debug__symbol lang-debug__symbol--empty">${tx('noScopeSymbols')}</div>`;
      body = `<div class="lang-debug__symbols">${body}</div>`;
    }

    return `
      <div class="lang-debug__section">
        <button type="button" class="${classes}${open ? ' is-open' : ''}" data-section="${escapeHTML(key)}" aria-expanded="${open}">
          <span class="lang-debug__frame-chevron" aria-hidden="true">${getChevronRightIcon()}</span>${nameHTML}
          <span class="lang-debug__frame-count">${count}</span>
          <span class="lang-debug__frame-level">${level}</span>
        </button>
        ${body}
      </div>`;
  }

  _symbolHTML(name, type, step, isGlobal) {
    const isNew = step.registered.some(sym => sym.name === name && sym.type === type);
    const known = isGlobal ? this._symbolSources.get(name) : null;
    const tag = known && known.type === type
      ? `<span class="lang-debug__symbol-tag">${tx(known.source === 'predefined' ? 'sourcePredefined' : 'sourceHoisted')}</span>`
      : '';
    return `
      <div class="lang-debug__symbol${isNew ? ' is-new' : ''}">
        <span class="lang-debug__symbol-name">${escapeHTML(name)}</span>
        <span class="lang-debug__symbol-type">${escapeHTML(type)}</span>${tag}
      </div>`;
  }

  /** 0-based line and column of an offset in the text. */
  _lineCol(offset) {
    const before = this._text.slice(0, offset);
    const line = before.split('\n').length - 1;
    return { line, col: offset - (before.lastIndexOf('\n') + 1) };
  }
}
