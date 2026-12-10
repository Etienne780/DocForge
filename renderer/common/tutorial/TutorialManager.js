import { state } from '@core/State.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { viewManager } from '@core/ViewManager.js';
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { getXIcon, getCheckMarkIcon } from '@ui/Icon.js';

/**
 * Tutorials: step-by-step guides per section of the app (styles: styles/Tutorial.global.css).
 *
 * Tutorial: {
 *   id, viewId,                     // the view it belongs to (auto start, help menu, stops when the view is left)
 *   title: () => string,
 *   createContext?: () => Object,   // data of one run, passed to every step function
 *   guard?: ctx => { text, actionLabel, action } | null   // pauses the steps (e.g. wrong item open)
 *   steps: Step[],
 * }
 * Step: {
 *   title: ctx => string, text: ctx => string,            // text markup: `code`, **bold**, blank line = paragraph
 *   target?: ctx => Element|string|null,                  // highlighted element, null = bubble in the middle
 *                                                         // (the rest of the app is dimmed shortly when it is found)
 *   backdrop?: boolean,                                   // dims the app and blocks it, like a modal (e.g. the intro)
 *   checks?: ctx => [{ label, done }],                   // interactive: done when every check is done
 *   apply?: ctx => void,                                  // "Do it for me" while the checks are not done
 *   nextLabel?: ctx => string, onNext?: ctx => Promise<boolean|void>,  // false = stay
 *   secondary?: { label: () => string, action: ctx => Promise<void>|void, visible?: ctx => boolean },  // extra button, then goes on like next
 * }
 */
const TUTORIALS = {
  projectHub: () => import('./tutorials/ProjectHubTutorial.js').then(m => m.projectHubTutorial),
  appearanceManager: () => import('./tutorials/AppearanceManagerTutorial.js').then(m => m.appearanceManagerTutorial),
  themeEditor: () => import('./tutorials/ThemeEditorTutorial.js').then(m => m.themeEditorTutorial),
  languageStyleEditor: () => import('./tutorials/LanguageStyleEditorTutorial.js').then(m => m.languageStyleEditorTutorial),
  languageEditor: () => import('./tutorials/LanguageEditorTutorial.js').then(m => m.languageEditorTutorial),
  docEditor: () => import('./tutorials/DocEditorTutorial.js').then(m => m.docEditorTutorial),
};

const TICK_MS = 200;
const AUTO_NEXT_DELAY_MS = 700;
const VIEWPORT_MARGIN = 12;
const TARGET_GAP = 12;
const RING_PADDING = 4;
const BUBBLE_WIDTH = 360;      // as in Tutorial.global.css
const MIN_BUBBLE_WIDTH = 260;  // narrowest bubble beside a modal

let _run = null;   // { tutorial, ctx, index, wasDone, autoNextTimer, busy }
let _host = null;
let _frame = 0;
let _timer = 0;
let _target = null;      // element the current step points at (looked up by the tick)
let _lastTarget = null;  // element of the last frame (scrolled into view when it changes)
let _flashedIndex = -1;  // step whose target was dimmed around already
let _bubblePlaced = false; // the bubble has a position (it stays there while a target is missing for a moment)
let _dragPos = null;     // { x, y } the user dragged the bubble to
let _dragFor = null;     // { index, modal } the dragged position belongs to, a new step or modal drops it
let _textShown = false;  // compact bubble: text opened
const _shownHTML = new WeakMap(); // element -> HTML it shows (the tick renders often)

/** Called once at startup (Bootstrap). */
export function initTutorials() {
  eventBus.on('session:change:activeView', ({ value }) => _onViewChange(value));
  eventBus.on('i18n:change', () => _render());
}

/** @param {string|null} viewId @returns {boolean} the view has a tutorial */
export function hasTutorial(viewId) {
  return !!TUTORIALS[viewId];
}

/** @returns {boolean} a tutorial is running */
export function isTutorialRunning() {
  return !!_run;
}

/**
 * Starts the tutorial of a view (help menu, first visit).
 * @param {string} viewId
 */
