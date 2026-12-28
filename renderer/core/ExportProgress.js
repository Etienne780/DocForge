import { eventBus } from '@core/EventBus.js';

/**
 * The export running in the background, one at a time: the export dialog closes once the target is
 * chosen, the Titlebar shows the progress ('export:progress') and can cancel it.
 *
 * @example
 *   const job = exportProgress.start('PDF Handbook');
 *   job.report(0.5);           // 0..1, never goes back
 *   job.signal.throwIfAborted();
 *   job.finish();
 */
class ExportProgress {
  constructor() {
    this._job = null;
  }

  isRunning() {
    return Boolean(this._job);
  }

  /** @returns {{ label: string, percent: number }|null} */
  getState() {
    return this._job ? { label: this._job.label, percent: this._job.percent } : null;
  }

  /** @returns {{ signal: AbortSignal, report: (fraction: number) => void, finish: () => void }} */
  start(label) {
    this._job?.controller.abort();
    const job = { label, percent: 0, controller: new AbortController() };
    this._job = job;
    this._emit();

    return {
      signal: job.controller.signal,
      report: fraction => {
        const percent = Math.min(100, Math.round(fraction * 100));
        if (this._job !== job || percent <= job.percent)
          return;
        job.percent = percent;
        this._emit();
      },
      finish: () => {
        if (this._job !== job)
          return;
        this._job = null;
        this._emit();
      },
    };
  }

  cancel() {
    this._job?.controller.abort();
  }

  _emit() {
    eventBus.emit('export:progress', this.getState());
  }
}

export const exportProgress = new ExportProgress();
