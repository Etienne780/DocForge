import { escapeHTML, setHTML } from './Common.js';
import { t } from '@core/i18n/I18n.js';

// ─── App loading overlay ─────────────────────────────────────────────────────
//
// One overlay over the whole app (only the window buttons stay usable), e.g. while a
// large project is opened. Blocks clicks, keys, drag and drop and the context menu.
// Modals stay above it and usable, so a dialog opened while loading never blocks it.
// Several callers can show it at the same time, it stays until the last one hides it.

// a hide followed by a new show (e.g. reading, then building the view) keeps it visible
const HIDE_GRACE_MS = 100;
const BLOCKED_EVENTS = ['keydown', 'keyup', 'keypress', 'contextmenu', 'dragenter', 'dragover', 'dragleave', 'drop', 'paste'];

const _entries = [];
let _overlay = null;
let _labelElement = null;
let _hideTimer = null;

/**
 * Shows the overlay until the returned function is called.
 * @param {Object} [options]
 * @param {string} [options.label] - shown below the spinner (the newest shown entry wins)
 * @returns {() => void} hides it again (calling it twice does nothing)
 */
export function showAppLoading({ label = t('common.loading') } = {}) {
  const entry = { label };
  _entries.push(entry);
  _activate();
  _updateLabel();

  let hidden = false;
  return () => {
    if (hidden)
      return;
    hidden = true;
    _entries.splice(_entries.indexOf(entry), 1);
    if (_entries.length)
      _updateLabel();
    else
      _scheduleDeactivate();
  };
}

/**
 * Shows the overlay while `task` runs (also when it fails).
 * @template T
 * @param {() => Promise<T>} task
 * @param {Object} [options] - see showAppLoading
 * @returns {Promise<T>}
 */
export async function runWithAppLoading(task, options) {
  const hide = showAppLoading(options);
  try {
    return await task();
  } finally {
    hide();
  }
}

export function isAppLoading() {
  return _entries.length > 0;
}

function _activate() {
  clearTimeout(_hideTimer);
  _hideTimer = null;
  if (_overlay)
    return;

  _overlay = document.createElement('div');
  _overlay.className = 'app-loading';
  setHTML(_overlay, `<div class="spinner"></div><span class="app-loading__label">${escapeHTML(_entries.at(-1)?.label ?? '')}</span>`);
  _labelElement = _overlay.querySelector('.app-loading__label');
  document.body.append(_overlay);
  document.body.classList.add('is-app-loading');
  // typing must not go into the focused field
  document.activeElement?.blur?.();
  BLOCKED_EVENTS.forEach(type => window.addEventListener(type, _block, true));
  // fades in by a delayed CSS transition (not a timer): the compositor runs it also while the
  // main thread is busy building a view. Style flush first, so the transition starts from 0.
  void _overlay.offsetHeight;
  _overlay.classList.add('is-visible');
  document.body.classList.add('is-app-loading-visible');
}

/**
 * Resolves after the next frame: the overlay is drawn before synchronous work blocks the main thread.
 * @returns {Promise<void>}
 */
export function waitForAppLoadingPaint() {
  return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

function _scheduleDeactivate() {
  clearTimeout(_hideTimer);
  _hideTimer = setTimeout(_deactivate, HIDE_GRACE_MS);
}

function _deactivate() {
  _hideTimer = null;
  if (_entries.length || !_overlay)
    return;
  BLOCKED_EVENTS.forEach(type => window.removeEventListener(type, _block, true));
  document.body.classList.remove('is-app-loading', 'is-app-loading-visible');
  _overlay.remove();
  _overlay = null;
  _labelElement = null;
}

function _updateLabel() {
  if (_labelElement)
    _labelElement.textContent = _entries.at(-1)?.label ?? '';
}

function _block(event) {
  if (event.target?.closest?.('.modal-overlay'))
    return;
  event.stopImmediatePropagation();
  // the app's own drop handling doesn't run: without preventDefault the browser would open the file
  if (event.cancelable)
    event.preventDefault();
  if (event.dataTransfer)
    event.dataTransfer.dropEffect = 'none';
}
