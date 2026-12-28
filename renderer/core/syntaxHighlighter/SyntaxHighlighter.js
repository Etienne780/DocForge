import { SyntaxHighlightWorkerPool } from '@core/syntaxHighlighter/SyntaxHighlightWorkerPool.js';
import { HIGHLIGHTER_WORKER_POOL_SIZE } from '@core/syntaxHighlighter/Constants.js';
import { blobManager } from '@core/BlobManager.js';
import { eventBus } from '@core/EventBus.js';
import {
  findSyntaxDefinition,
  findSyntaxDefinitionByName,
  getHighlightStylesForLang,
  findHighlightStyle,
  getPreviewExampleCode,
} from '@data/SyntaxDefinitionManager.js';
import { debounce, normalizeLineEndings } from '@common/Common.js';
import { MIME_TYPE } from '@core/MimeTypes.js';

const BLOB_SECTION = 'syntax-definition-css';

/**
 * Performs syntax highlighting of source code via a Web Worker and manages
 * the globally cached/registered CSS stylesheets that go along with it.
 *
 * ─── Usage ────────────────────────────────────────────────────────────────────
 *   syntaxHighlighter.highlightTextAsHTML({ langId, styleId, text });
 *   syntaxHighlighter.highlightTextToElement({ outputElement, langId, styleId, text });
 *   syntaxHighlighter.cleanLanguageStyle(langId, styleId);
 *
 * ─── CSS Cache ────────────────────────────────────────────────────────────────
 * Every syntax definition's generated CSS is registered once globally (as a
 * <link> pointing to a blob URL) and cached by definition ID. Use
 * cleanLanguageStyle() / cleanAllLanguageStyle() to release it again.
 */
export class SyntaxHighlighter {

  constructor() {
    /** @type {Map<string, { link: HTMLLinkElement, entry: Object }>} key = definition ID */
    this._cssCache = new Map();

    eventBus.on('syntaxDefinitionManager:removedStyle', ({ langId, styleIds }) => {
      styleIds.forEach(styleId => this.cleanLanguageStyle(langId, styleId));
    });
  }

  warmpUp() {
    if (!this._pool || !(this._pool instanceof SyntaxHighlightWorkerPool))
      this._pool = new SyntaxHighlightWorkerPool(HIGHLIGHTER_WORKER_POOL_SIZE);
    this._pool.warmpUp();
  }

  // ─── Cache Management ─────────────────────────────────────────────────────

  /**
   * Removes the globally cached CSS for a specific syntax definition.
   * @param {string} langId - Syntax definition ID
   * @param {string} styleId - Highlight style ID
   */
  cleanLanguageStyle(langId, styleId) {
    const cachKey = this._createCssCachKey(langId, styleId);
    const cached = this._cssCache.get(cachKey);
    if (!cached)
      return;

    cached.link?.remove();
    blobManager.remove(BLOB_SECTION, cachKey);
    this._cssCache.delete(cachKey);
  }

  /**
   * Removes all globally cached syntax CSS styles.
   */
  cleanAllLanguageStyle() {
    for (const [key, cached] of this._cssCache.entries()) {
      cached.link?.remove();
      blobManager.remove(BLOB_SECTION, key);
    }
    this._cssCache.clear();
  }

  /**
   * Returns the cached blob entry (url + data) for a syntax definition's CSS.
   * @param {string} langId - Syntax definition ID
   * @param {string} styleId - Highlight style ID
   * @returns {{url: string, data: BlobPart}|null}
   */
  getLanguageBlobEntry(langId, styleId) {
    if (!langId, !styleId)
      return null;

    const cachKey = this._createCssCachKey(langId, styleId);
    return blobManager.get(BLOB_SECTION, cachKey);
  }

  // ─── High-level API ───────────────────────────────────────────────────────

