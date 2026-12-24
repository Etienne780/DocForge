import { createLoadingStatus } from '@common/UIUtils.js';

/** Example code as the textarea has it (\r\n becomes \n there). */
export const normalizeExampleText = text => (text ?? '').replace(/\r\n?/g, '\n');

/** Tab inserts a tab (Shift+Tab leaves the input); execCommand keeps the native undo. */
export function bindTabInsert(input) {
  input.addEventListener('keydown', event => {
    if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      document.execCommand('insertText', false, '\t');
    }
  });
}

/** A row of a token tooltip; label and value are HTML. */
export const tooltipRow = (labelHTML, valueHTML) => `
      <div class="lang-preview-tooltip__row">
        <span class="lang-preview-tooltip__key">${labelHTML}</span>
        <span class="lang-preview-tooltip__value">${valueHTML}</span>
      </div>`;

// the hint only shows for runs that take longer (most take a few ms: no flicker while typing)
const STATUS_DELAY_MS = 200;

/**
 * Highlighting runs of a preview: one at a time, requests meanwhile start one more run after it
 * (the latest text). Longer runs show a small hint while the old highlighting stays.
 * `run` handles its own errors and renders only if `isPending()` is false.
 */
export class HighlightQueue {

  /**
   * @param {{ statusHost: HTMLElement, label: string, run: () => Promise<void> }} options
   */
  constructor({ statusHost, label, run }) {
    this._run = run;
    this._status = createLoadingStatus(statusHost, { label });
    this._timer = null;
    this._running = false;
    this._pending = false;
    this._destroyed = false;
  }

  request() {
    if (this._running) {
      this._pending = true;
      return;
    }
    this._start();
  }

  /** A newer run is due (e.g. the input changed meanwhile): the current one must not render. */
  isPending() {
    return this._pending || this._destroyed;
  }

  markPending() {
    this._pending = true;
  }

  destroy() {
    this._destroyed = true;
    clearTimeout(this._timer);
    this._status.destroy();
  }

  async _start() {
    if (this._destroyed)
      return;
    this._running = true;
    this._pending = false;
    // runs one after another keep one timer
    this._timer ??= setTimeout(() => this._status.show(), STATUS_DELAY_MS);
    try {
      await this._run();
    } catch (error) {
      console.error('[HighlightQueue] run failed:', error);
    } finally {
      this._running = false;
      if (this._pending && !this._destroyed) {
        this._start();
      } else if (!this._destroyed) {
        clearTimeout(this._timer);
        this._timer = null;
        this._status.hide();
      }
    }
  }
}
