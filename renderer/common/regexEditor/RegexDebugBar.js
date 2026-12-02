import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { getSkipBackIcon, getChevronLeftIcon, getChevronRightIcon, getSkipForwardIcon, getStopIcon } from '@ui/Icon.js';
import { MAX_STEPS } from './RegexEngine.js';

const tr = (key, vars) => t(`languageEditor.regexEditor.debug.${key}`, vars);
const tx = (key, vars) => escapeHTML(tr(key, vars));

const SNIPPET_LENGTH = 32;
/** up to this many steps the slider shows a tick per step */
const MAX_TICKS = 75;

/**
 * RegexDebugBar - step bar of the regex editor (works like the one of the language debugger,
 * LangDebugger.js): restart / back / step / to the end, counter, slider, the start
 * position, a stop button and one line with the current step (or the summary at the end).
 *
 * The run comes from RegexEngine.runRegex(). The editor shows the bar with its bug button (it
 * goes to the first step) and hides it with the stop button; only while a step is active the
 * editor shows it in the example and the diagram.
 */
export class RegexDebugBar {
  /**
   * @param {HTMLElement} element
   * @param {Object} options
   * @param {() => void} options.onChange - the shown step changed (or the bar became inactive)
   * @param {() => void} options.onStop - the stop button: the editor hides the bar (and calls stop())
   */
  constructor(element, { onChange, onStop }) {
    this._element = element;
    this._onChange = onChange;
    this._onStop = onStop;
    this._run = null;
    this._context = null;
    this._index = 0;
    this._active = false;

    const button = (action, icon, title, shortcut) => `
      <button type="button" class="icon-button regex-debug__step-button" data-debug="${action}"
        ${shortcut ? `data-shortcut-label="${shortcut}" data-shortcut-context="languageEditor" data-shortcut-target="title" data-shortcut-title="${title}"` : ''}
        title="${title}" aria-label="${title}">${icon}</button>`;

    element.innerHTML = `
      <div class="regex-debug__bar">
        ${button('first', getSkipBackIcon(), tx('restart'), 'LanguageEditor:debugRestart')}
        ${button('back', getChevronLeftIcon(), tx('back'), 'LanguageEditor:debugBack')}
        ${button('next', getChevronRightIcon(), tx('step'), 'LanguageEditor:debugStep')}
        ${button('last', getSkipForwardIcon(), tx('toEnd'), 'LanguageEditor:debugRunToRule')}
        <div class="regex-debug__count" data-debug-count></div>
        <div class="regex-debug__scrub">
          <input type="range" class="range-input regex-debug__slider" data-debug-slider min="0" max="0" value="0" aria-label="${tx('slider')}">
          <div class="regex-debug__ticks" data-debug-ticks aria-hidden="true"></div>
        </div>
        <span class="regex-debug__start" data-debug-start title="${tx('startTitle')}"></span>
        ${button('stop', getStopIcon(), tx('stop'), null)}
      </div>
      <div class="regex-debug__info" data-debug-info></div>`;

    element.addEventListener('click', event => {
      const action = event.target.closest('[data-debug]')?.dataset.debug;
      if (action)
        this.action(action);
    });
    element.querySelector('[data-debug-slider]').addEventListener('input', event => this._goTo(Number(event.target.value)));
    this._render();
  }

  /**
   * New run (pattern, text or start changed). An active bar stays active. Another start (line,
   * column or the text of the line) goes back to the first step, a changed pattern keeps the step
   * number as far as the new run has steps.
   * @param {import('./RegexEngine.js').RegexRun|null} run - null: no run possible (invalid pattern)
   * @param {{ source: string, line: string, lineIndex: number, col: number, startLabel: string }|null} context
   */
  setRun(run, context) {
    // another start (line, column or its text): from the first step again; a new pattern keeps the step number
    const startKey = context ? `${context.lineIndex}:${context.col}:${context.line}` : null;
    if (startKey !== this._startKey)
      this._index = 0;
    this._startKey = startKey;

    this._run = run;
    this._context = context;
    const count = this._steps().length;
    this._index = Math.min(this._index, Math.max(0, count - 1));
    if (!count)
      this._active = false;
    this._render();
    this._onChange();
  }

  /** @param {'first'|'back'|'next'|'last'|'stop'} action */
  action(action) {
    const last = this._steps().length - 1;
    if (action === 'stop') {
      this._onStop();
      return;
    }
    if (last < 0)
      return;
    if (action === 'first')
      this._goTo(0);
    else if (action === 'back')
      this._goTo(this._active ? this._index - 1 : 0);
    else if (action === 'next')
      this._goTo(this._active ? this._index + 1 : 0);
    else if (action === 'last')
      this._goTo(last);
  }

  /** inactive: the editor shows the matches again */
  stop() {
    if (!this._active)
      return;
    this._active = false;
    this._render();
    this._onChange();
  }

  /** @returns {import('./RegexEngine.js').RegexStep|null} the shown step, null while inactive */
  getStep() {
    return this._active ? this._steps()[this._index] ?? null : null;
  }

  /** @returns {{ lineIndex: number, start: number }|null} where the run starts */
  getStart() {
    return this._active && this._context ? { lineIndex: this._context.lineIndex, start: this._run.start } : null;
  }