export async function startTutorial(viewId) {
  const load = TUTORIALS[viewId];
  if (!load)
    return;
  stopTutorial({ silent: true });

  const tutorial = await load();
  _markSeen(viewId);
  _run = {
    tutorial,
    ctx: tutorial.createContext?.() ?? {},
    index: 0,
    wasDone: false,
    autoNextTimer: 0,
    busy: false,   // onNext of the step is running
  };
  _ensureHost();
  _host.showPopover();
  _enterStep(0);
  _timer = setInterval(_tick, TICK_MS);
  _frame = requestAnimationFrame(_position);
}

/**
 * @param {{ silent?: boolean }} [options] - silent: no tip where to start it again
 */
export function stopTutorial({ silent = false } = {}) {
  if (!_run)
    return;
  clearTimeout(_run.autoNextTimer);
  clearInterval(_timer);
  cancelAnimationFrame(_frame);
  _run = null;
  _target = null;
  _lastTarget = null;
  _flashedIndex = -1;
  _bubblePlaced = false;
  _dragPos = null;
  _dragFor = null;
  _host?.querySelector('.tutorial__spot')?.classList.add('hidden');
  _host?.hidePopover();
  if (!silent)
    eventBus.emit('toast:show', { message: t('tutorial.restartTip'), type: 'info' });
}

/** Forgets which tutorials were seen (dev menu). */
export function resetTutorialsSeen() {
  state.set('tutorialsSeen', {});
}

// ─── Run ──────────────────────────────────────────────────────────────────────

function _markSeen(viewId) {
  state.set('tutorialsSeen', { ...(state.get('tutorialsSeen') ?? {}), [viewId]: true });
}

function _onViewChange(viewId) {
  if (_run) {
    if (viewId === _run.tutorial.viewId)
      return;
    stopTutorial(); // the tutorial of the new view may start right away (e.g. project created during the hub tutorial)
  }
  if (hasTutorial(viewId) && !(state.get('tutorialsSeen') ?? {})[viewId])
    startTutorial(viewId);
}

function _step() {
  return _run?.tutorial.steps[_run.index] ?? null;
}

function _enterStep(index) {
  clearTimeout(_run.autoNextTimer);
  _run.index = index;
  _run.wasDone = _isStepDone();
  _target = _resolveTarget();
  _lastTarget = null;
  _host?.querySelector('.tutorial__spot')?.classList.add('hidden');
  _render();
}

function _checks() {
  const step = _step();
  try {
    return step?.checks?.(_run.ctx) ?? [];
  } catch (error) {
    console.error('[Tutorial] check failed:', error);
    return [];
  }
}

function _isStepDone(checks = _checks()) {
  return checks.length > 0 && checks.every(check => check.done);
}

function _guard() {
  try {
    return _run.tutorial.guard?.(_run.ctx) ?? null;
  } catch (error) {
    console.error('[Tutorial] guard failed:', error);
    return null;
  }
}

async function _next() {
  const run = _run;
  const step = _step();
  if (!step || run.busy)
    return;

  const checks = _checks();
  if (step.apply && checks.length && !_isStepDone(checks)) {
    step.apply(run.ctx); // the tick goes on once the checks are done
    return;
  }
  if (step.onNext) {
    run.busy = true;
    let result;
    try {
      result = await step.onNext(run.ctx);
    } finally {
      run.busy = false;
    }
    if (result === false || _run !== run)
      return;
  }

  if (_run.index >= _run.tutorial.steps.length - 1) {
    stopTutorial({ silent: true });
    return;
  }
  _enterStep(_run.index + 1);
}

async function _secondary() {
  const run = _run;
  const step = _step();
  if (!step?.secondary || step.secondary.visible?.(run.ctx) === false || run.busy)
    return;
  run.busy = true;
  try {
    await step.secondary.action(run.ctx);
  } finally {
    run.busy = false;
  }
  if (_run === run && _step() === step)
    _next();
}

function _back() {
  if (_run && _run.index > 0)
    _enterStep(_run.index - 1);
}

/** Checks the step (auto next when it gets done) and updates the bubble. */
function _tick() {
  if (!_run)
    return;
  const checks = _checks();
  const done = _isStepDone(checks);
  if (done && !_run.wasDone) {
    clearTimeout(_run.autoNextTimer);
    const index = _run.index;
    _run.autoNextTimer = setTimeout(() => {
      if (_run?.index === index && _isStepDone())
        _next();
    }, AUTO_NEXT_DELAY_MS);
  }
  _run.wasDone = done;
  _target = _resolveTarget();
  _render(checks);
}

