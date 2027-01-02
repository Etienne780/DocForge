import { APP_NAME, APP_VERSION } from '@core/AppMeta.js';
import { getThemeValue, ResolveProjectTheme, getFallbackTheme } from '@data/DocThemeManager.js';
import { parseMarkdownAsync, cleanupCodeBlockCache } from '@core/markdownParser/MarkdownParser.js';
import { getCachedThemeStyleUrl, buildLanguageCssForContent, buildLanguageCssForProject, buildEmbedStyleLink } from './StyleCache.js';
import {
  buildHead, buildSearchBar, buildHeader, buildToc, buildSidebar, buildTabNav,
  buildDynamicContentAndTemplates, buildPageSections, createBuildYielder
} from './DocumentLayout.js';
import { getPopulatedTabs, buildScript, buildNodePreviewScript, getCachedPageScriptContent } from './DocumentScript.js';
import { markTagRegions } from '@core/tags/TagOverlay.js';
import { findProjectTagByName } from '@data/TagManager.js';
import { resolveExportTree } from '@data/NodeTypes.js';
import { escapeHTML } from '@common/Common.js';
import { MIME_TYPE } from '@core/MimeTypes.js';

// Entry point of the builder: assembles the documents and re-exports the parts
// of this folder: ThemeCss (theme -> CSS, exportCss/), StyleCache (theme /
// language style blobs), DocumentLayout (HTML parts), DocumentScript (search
// index, runtime scripts in runtime/).
import { MAX_INDENT_DEPTH } from './ThemeCss.js';
export { getThemeColorVar, buildThemeCSS, buildBaseCSS } from './ThemeCss.js';
export {
  buildLanguageCssForContent, buildLanguageCssForProject, getCachedThemeStyleUrl, getCachedThemeStyleContent,
  getCachedLanguageStyle, revokeThemeCache, buildEmbedStyleLink
} from './StyleCache.js';
export {
  buildHead, buildSearchBar, buildHeader, buildToc, buildSidebar, buildTabNav,
  buildDynamicContentAndTemplates, buildPageSections, shiftMarkdownHeadings
} from './DocumentLayout.js';
export {
  createTabId, createScript, getCachedScriptEntry, getPopulatedTabs, revokeScriptCache,
  getCachedThemeScriptContent, buildScript, getCachedPreviewNodeScriptConent, buildNodePreviewScript,
  getCachedPageScriptContent
} from './DocumentScript.js';

// ─── Document Assembly ───────────────────────────────────────────────────────

/**
 * @param {{ activeTags?: Set<string>|string[]|null, bare?: boolean, tagOverlay?: { defaultColor: string }|null }} [options] - activeTags: tag filter, null: unfiltered;
 *   bare: no page padding and no scrolling (small previews, e.g. of a text asset);
 *   tagOverlay: highlights the tag regions, defaultColor for tags without own color
 */
export async function buildNodePreview(content, codeBlockCache, theme = null, project = null, nodeId = null, { activeTags = null, bare = false, tagOverlay = null } = {}) {
  const resolvedTheme = (theme && typeof theme === 'object') ? 
    theme : 
    (getFallbackTheme() ?? {});

  const options = {
    codeBlockCache: codeBlockCache,
    nodeId: nodeId,
    lineAnchors: true,
    activeTags,
  }
  let source = content ?? '';
  let tagRegions = '';
  if (tagOverlay) {
    const marked = markTagRegions(source, activeTags);
    source = marked.text;
    options.tagMarks = marked.hasMarks;
    tagRegions = _buildTagRegionsAttribute(marked.regions, project, tagOverlay.defaultColor);
  }
  const bodyHTML = await parseMarkdownAsync(source, resolvedTheme, project, options);
  cleanupCodeBlockCache(codeBlockCache);
  const languageCss = buildLanguageCssForContent(project, content ?? '', resolvedTheme);
  
  return buildPreviewPage({
    bodyHTML, theme: resolvedTheme, headHTML: languageCss,
    className: bare ? 'preview-root--bare' : '', attributes: tagRegions,
  });
}