  /**
   * Highlights text asynchronously and returns the final HTML string.
   * @param {Object} options
   * @param {Object} options.project - project
   * @param {string} options.langId - Syntax definition ID.
   * @param {string} options.styleId - Highlight style ID (can be null for default).
   * @param {string} options.text - Source code text to highlight.
   * @returns {Promise<{html: string}>} Promise resolving to highlighted HTML.
   */
  highlightTextAsHTML({ project, langId, styleId, text }) {
    return new Promise((resolve, reject) => {
      const def = findSyntaxDefinition(langId, project?.languages);
      if (!def)
        return reject(new Error('Syntax definition not found'));

      const container = document.createElement('div');

      this.highlightTextByDef({
        project,
        syntaxDefinition: def,
        styleId,
        text,
        onChunk: chunk => {
          this._onChunk(chunk, container);
          if (chunk.done) resolve({ html: container.innerHTML });
          else if (!chunk.ok) reject(new Error(chunk.error));
        }
      });
    });
  }

  /**
   * Highlights text directly into a DOM element (non‑streaming wrapper).
   * @param {Object} options
   * @param {HTMLElement} options.outputElement - Target element to receive the highlighted HTML.
   * @param {string} options.langId - Syntax definition ID.
   * @param {string} options.styleId - Highlight style ID (can be null).
   * @param {string} options.text - Source code to highlight.
   * @returns {() => void} Cancel function that terminates the underlying worker.
   */
  highlightTextToElement({ outputElement, langId, styleId, text }) {
    if (!outputElement || !text)
      return () => {};

    const def = findSyntaxDefinition(langId);
    if (!def)
      return () => {};

    const cancel = this.highlightTextByDef({
      syntaxDefinition: def,
      styleId,
      text,
      onChunk: chunk => {
        this._onChunk(chunk, outputElement);
      }
    });

    return () => {
      cancel();
    };
  }

  /**
   * Highlights the preview example (getPreviewExample) of a syntax definition (by alias) into a DOM element.
   * @param {Object} options
   * @param {HTMLElement} options.outputElement - Target element.
   * @param {string} options.alias - Syntax definition alias.
   * @param {string} options.styleId - Highlight style ID (can be null).
   * @returns {() => void} Cancel function.
   */
  highlightExampleToElement({ outputElement, alias, styleId }) {
    const def = findSyntaxDefinitionByName(alias);
    const code = getPreviewExampleCode(def);
    if (!def || !code)
      return () => {};

    return this.highlightTextToElement({
      outputElement,
      langId: def.id,
      styleId,
      text: code
    });
  }

  /**
   * Attaches an input‑listener that automatically re‑highlights on every keystroke with debouncing.
   * @param {Object} options
   * @param {string} options.langId - Syntax definition ID.
   * @param {string} options.styleId - Highlight style ID (can be null).
   * @param {HTMLInputElement|HTMLTextAreaElement} options.inputHTML - Input element whose value is used.
   * @param {HTMLElement} options.outputHTML - Element where highlighted result is shown.
   * @param {number} [options.debounceTimeMS=300] - Debounce delay in milliseconds.
   * @returns {() => void} Cleanup function that removes the listener and cancels pending work.
   */
  autoHighlightTextById({
    langId,
    styleId,
    inputHTML,
    outputHTML,
    debounceTimeMS = 300
  }) {
    let cancelHighlight = null;

    const listener = debounce(e => {
      const text = e.target.value;
      if (!text)
        return;

      cancelHighlight?.();
      cancelHighlight = this.highlightTextById({
        syntaxDefinitionId: langId,
        styleId,
        text,
        onChunk: chunk => {
          this._onChunk(chunk, outputHTML);
          if (chunk.done)
            cancelHighlight = null;
        }
      });
    }, debounceTimeMS);

    inputHTML.addEventListener('input', listener);

    return () => {
      inputHTML.removeEventListener('input', listener);
      listener?.cancel();
      cancelHighlight?.();
    };
  }

  /**
   * Highlights example code of a syntax definition (by alias) using a custom chunk callback.
   * @param {Object} options
   * @param {string} options.alias - Syntax definition alias.
   * @param {string} options.styleId - Style ID.
   * @param {(chunk: Object) => void} options.onChunk - Callback for each highlight chunk.
   * @returns {(() => void)|null} Cancel function, or null if parameters invalid.
   */
  highlightExampleByAlias({ alias, styleId, onChunk }) {
    if (!alias || !onChunk)
      return null;

    const def = findSyntaxDefinitionByName(alias);
    const code = getPreviewExampleCode(def);
    if (!def || !code)
      return null;

    return this.highlightTextByDef({
      syntaxDefinition: def,
      styleId,
      text: code,
      onChunk
    });
  }

