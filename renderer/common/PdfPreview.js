/**
 * Shows the pages of a PDF (pdf.js, canvases rendered when they scroll into view).
 * Desktop export preview: the real export output.
 */

let pdfjsPromise = null;
async function _loadPdfjs() {
  pdfjsPromise ??= Promise.all([
    // legacy: the modern build needs JS features Electron lacks (Math.sumPrecise)
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  return pdfjsPromise;
}

export class PdfPreview {
  /** @param {HTMLElement} parent */
  constructor(parent) {
    this.element = document.createElement('div');
    this.element.className = 'pdf-preview';
    parent.append(this.element);
    this._task = null;
    this._observer = null;
  }

  /**
   * Replaces the shown PDF; keeps the scroll position.
   * @param {Uint8Array} data
   * @param {{ signal?: AbortSignal }} [options]
   */
  async show(data, { signal = null } = {}) {
    const pdfjs = await _loadPdfjs();
    signal?.throwIfAborted();
    const task = pdfjs.getDocument({ data, isEvalSupported: false });
    const doc = await task.promise;
    if (signal?.aborted) {
      task.destroy();
      signal.throwIfAborted();
    }

    const pages = [];
    for (let number = 1; number <= doc.numPages; number++)
      pages.push(await doc.getPage(number));
    if (signal?.aborted) {
      task.destroy();
      signal.throwIfAborted();
    }

    const scrollRatio = this.element.scrollTop / Math.max(1, this.element.scrollHeight);
    this.clear();
    this._task = task;
    this._observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting)
          continue;
        this._observer.unobserve(entry.target);
        this._renderPage(entry.target, pages[Number(entry.target.dataset.page)]);
      }
    }, { root: this.element, rootMargin: '200px 0px' });

    for (const [index, page] of pages.entries()) {
      const { width, height } = page.getViewport({ scale: 1 });
      const box = document.createElement('div');
      box.className = 'pdf-preview_page';
      box.dataset.page = String(index);
      box.style.aspectRatio = `${width} / ${height}`;
      box.style.maxWidth = `${Math.round(width * 1.5)}px`;
      this.element.append(box);
      this._observer.observe(box);
    }
    this.element.scrollTop = scrollRatio * this.element.scrollHeight;
  }

  clear() {
    this._observer?.disconnect();
    this._observer = null;
    this._task?.destroy();
    this._task = null;
    this.element.replaceChildren();
  }

  async _renderPage(box, page) {
    const task = this._task;
    const viewport = page.getViewport({ scale: (box.clientWidth / page.getViewport({ scale: 1 }).width) * window.devicePixelRatio });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    try {
      await page.render({ canvas, viewport }).promise;
    } catch {
      return; // destroyed meanwhile
    }
    if (task === this._task)
      box.append(canvas);
  }
}