/**
 * Page for a preview iframe: theme and embed styles, preview runtime.
 * @param {Object} options
 * @param {string} options.bodyHTML
 * @param {Object} options.theme
 * @param {string} [options.headHTML] - more stylesheet links, e.g. buildLanguageCssForContent()
 * @param {string} [options.className] - for the page and its content
 * @param {string} [options.attributes] - escaped attributes of the content
 * @returns {string}
 */
export function buildPreviewPage({ bodyHTML, theme, headHTML = '', className = '', attributes = '' }) {
  const extraClass = className ? ` ${className}` : '';
  return `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    
    <link rel="stylesheet" href="${getCachedThemeStyleUrl(theme)}">
    ${headHTML}
    ${buildEmbedStyleLink(bodyHTML)}
  </head>
  <body class="preview-root${extraClass}">
    <div class="dynamic-content preview-root main${extraClass}"${attributes}>
    ${bodyHTML}
    </div>
  </body>
    ${buildNodePreviewScript()}
  </html>`;
}

/** Regions for the tag overlay of the preview (PreviewRuntime.js), each with the color of its first tag. */
function _buildTagRegionsAttribute(regions, project, defaultColor) {
  if (!regions.length)
    return '';
  const data = regions.map(({ id, expression, names, depth, startLine, endLine }) => ({
    id, expression, depth, startLine, endLine,
    color: (names.length && findProjectTagByName(project, names[0])?.color) || defaultColor,
  }));
  return ` data-tag-regions="${escapeHTML(JSON.stringify(data))}"`;
}

/**
 * Builds the full export HTML of a project.
 * @param {Object} project
 * @param {Object|null} [theme]
 * @param {Object} [options]
 * @param {AbortSignal} [options.signal] - cancels the build; it then rejects with an AbortError
 * @returns {Promise<{doc: string|null, msg: string|null}>}
 */
export async function buildDocument(project, theme = null, { signal = null } = {}) {
  const result = (doc, msg) => ({ doc, msg });
  if (!project) 
    return result(null, 'invalid project');

  const tabs = getPopulatedTabs(project);
  if (!tabs.length) 
    return result(null, 'project contains no populated tabs');

  const resolvedTheme = theme ?? ResolveProjectTheme(project);

  const headerShow = getThemeValue(resolvedTheme, 'header-show') ?? 'always';
  const tocShow = getThemeValue(resolvedTheme, 'toc-show')    ?? 'always';

  // ── Search placement ────────────────────────────────────────────────────
  // Honour the user's preferred position, but fall back to tab-nav when the
  // header is not rendered (header-show !== 'top').
  const searchEnabled = getThemeValue(resolvedTheme, 'search-enabled') ?? true;
  const searchPos = getThemeValue(resolvedTheme, 'search-position') ?? 'header';
  const effectiveSearchPos = (searchPos === 'header' && headerShow !== 'top')
    ? 'tab-nav'
    : searchPos;

  const searchBarHtml = searchEnabled ? buildSearchBar(resolvedTheme) : '';
  const headerSearchHtml = (effectiveSearchPos === 'header')  ? searchBarHtml : '';
  const tabNavSearchHtml = (effectiveSearchPos === 'tab-nav') ? searchBarHtml : '';
  // ────────────────────────────────────────────────────────────────────────

  const hasHeader = headerShow === 'top';
  const tocHtml = buildToc(resolvedTheme, tocShow);
  const dynamicArea = await buildDynamicContentAndTemplates(tabs, resolvedTheme, project, project.session.codeBlockCache, tocHtml, signal);
  // Not reached when aborted, so a cancelled build doesn't evict cache entries
  cleanupCodeBlockCache(project.session.codeBlockCache);
  
  const parts = {
    head:        buildHead({ project: project, theme: resolvedTheme }) + buildEmbedStyleLink(dynamicArea),
    header:      buildHeader(project.name, headerShow, headerSearchHtml),
    tabNav:      buildTabNav(tabs, hasHeader, tabNavSearchHtml),
    sidebar:     buildSidebar(tabs, project, resolvedTheme, headerShow),
    dynamicArea: dynamicArea,
    script:      buildScript(tabs, { fresh: true, project }),
    documentClass: hasHeader ? '' : ' no-header',
  };
  return result(assembleDocument(parts), null);
}

