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
 * to PDF in a hidden window. With tocPages the table of contents gets its page numbers: a first print
 * tells the page of every entry (named destinations of the TOC links, read with pdf.js), then the
 * numbers are filled in and it is printed again.
 */
export function registerPdfHandlers() {
  ipcMain.handle('pdf:print', async (event, html, options = {}) => {
    const report = fraction => {
      if (options.progressId != null && !event.sender.isDestroyed())
        event.sender.send('pdf:progress', { id: options.progressId, fraction });
    };
    return printHtmlToPdf(html, options, report);
  });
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
 * @param {(fraction: number) => void} [report] - progress 0..1
 * @returns {Promise<Uint8Array>}
 */
async function printHtmlToPdf(html, options, report = () => {}) {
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

  try {
    await fs.promises.writeFile(tempPath, html, 'utf8');
    await window.loadFile(tempPath);
    report(0.15);

    const printOptions = _getPrintOptions(options);
    let data = await window.webContents.printToPDF(printOptions);
    if (options.tocPages) {
      report(0.55);
      const pages = await _findEntryPages(data);
      if (Object.keys(pages).length) {
        await window.webContents.executeJavaScript(`(${_fillTocPages.toString()})(${JSON.stringify(pages)})`);
        report(0.6);
        data = await window.webContents.printToPDF(printOptions);
      }
    }
    report(1);
    return new Uint8Array(data);
  } finally {
    window.destroy();
    fs.promises.unlink(tempPath).catch(() => {});
  }
}

function _getPrintOptions({ pageSize = 'A4', landscape = false, margins = {}, printBackground = true, headerText = null, footer = false }) {
  const inch = mm => Math.max(0, Number(mm) || 0) / MM_PER_INCH;
  // the templates are rendered by Chromium without the page's CSS: inline styles, font size is required
  const style = 'width:100%; font-size:9px; font-family:sans-serif; color:#777; padding:0 12mm;';
  return {
    pageSize,
    landscape,
    printBackground,
    margins: { top: inch(margins.top), right: inch(margins.right), bottom: inch(margins.bottom), left: inch(margins.left) },
    displayHeaderFooter: headerText !== null || footer,
    headerTemplate: headerText !== null ? `<div style="${style} text-align:left;">${_escapeHTML(headerText)}</div>` : '<span></span>',
    footerTemplate: footer
      ? `<div style="${style} text-align:right;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>`
      : '<span></span>',
  };
}

/** Page (1-based) of every TOC link target: node id -> page. */
async function _findEntryPages(data) {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false });
  const doc = await task.promise;
  try {
    const names = new Set();
    for (let i = 1; i <= Math.min(doc.numPages, 50); i++) {
      for (const annotation of await (await doc.getPage(i)).getAnnotations()) {
        if (typeof annotation.dest === 'string')
          names.add(annotation.dest);
      }
    }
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

/** Runs in the print window. */
function _fillTocPages(pages) {
  document.querySelectorAll('.print-toc__page[data-page-for]').forEach(el => {
    el.textContent = pages[el.dataset.pageFor] ?? '';
  });
}

function _escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
