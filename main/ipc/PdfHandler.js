import { app, ipcMain, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MM_PER_INCH = 25.4;

// loaded on the first PDF export
let pdfjsPromise = null;
const loadPdfjs = () => (pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs'));

/**
 * 'pdf:print' (html, options) -> Uint8Array: prints a standalone HTML document (export print layout)
 * to PDF in a hidden window. With tocPages / refPages the table of contents / the links get their page numbers:
 * a first print tells the page of every entry (named destinations of the links, read with pdf.js), then the
 * numbers are filled in and it is printed again.
 * 'pdf:cancel' (progressId): stops that print, its 'pdf:print' rejects.
 * With sendFirstPass the first print (TOC without page numbers) is sent along with the progress (firstPass).
 */
export function registerPdfHandlers() {
  const running = new Map(); // progressId -> cancel
  ipcMain.handle('pdf:print', async (event, html, options = {}) => {
    const id = options.progressId;
    const report = (fraction, firstPass = null) => {
      if (id != null && !event.sender.isDestroyed())
        event.sender.send('pdf:progress', firstPass ? { id, fraction, firstPass } : { id, fraction });
    };
    let cancel = () => {};
    const cancelled = new Promise((resolve, reject) => {
      cancel = () => reject(new Error('PDF print cancelled'));
    });
    cancelled.catch(() => {});
    if (id != null)
      running.set(id, cancel);
    try {
      return await printHtmlToPdf(html, options, report, cancelled);
    } finally {
      running.delete(id);
    }
  });
  ipcMain.on('pdf:cancel', (event, id) => running.get(id)?.());
}

/**
 * @param {string} html
 * @param {Object} options
 * @param {string} [options.pageSize='A4']
 * @param {boolean} [options.landscape=false]
 * @param {{ top: number, right: number, bottom: number, left: number }} [options.margins] - mm
 * @param {boolean} [options.printBackground=true]
 * @param {string|null} [options.headerText] - text of the header, null: no header
 * @param {boolean} [options.footer=false] - page number "x / y"
 * @param {boolean} [options.tocPages=false] - fill in the page numbers of the table of contents
 * @param {boolean} [options.refPages=false] - fill in the page numbers after the links (.print-ref-page)
 * @param {boolean} [options.bookmarks=true] - PDF bookmarks from the headings
 * @param {boolean} [options.sendFirstPass=false] - report the first print too (before the page numbers)
 * @param {(fraction: number, firstPass?: Uint8Array) => void} [report] - progress 0..1
 * @param {Promise<never>} [cancelled] - rejects when the print is cancelled
 * @returns {Promise<Uint8Array>}
 */
async function printHtmlToPdf(html, options, report = () => {}, cancelled = new Promise(() => {})) {
  // .html, so the window loads it as a page
  const tempPath = path.join(app.getPath('temp'), `doc-forge-print-${crypto.randomUUID()}.html`);
  const window = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  // only the document itself, nothing it links to
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // every step ends early on cancel, the window is destroyed in finally
  const step = promise => Promise.race([promise, cancelled]);
  try {
    await step(fs.promises.writeFile(tempPath, html, 'utf8'));
    await step(window.loadFile(tempPath));
    report(0.15);

    // header / footer are rendered without the page's CSS: the theme's text color, computed in the page
    const textColor = await step(window.webContents.executeJavaScript('getComputedStyle(document.body).color'));
    const printOptions = _getPrintOptions(options, textColor);
    let data = await step(window.webContents.printToPDF(printOptions));
    if (options.tocPages || options.refPages) {
      report(0.55);
      const names = await step(window.webContents.executeJavaScript(`(${_getPageTargets.toString()})()`));
      const pages = await step(_findEntryPages(data, names));
      if (Object.keys(pages).length) {
        report(0.6, options.sendFirstPass ? new Uint8Array(data) : null);
        await step(window.webContents.executeJavaScript(`(${_fillPageNumbers.toString()})(${JSON.stringify(pages)})`));
        data = await step(window.webContents.printToPDF(printOptions));
      }
    }
    report(1);
    return new Uint8Array(data);
  } finally {
    window.destroy();
    fs.promises.unlink(tempPath).catch(() => {});
  }
}

function _getPrintOptions({
  pageSize = 'A4', landscape = false, margins = {}, printBackground = true, headerText = null, footer = false, bookmarks = true,
}, textColor = '#777') {
  const inch = mm => Math.max(0, Number(mm) || 0) / MM_PER_INCH;
  // the templates are rendered by Chromium without the page's CSS: inline styles, font size is required
  const style = `width:100%; font-size:9px; font-family:sans-serif; color:${_escapeHTML(textColor || '#777')}; padding:0 12mm;`;
  return {
    pageSize,
    landscape,
    printBackground,
    // bookmarks of the PDF reader from the headings (Chromium builds them only for a tagged PDF)
    generateDocumentOutline: bookmarks,
    generateTaggedPDF: bookmarks,
    margins: { top: inch(margins.top), right: inch(margins.right), bottom: inch(margins.bottom), left: inch(margins.left) },
    displayHeaderFooter: headerText !== null || footer,
    headerTemplate: headerText !== null ? `<div style="${style} text-align:left;">${_escapeHTML(headerText)}</div>` : '<span></span>',
    footerTemplate: footer
      ? `<div style="${style} text-align:right;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`
      : '<span></span>',
  };
}

/** Page (1-based) of every link target in names (named destinations): node id -> page. */
async function _findEntryPages(data, names) {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false });
  const doc = await task.promise;
  try {
    const pages = {};
    for (const name of names) {
      const dest = await doc.getDestination(name);
      if (dest?.[0])
        pages[name] = (await doc.getPageIndex(dest[0])) + 1;
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

/** Runs in the print window: ids whose page is needed. */
function _getPageTargets() {
  return [...new Set([...document.querySelectorAll('[data-page-for]')].map(el => el.dataset.pageFor))];
}

/** Runs in the print window. */
function _fillPageNumbers(pages) {
  document.querySelectorAll('.print-toc__page[data-page-for]').forEach(el => {
    el.textContent = pages[el.dataset.pageFor] ?? '';
  });
  document.querySelectorAll('.print-ref-page[data-page-for]').forEach(el => {
    const page = pages[el.dataset.pageFor];
    if (!page)
      return el.remove();
    el.textContent = ` (${el.dataset.format.replace('{page}', page)})`;
    el.classList.remove('print-ref-page--pending');
  });
}

function _escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