/**
 * Builds the export HTML of one entry: only its page (merged children included), no header,
 * navigation or table of contents. The entry is the first node of the first tab.
 * @param {Object} project - e.g. cut to the entry by applyExportScope()
 * @param {Object|null} [theme]
 * @param {Object} [options]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{doc: string|null, msg: string|null}>} no doc for a folder (it has no page)
 */
export async function buildPageDocument(project, theme = null, { signal = null } = {}) {
  const result = (doc, msg) => ({ doc, msg });
  const node = project?.tabs?.[0]?.nodes?.[0];
  if (!node)
    return result(null, 'no entry');

  const page = resolveExportTree([node]).pages[0];
  if (page?.node !== node)
    return result(null, 'the entry has no page of its own');

  const resolvedTheme = theme ?? ResolveProjectTheme(project);
  const body = await buildPageSections(page, resolvedTheme, project, project.session.codeBlockCache);
  signal?.throwIfAborted();
  cleanupCodeBlockCache(project.session.codeBlockCache);

  return result(`<!-- Generated with ${APP_NAME} v${APP_VERSION} -->
  <!DOCTYPE html>
  <html lang="en">
  <head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHTML(node.name)}</title>
  <link rel="stylesheet" href="${getCachedThemeStyleUrl(resolvedTheme)}">
  ${buildLanguageCssForProject(project, resolvedTheme, 'url')}
  ${buildEmbedStyleLink(body)}
  </head>
  <body class="preview-root">
    <div class="dynamic-content preview-root main" data-node-id="${node.id}">
    ${body}
    </div>
  <script src="${getCachedPageScriptContent().url}"></script>
  </body>
  </html>`, null);
}

/** Paper sizes in mm (portrait). */
const PRINT_PAGE_SIZES = Object.freeze({
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
});

let _pageStyleUrl = null;

/**
 * Builds the print layout of a project (PDF export): table of contents, then every page of every
 * tab one below the other, ::: sections open, no navigation. Stylesheets are blob URLs like in
 * buildDocument (see ExportHelper for the standalone version).
 * @param {Object} project
 * @param {Object|null} [theme]
 * @param {Object} [options]
 * @param {string} [options.pageSize='A4'] - A3, A4, A5, Letter, Legal
 * @param {boolean} [options.landscape=false]
 * @param {{ top: number, right: number, bottom: number, left: number }} [options.margins] - mm
 * @param {boolean} [options.toc=true] - table of contents (only with more than one page)
 * @param {string} [options.tocTitle]
 * @param {boolean} [options.tocPages=true] - page number column (filled in by the PDF printer)
 * @param {'entry'|'chapter'|'none'} [options.pageBreak='chapter'] - new page before every entry / chapter (first page of
 *   a top-level entry or folder, and of a tab) / none
 * @param {boolean} [options.refPages=false] - page number after links to other entries (filled in by the PDF printer)
 * @param {string} [options.refPageFormat='p. {page}']
 * @param {boolean} [options.singlePage=false] - only the page of the first entry
 * @param {AbortSignal} [options.signal]
 * @param {(fraction: number) => void} [options.onProgress] - 0..1 of the pages
 * @returns {Promise<{doc: string|null, msg: string|null}>}
 */