// ─── DOM ──────────────────────────────────────────────────────────────────────

function _ensureHost() {
  if (_host?.isConnected)
    return;

  _host = document.createElement('div');
  _host.className = 'tutorial';
  _host.setAttribute('popover', 'manual');
  _host.innerHTML = `
    <div class="tutorial__backdrop"></div>
    <div class="tutorial__spot hidden"></div>
    <div class="tutorial__ring hidden"></div>
    <div class="tutorial__bubble" role="dialog" aria-live="polite">
      <div class="tutorial__head">
        <span class="tutorial__kicker" data-role="kicker"></span>
        <button type="button" class="icon-button icon-button--small tutorial__close" data-role="close">${getXIcon()}</button>
      </div>
      <div class="tutorial__title" data-role="title"></div>
      <button type="button" class="tutorial__text-toggle" data-role="text-toggle"></button>
      <div class="tutorial__text" data-role="text"></div>
      <ul class="tutorial__checks" data-role="checks"></ul>
      <div class="tutorial__guard hidden" data-role="guard">
        <div class="tutorial__text" data-role="guard-text"></div>
        <button type="button" class="button button--secondary" data-role="guard-action"></button>
      </div>
      <div class="tutorial__footer">
        <span class="tutorial__count" data-role="count"></span>
        <span class="tutorial__grow"></span>
        <button type="button" class="button button--secondary" data-role="back"></button>
        <button type="button" class="button button--secondary hidden" data-role="secondary"></button>
        <button type="button" class="button button--primary" data-role="next"></button>
      </div>
    </div>`;
  document.body.append(_host);

  _part('close').addEventListener('click', () => stopTutorial());
  _part('back').addEventListener('click', () => _run?.index === 0 ? stopTutorial() : _back());
  // the dimming around a new target is shown once, then removed
  const spot = _host.querySelector('.tutorial__spot');
  spot.addEventListener('animationend', () => spot.classList.add('hidden'));
  _part('next').addEventListener('click', () => _next());
  _part('secondary').addEventListener('click', () => _secondary());
  _part('guard-action').addEventListener('click', () => _guard()?.action?.());
  _part('text-toggle').addEventListener('click', () => {
    _textShown = !_textShown;
    _render();
  });
  _setupDrag(_host.querySelector('.tutorial__bubble'));
}

/** The bubble can be dragged anywhere except on its buttons and fields. */
function _setupDrag(bubble) {
  bubble.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button, a, input, select, textarea'))
      return;
    event.preventDefault();
    const rect = bubble.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    bubble.setPointerCapture(event.pointerId);
    bubble.classList.add('is-dragging');

    const move = e => { _dragPos = { x: e.clientX - offsetX, y: e.clientY - offsetY }; };
    const end = () => {
      bubble.classList.remove('is-dragging');
      bubble.removeEventListener('pointermove', move);
      bubble.removeEventListener('pointerup', end);
      bubble.removeEventListener('pointercancel', end);
    };
    bubble.addEventListener('pointermove', move);
    bubble.addEventListener('pointerup', end);
    bubble.addEventListener('pointercancel', end);
  });
}

function _part(role) {
  return _host.querySelector(`[data-role="${role}"]`);
}