  /**
   * Highlights example code of a syntax definition (by ID) using a custom chunk callback.
   * @param {Object} options
   * @param {string} options.syntaxDefinitionId - Syntax definition ID.
   * @param {string} options.styleId - Style ID.
   * @param {(chunk: Object) => void} options.onChunk - Callback for each highlight chunk.
   * @returns {(() => void)|null} Cancel function, or null if parameters invalid.
   */
  highlightExampleById({ syntaxDefinitionId, styleId, onChunk }) {
    if (!syntaxDefinitionId || !onChunk)
      return null;

    const def = findSyntaxDefinition(syntaxDefinitionId);
    const code = getPreviewExampleCode(def);
    if (!def || !code)
      return null;

    return this.highlightTextByDef({
      syntaxDefinition: def,
      styleId,
      text: code,
      onChunk
    });
  }

  /**
   * Highlights arbitrary text using a syntax definition alias.
   * @param {Object} options
   * @param {string} options.alias - Syntax definition alias.
   * @param {string} options.styleId - Style ID.
   * @param {string} options.text - Source code.
   * @param {(chunk: Object) => void} options.onChunk - Callback for each highlight chunk.
   * @returns {(() => void)|null} Cancel function.
   */
  highlightTextByAlias({ alias, styleId, text, onChunk }) {
    if (!alias || !text || !onChunk)
      return null;

    const def = findSyntaxDefinitionByName(alias);
    if (!def)
      return null;

    return this.highlightTextByDef({
      syntaxDefinition: def,
      styleId,
      text,
      onChunk
    });
  }

  /**
   * Highlights arbitrary text using a syntax definition ID.
   * @param {Object} options
   * @param {string} options.syntaxDefinitionId - Syntax definition ID.
   * @param {string} options.styleId - Style ID.
   * @param {string} options.text - Source code.
   * @param {(chunk: Object) => void} options.onChunk - Callback for each highlight chunk.
   * @returns {(() => void)|null} Cancel function.
   */
  highlightTextById({ syntaxDefinitionId, styleId, text, onChunk }) {
    if (!syntaxDefinitionId || !text || !onChunk)
      return null;

    const def = findSyntaxDefinition(syntaxDefinitionId);
    if (!def)
      return null;

    return this.highlightTextByDef({
      syntaxDefinition: def,
      styleId,
      text,
      onChunk
    });
  }

  /**
   * Queues a syntax highlighting job on the shared worker pool.
   *
   * Jobs are processed by the available workers and queued in FIFO order
   * when all workers are busy. The returned function can be used to cancel
   * the job.
   *
   * @param {Object} options
   * @param {Object} options.project - Project associated with the source.
   * @param {Object} options.syntaxDefinition - Full syntax definition object.
   * @param {string} options.styleId - Style ID used for highlighting.
   * @param {string} options.text - Source code to highlight.
   * @param {(chunk: Object) => void} options.onChunk - Callback invoked for each highlight chunk.
   * @returns {() => void} Function that cancels the highlighting job.
   */
  highlightTextByDef({ project, syntaxDefinition, styleId, text, annotate = false, debug = false, onChunk }) {
    const style = findHighlightStyle(project, styleId)
      ?? getHighlightStylesForLang(project, syntaxDefinition.id)[0]
      ?? null;

    return this._pool.enqueue({
      syntaxDefinition,
      style,
      text: normalizeLineEndings(text),
      annotate,
      debug,
      onChunk,
    });
  }