export async function buildPrintDocument(project, theme = null, {
  pageSize = 'A4', landscape = false, margins = { top: 20, right: 15, bottom: 20, left: 15 },
  toc = true, tocTitle = 'Contents', tocPages = true, pageBreak = 'chapter', refPages = false, refPageFormat = 'p. {page}',
  singlePage = false, signal = null, onProgress = null,
} = {}) {
  const result = (doc, msg) => ({ doc, msg });
  const tabs = getPopulatedTabs(project ?? {});
  if (!tabs.length)
    return result(null, 'project contains no populated tabs');

  const trees = tabs.map(tab => ({ tab, tree: resolveExportTree(tab.nodes) }));
  if (singlePage) {
    const page = trees[0].tree.pages[0];
    if (page?.node !== tabs[0].nodes[0])
      return result(null, 'the entry has no page of its own');
    trees.splice(0, trees.length, { tab: tabs[0], tree: { nav: [], pages: [page] } });
  }

  const resolvedTheme = theme ?? ResolveProjectTheme(project);
  const yieldToUI = createBuildYielder(signal);
  const pageCount = trees.reduce((sum, { tree }) => sum + tree.pages.length, 0);
  const chapterStarts = new Set(trees.flatMap(({ tree }) => tree.nav.map(_firstNavPageId)));
  const pageDepths = new Map();
  trees.forEach(({ tree }) => _collectPageDepths(tree.nav, 0, pageDepths));
  const entries = [];
  for (const { tree } of trees) {
    for (const page of tree.pages) {
      await yieldToUI();
      const sections = await buildPageSections(page, resolvedTheme, project, project.session.codeBlockCache);
      const body = _levelHeadings(_markShortCodeBlocks(sections), pageDepths.get(page.node.id) ?? 0);
      const breaks = pageBreak === 'entry' || (pageBreak === 'chapter' && chapterStarts.has(page.node.id));
      const classes = `print-entry${breaks && entries.length > 0 ? ' print-entry--break' : ''}${breaks ? ' print-entry--chapter' : ''}`;
      entries.push(`<article class="${classes}" data-node-id="${page.node.id}">${body}</article>`);
      onProgress?.(entries.length / pageCount);
    }
  }
  signal?.throwIfAborted();
  cleanupCodeBlockCache(project.session.codeBlockCache);

  const tocHtml = toc && entries.length > 1 ? _buildPrintToc(trees, tocTitle, tocPages) : '';
  // ::: sections are printed open
  let content = (tocHtml + entries.join('\n')).replace(/<details class="doc-section"(?! open)/g, '<details class="doc-section" open');
  if (refPages)
    content = _addRefPages(content, refPageFormat);

  return result(`<!-- Generated with ${APP_NAME} v${APP_VERSION} -->
  <!DOCTYPE html>
  <html lang="en" class="print-doc">
  <head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHTML(project.name ?? '')}</title>
  <link rel="stylesheet" href="${getCachedThemeStyleUrl(resolvedTheme)}">
  ${buildLanguageCssForProject(project, resolvedTheme, 'url')}
  <link rel="stylesheet" href="${_getPageStyleUrl(buildPrintPageCss({ pageSize, landscape, margins }))}">
  ${buildEmbedStyleLink(content)}
  </head>
  <body class="print-root">
    <div class="print-content">
    ${content}
    </div>
  </body>
  </html>`, null);
}

/** @page rule and the page variables of the print layout (Print.css). */
export function buildPrintPageCss({ pageSize = 'A4', landscape = false, margins }) {
  const [short, long] = PRINT_PAGE_SIZES[pageSize] ?? PRINT_PAGE_SIZES.A4;
  const width = landscape ? long : short;
  const { top, right, bottom, left } = margins;
  return `:root {
  --print-page-width: ${width}mm;
  --print-margin-top: ${top}mm;
  --print-margin-right: ${right}mm;
  --print-margin-bottom: ${bottom}mm;
  --print-margin-left: ${left}mm;
}
@page {
  size: ${pageSize} ${landscape ? 'landscape' : 'portrait'};
  margin: ${top}mm ${right}mm ${bottom}mm ${left}mm;
}`;
}

function _getPageStyleUrl(css) {
  if (_pageStyleUrl)
    URL.revokeObjectURL(_pageStyleUrl);
  _pageStyleUrl = URL.createObjectURL(new Blob([css], { type: MIME_TYPE.css }));
  return _pageStyleUrl;
}

/** Id of the first page in a nav item (itself or below), null if none. */
function _firstNavPageId(item) {
  if (item.kind === 'page')
    return item.node.id;
  for (const child of item.children ?? []) {
    const id = _firstNavPageId(child);
    if (id)
      return id;
  }
  return null;
}