/** Bubble contents (only written when they changed, the tick calls it often). */
function _render(checks = null) {
  if (!_run || !_host)
    return;
  const step = _step();
  const ctx = _run.ctx;
  checks ??= _checks();
  const done = _isStepDone(checks);
  const guard = _guard();
  const steps = _run.tutorial.steps;
  const isLast = _run.index === steps.length - 1;

  _setText(_part('kicker'), _run.tutorial.title());
  _setText(_part('close'), null, t('tutorial.close'));
  _setHTML(_part('title'), escapeHTML(step.title(ctx)));
  _setHTML(_part('text'), formatTutorialText(step.text(ctx)));
  _setText(_part('text-toggle'), t(_textShown ? 'tutorial.hideText' : 'tutorial.showText'));
  _setHTML(_part('checks'), checks.map(check => `
    <li class="tutorial__check ${check.done ? 'is-done' : ''}">
      <span class="tutorial__check-icon" aria-hidden="true">${check.done ? getCheckMarkIcon() : ''}</span>
      <span>${formatTutorialText(check.label)}</span>
    </li>`).join(''));
  _part('checks').classList.toggle('hidden', !checks.length);

  _part('guard').classList.toggle('hidden', !guard);
  if (guard) {
    _setHTML(_part('guard-text'), formatTutorialText(guard.text));
    _setText(_part('guard-action'), guard.actionLabel);
  }

  _setText(_part('count'), t('tutorial.count', { current: _run.index + 1, total: steps.length }));

  // the first step asks whether to do the tutorial: back skips it
  _setText(_part('back'), _run.index === 0 ? t('tutorial.skip') : t('tutorial.back'));

  const secondary = _part('secondary');
  const hasSecondary = !!step.secondary && step.secondary.visible?.(ctx) !== false;
  secondary.classList.toggle('hidden', !hasSecondary);
  if (hasSecondary) {
    _setText(secondary, step.secondary.label());
    secondary.disabled = !!guard;
  }

  const next = _part('next');
  const pendingApply = !!step.apply && checks.length > 0 && !done;
  const nextLabel = pendingApply ? t('tutorial.doItForMe')
    : step.nextLabel ? step.nextLabel(ctx)
    : isLast ? t('tutorial.finish') : t('tutorial.next');
  _setText(next, nextLabel);
  next.disabled = !!guard;
  next.classList.toggle('button--primary', !pendingApply);
  next.classList.toggle('button--secondary', pendingApply);
}

function _setText(element, text, title = undefined) {
  if (text !== null && element.textContent !== text)
    element.textContent = text;
  if (title !== undefined && element.title !== title) {
    element.title = title;
    element.setAttribute('aria-label', title);
  }
}

function _setHTML(element, html) {
  if (_shownHTML.get(element) !== html) {
    _shownHTML.set(element, html);
    element.innerHTML = html;
  }
}

// ─── Position ─────────────────────────────────────────────────────────────────

function _resolveTarget() {
  const step = _step();
  // during a view change the old view is still in the DOM: its elements are no targets
  if (!step?.target || _guard() || viewManager.isTransitioning())
    return null;
  let target = null;
  try {
    target = step.target(_run.ctx);
  } catch (error) {
    console.error('[Tutorial] target failed:', error);
  }
  if (typeof target === 'string')
    target = document.querySelector(target);
  if (!(target instanceof Element) || !target.isConnected)
    return null;
  const rect = target.getBoundingClientRect();
  return rect.width || rect.height ? target : null;
}

/** The box of the top open modal, null if none is open. */
function _openModalBox() {
  const overlay = [...document.querySelectorAll('.modal-overlay--open')].pop();
  return overlay?.querySelector('.modal') ?? null;
}

/** Every frame: ring around the target, bubble next to it (next to the modal while one is open, or where it was dragged to). */
function _position() {
  if (!_run)
    return;
  _frame = requestAnimationFrame(_position);

  const bubble = _host.querySelector('.tutorial__bubble');
  const modal = _openModalBox();
  _host.querySelector('.tutorial__backdrop').classList.toggle('is-visible', !modal && !!_step()?.backdrop);

  if (_dragFor?.index !== _run.index || _dragFor?.modal !== modal) {
    _dragFor = { index: _run.index, modal };
    _dragPos = null;
    _textShown = false;
  }

  _placeBubble(bubble, modal);
  bubble.classList.toggle('is-text-shown', _textShown);
  if (_dragPos) {
    const x = Math.min(Math.max(_dragPos.x, VIEWPORT_MARGIN), window.innerWidth - bubble.offsetWidth - VIEWPORT_MARGIN);
    const y = Math.min(Math.max(_dragPos.y, VIEWPORT_MARGIN), window.innerHeight - bubble.offsetHeight - VIEWPORT_MARGIN);
    _place(bubble, x, y);
  }
}