  /**
   * Highlights text with a given (e.g. edited) definition into an HTML string, its CSS is
   * registered globally like for the other calls. With `annotate` every span carries
   * data-t (token type), data-r (rule id), data-s (state id), data-k (state stack ids,
   * '>' separated) and data-c (custom rule of the style, only if one matched), and the result has the stats of the run (language editor preview).
   * With `debug` the result also has the run step by step (language editor debugger, see
   * DebugStep in SyntaxHighlightWorker.js); only then the worker records it.
   * @param {Object} options
   * @param {Object} options.project
   * @param {Object} options.syntaxDefinition
   * @param {string|null} options.styleId
   * @param {string} options.text
   * @param {boolean} [options.annotate]
   * @param {boolean} [options.debug]
   * @returns {Promise<{ html: string, stats: { ruleHits: Object<string, number>, typeCounts: Object<string, number>, symbols: Array<{ name: string, tokenType: string, scope: string, ruleId: string|null }>, tokenCount: number }|null, debug: { steps: Object[], truncated: boolean, symbols: Array<{ name: string, type: string, source: 'predefined'|'hoisted' }> }|null }>}
   */
  highlightDefAsHTML({ project, syntaxDefinition, styleId, text, annotate = false, debug = false }) {
    return new Promise((resolve, reject) => {
      const container = document.createElement('div');
      this.highlightTextByDef({
        project,
        syntaxDefinition,
        styleId,
        text,
        annotate,
        debug,
        onChunk: chunk => {
          if (!chunk.ok) {
            reject(new Error(chunk.error));
            return;
          }
          this._onChunk(chunk, container);
          if (chunk.done)
            resolve({ html: container.innerHTML, stats: chunk.stats ?? null, debug: chunk.debug ?? null });
        },
      });
    });
  }

  /**
   * Splits highlighted HTML into one HTML string per source line.
   *
   * @param {string} html - Highlighted HTML.
   * @returns {string[]} One HTML string per line.
   */
  splitHighlightedHtmlIntoLines(html) {
    if (!html)
      return [];

    const container = document.createElement('div');
    container.innerHTML = html;

    const chunkNodes = container.querySelectorAll('[id^="syntax-chunk-"]');

    // Fallback if the chunk-span structure isn't there (e.g. format changed
    // upstream, or plain pre/code fallback markup was passed in).
    if (chunkNodes.length === 0)
      return container.innerHTML.split('\n');

    const lines = [];
    chunkNodes.forEach(node => {
      lines.push(...node.innerHTML.split('\n'));
    });

    return lines;
  }

  // ─── Internal ─────────────────────────────────────────────────────────────

  _createCssCachKey(defId, styleId) {
    return `${defId}-${styleId}`
  }

  /**
   * Registers CSS globally for a syntax definition (idempotent).
   * @param {string} defId - Syntax definition ID
   * @param {string} css - CSS content
   */
  _registerCssGlobally(defId, styleId, css) {
    const cachKey = this._createCssCachKey(defId, styleId);
    const cached = this._cssCache.get(cachKey);
    if (cached && cached.css === css)
      return;

    // the style changed (e.g. colors edited in the language editor): replace the old sheet
    if (cached) {
      cached.link?.remove();
      blobManager.remove(BLOB_SECTION, cachKey);
      this._cssCache.delete(cachKey);
    }

    const entry = blobManager.add(BLOB_SECTION, cachKey, { data: css, type: MIME_TYPE.css });
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = entry.url;
    link.dataset.syntaxDef = defId;
    document.head.appendChild(link);

    this._cssCache.set(cachKey, { link, entry, css });
  }

  /**
   * Handles incoming chunks from the worker.
   * @param {Object} chunk
   * @param {HTMLElement} outputHTML - Container element where HTML will be inserted
   */
  _onChunk(chunk, outputHTML) {
    if (!chunk) {
      console.error('chunk is ' + chunk);
      return;
    }

    if (!chunk.ok) {
      console.error(chunk.error);
      return;
    }

    if (chunk.type === 'css') {
      this._registerCssGlobally(chunk.defId, chunk.styleId, chunk.css);
      return;
    }

    if (chunk.type === 'pre-render') {
      outputHTML.innerHTML = chunk.html;
      return;
    }

    if (chunk.type === 'chunk') {
      const chunkIndex = chunk.lineStart / chunk.chunkSize;
      const oldChunk = outputHTML.querySelector(`[id=syntax-chunk-${chunkIndex}]`);
      if (oldChunk) {
        oldChunk.innerHTML = chunk.html;
      } else {
        console.warn(`Failed to replace Chunk ${chunkIndex}, not found!`);
      }
      return;
    }
  }
}

export const syntaxHighlighter = new SyntaxHighlighter();