  // ─── Internal ─────────────────────────────────────────────────────────────

  _steps() {
    return this._run?.ok ? this._run.steps : [];
  }

  _goTo(index) {
    const count = this._steps().length;
    if (!count)
      return;
    this._index = Math.max(0, Math.min(count - 1, index));
    this._active = true;
    this._render();
    this._onChange();
  }

  _render() {
    const el = selector => this._element.querySelector(selector);
    const steps = this._steps();
    const count = steps.length;
    const atStart = !this._active || this._index <= 0;
    const atEnd = this._active && this._index >= count - 1;

    const set = (action, disabled) => { el(`[data-debug="${action}"]`).disabled = disabled; };
    set('first', !count || atStart);
    set('back', !count || atStart);
    set('next', !count || atEnd);
    set('last', !count || atEnd);

    el('[data-debug-count]').innerHTML = this._active
      ? tx('stepCount', { current: '\u0000', total: count }).replace('\u0000', `<b>${this._index + 1}</b>`)
      : tx('stepCount', { current: '–', total: count });

    const slider = el('[data-debug-slider]');
    slider.max = String(Math.max(0, count - 1));
    slider.value = String(this._active ? this._index : 0);
    slider.disabled = count < 2;
    // fill of the shared slider style (.range-input) up to the value
    const percent = count > 1 && this._active ? (this._index / (count - 1)) * 100 : 0;
    slider.style.setProperty('--range-fill', `${percent}%`);
    this._renderTicks(count);

    el('[data-debug-start]').textContent = this._context ? this._context.startLabel : '';
    this._element.classList.toggle('is-active', this._active);

    const info = el('[data-debug-info]');
    const text = this._infoText();
    info.textContent = text.text;
    info.title = text.text;
    info.className = `regex-debug__info ${text.tone ? `is-${text.tone}` : ''}`;
  }

  /** a tick per step under the slider, only with few steps (else they would be a solid bar) */
  _renderTicks(count) {
    const ticks = this._element.querySelector('[data-debug-ticks]');
    if (count !== this._tickCount) {
      this._tickCount = count;
      ticks.innerHTML = '';
      if (count >= 2 && count <= MAX_TICKS) {
        for (let i = 0; i < count; i++) {
          const tick = document.createElement('span');
          tick.className = 'regex-debug__tick';
          tick.style.left = `${(i / (count - 1)) * 100}%`;
          ticks.append(tick);
        }
      }
    }
    // the ticks lie over the track: the one under the handle is hidden
    const current = this._active ? this._index : 0;
    [...ticks.children].forEach((tick, i) => tick.classList.toggle('is-current', i === current));
  }

  /** the line below the buttons: why there is no run, the current step or the summary */
  _infoText() {
    const run = this._run;
    if (!run)
      return { text: tr('noRun'), tone: 'muted' };
    if (!run.ok)
      return { text: tr('unavailable'), tone: 'muted' };

    const notes = [];
    if (run.limitHit)
      notes.push(tr('limit', { count: MAX_STEPS }));
    if (run.hasLookbehind)
      notes.push(tr('lookbehindNote'));
    const suffix = notes.length ? ` · ${notes.join(' · ')}` : '';

    if (!this._active)
      return { text: `${this._summary()}${suffix}`, tone: run.limitHit ? 'error' : 'muted' };

    const step = this._steps()[this._index];
    const tone = { fail: 'error', failure: 'error', success: 'success' }[step.kind] ?? '';
    return { text: `${this._describe(step)}${suffix}`, tone };
  }

  _summary() {
    const run = this._run;
    const line = this._context.line;
    if (run.matched)
      return tr('summaryMatch', { text: _quote(line.slice(run.start, run.end)), from: run.start + 1, to: run.end + 1 });
    if (run.furthest)
      return tr('summaryNoMatch', { col: run.furthest.pos + 1, node: this._snippet(run.furthest) });
    return tr('summaryNoMatchStart');
  }

  _describe(step) {
    const node = this._snippet(step);
    const line = this._context.line;
    const col = step.pos + 1;
    switch (step.kind) {
      case 'match':
        return step.pos > step.from
          ? tr('stepMatch', { node, text: _quote(line.slice(step.from, step.pos)), col: step.from + 1 })
          : tr('stepMatchEmpty', { node, col });
      case 'fail':
        return tr('stepFail', { node, col, char: step.from < line.length ? _quote(line[step.from]) : tr('lineEnd') });
      case 'backtrack':
        return tr('stepBacktrack', { node, col });
      case 'enter-group':
        return tr('stepEnter', { node, col });
      case 'exit-group':
        return tr('stepExit', { node, text: _quote(line.slice(step.from, step.pos)) });
      case 'success':
        return this._summary();
      case 'failure':
        return this._summary();
      default:
        return '';
    }
  }

  _snippet(range) {
    const text = this._context.source.slice(range.start, range.end);
    return text.length > SNIPPET_LENGTH ? `${text.slice(0, SNIPPET_LENGTH - 1)}…` : text;
  }
}

function _quote(text) {
  return `"${text.replace(/\t/g, '→')}"`;
}