function _placeBubble(bubble, modal) {
  const ring = _host.querySelector('.tutorial__ring');
  const spot = _host.querySelector('.tutorial__spot');

  // a re-rendered target (e.g. the tree after opening a state) is looked up again right away
  if (_target && !_target.isConnected)
    _target = _resolveTarget();
  const target = !modal ? _target : null;
  if (target && target !== _lastTarget)
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  _lastTarget = target;

  if (target && _flashedIndex !== _run.index) {
    _flashedIndex = _run.index;
    spot.classList.add('hidden');
    void spot.offsetWidth; // restart the animation
    spot.classList.remove('hidden');
  }

  ring.classList.toggle('hidden', !target);
  if (modal) {
    _placeBesideModal(bubble, modal.getBoundingClientRect(), window.innerWidth, window.innerHeight);
    _bubblePlaced = false; // back at the target once the modal is closed
    return;
  }
  bubble.style.width = '';
  bubble.classList.remove('tutorial__bubble--compact');

  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (!target) {
    // a step without target sits in the middle; one whose target is missing for now stays where it is
    if (!_step()?.target || !_bubblePlaced) {
      _place(bubble, (vw - width) / 2, (vh - height) / 2);
      _bubblePlaced = true;
    }
    return;
  }

  const rect = target.getBoundingClientRect();
  for (const element of [ring, spot]) {
    _place(element, rect.left - RING_PADDING, rect.top - RING_PADDING);
    element.style.width = `${rect.width + RING_PADDING * 2}px`;
    element.style.height = `${rect.height + RING_PADDING * 2}px`;
  }

  const { x, y } = _bubblePosition(rect, width, height, vw, vh);
  _place(bubble, x, y);
  _bubblePlaced = true;
}

/**
 * Right of the modal (narrower if needed), so its buttons stay free. Without room it is compact
 * (text folded in) at the right edge of the window, vertically centered.
 */
function _placeBesideModal(bubble, rect, vw, vh) {
  const room = vw - rect.right - TARGET_GAP - VIEWPORT_MARGIN;
  const compact = room < MIN_BUBBLE_WIDTH;
  bubble.classList.toggle('tutorial__bubble--compact', compact);
  const width = compact ? BUBBLE_WIDTH : Math.min(BUBBLE_WIDTH, room);
  bubble.style.width = `${width}px`;
  const height = bubble.offsetHeight;
  const centerY = compact ? vh / 2 : rect.top + rect.height / 2;
  const y = Math.min(Math.max(centerY - height / 2, VIEWPORT_MARGIN), vh - height - VIEWPORT_MARGIN);
  _place(bubble, compact ? vw - width - VIEWPORT_MARGIN : rect.right + TARGET_GAP, y);
}

function _place(element, x, y) {
  element.style.left = `${Math.round(x)}px`;
  element.style.top = `${Math.round(y)}px`;
}

/** Right, left, below or above the target, the first side with room; else inside the target (or the window corner). */
function _bubblePosition(rect, width, height, vw, vh) {
  const clampX = x => Math.min(Math.max(x, VIEWPORT_MARGIN), vw - width - VIEWPORT_MARGIN);
  const clampY = y => Math.min(Math.max(y, VIEWPORT_MARGIN), vh - height - VIEWPORT_MARGIN);
  const centerY = clampY(rect.top + rect.height / 2 - height / 2);
  const centerX = clampX(rect.left + rect.width / 2 - width / 2);

  if (vw - rect.right - TARGET_GAP - VIEWPORT_MARGIN >= width)
    return { x: rect.right + TARGET_GAP, y: centerY };
  if (rect.left - TARGET_GAP - VIEWPORT_MARGIN >= width)
    return { x: rect.left - TARGET_GAP - width, y: centerY };
  if (vh - rect.bottom - TARGET_GAP - VIEWPORT_MARGIN >= height)
    return { x: centerX, y: rect.bottom + TARGET_GAP };
  if (rect.top - TARGET_GAP - VIEWPORT_MARGIN >= height)
    return { x: centerX, y: rect.top - TARGET_GAP - height };
  // a large target (e.g. the preview): bottom right corner inside it
  return {
    x: clampX(rect.right - width - TARGET_GAP),
    y: clampY(rect.bottom - height - TARGET_GAP),
  };
}

// ─── Text ─────────────────────────────────────────────────────────────────────

/**
 * Tutorial text to HTML: escaped, `code`, **bold**, a blank line starts a new paragraph.
 * @param {string} text
 * @returns {string}
 */
export function formatTutorialText(text) {
  return String(text ?? '')
    .split(/\n\s*\n/)
    .map(paragraph => `<p>${escapeHTML(paragraph.trim())
      .replace(/`([^`]+)`/g, '<code class="tutorial__code">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>')}</p>`)
    .join('');
}