/** Depth of every page among pages (folders don't count): the level of its headings in the PDF bookmarks. */
function _collectPageDepths(nav, depth, out) {
  for (const item of nav) {
    const isPage = item.kind === 'page';
    if (isPage)
      out.set(item.node.id, depth);
    _collectPageDepths(item.children ?? [], isPage ? depth + 1 : depth, out);
  }
}

/** Headings of a nested entry one level deeper per depth for the PDF bookmarks (aria-level, the look stays). */
function _levelHeadings(html, depth) {
  if (!depth)
    return html;
  return html.replace(/<h([1-6])(?=[\s>])/g, (match, level) => `<h${level} aria-level="${Math.min(6, Number(level) + depth)}"`);
}

// code blocks up to this many lines are not split across pages
const PRINT_KEEP_CODE_LINES = 20;

function _markShortCodeBlocks(html) {
  return html.replace(/<div class="code-block-wrapper([^"]*)"([\s\S]*?<\/pre>)/g, (match, classes, rest) => {
    const lines = (rest.match(/\n/g)?.length ?? 0) + 1;
    return lines > PRINT_KEEP_CODE_LINES ? match : `<div class="code-block-wrapper${classes} print-keep"${rest}`;
  });
}

/** Placeholder after every link to an entry: the PDF printer puts the page in (hidden until then, keeps the space). */
function _addRefPages(html, format) {
  const placeholder = escapeHTML(format.replace('{page}', '000'));
  return html.replace(/(<a class="doc-ref" href="#([^"]+)" data-ref-node[\s\S]*?<\/a>)/g, (match, link, nodeId) =>
    `${link}<span class="print-ref-page print-ref-page--pending" data-page-for="${nodeId}" data-format="${escapeHTML(format)}"> (${placeholder})</span>`);
}

function _hasPrintPage(nav) {
  return (nav ?? []).some(item => item.kind === 'page' || _hasPrintPage(item.children));
}

/** Pages and folders of all tabs; tab names as groups when there are several. */
function _buildPrintToc(trees, title, withPages) {
  const items = [];
  const walk = (nav, depth) => {
    for (const item of nav) {
      const name = escapeHTML(item.node.name);
      const level = Math.min(depth, MAX_INDENT_DEPTH);
      if (item.kind === 'page') {
        items.push(`<li class="print-toc__item" data-depth="${level}"><a href="#${item.node.id}">${name}</a>`
          + `<span class="print-toc__dots"></span><span class="print-toc__page" data-page-for="${item.node.id}"></span></li>`);
      } else if (_hasPrintPage(item.children)) {
        items.push(`<li class="print-toc__item" data-depth="${level}"><span class="print-toc__label">${name}</span></li>`);
      }
      walk(item.children ?? [], depth + 1);
    }
  };
  for (const { tab, tree } of trees) {
    if (trees.length > 1)
      items.push(`<li class="print-toc__group">${escapeHTML(tab.name)}</li>`);
    walk(tree.nav, 0);
  }
  return `<nav class="print-toc${withPages ? '' : ' print-toc--no-pages'}">
    <h1 class="print-toc__title">${escapeHTML(title)}</h1>
    <ul class="print-toc__list">${items.join('')}</ul>
  </nav>`;
}

export function assembleDocument(parts) {
  return `<!-- Generated with ${APP_NAME} v${APP_VERSION} -->
  <!DOCTYPE html>
  <html lang="en">
  <head>
  ${parts.head}
  </head>
  <body>
  <div class="document${parts.documentClass ?? ''}" id="docRoot">
    ${parts.header ?? ''}
    <div class="nav-backdrop" id="navBackdrop"></div>
    <div class="layout">
      <div class="content-col">
        ${parts.tabNav}
        <div class="content-row">
          ${parts.sidebar}
          ${parts.dynamicArea}
        </div>
      </div>
    </div>
  </div> 
  ${parts.script ? parts.script : ''}
  </body>
  </html>`;
}
