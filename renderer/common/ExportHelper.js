import { isPlatformWeb } from '@core/Platform.js';
import { pickSaveTarget } from '@core/PlatformFiles.js';
import { zipSync, strToU8 } from 'fflate';
import { exportProjectAsFolder as writeProjectFolder, uniqueSlug, buildProjectFile } from '@core/DocumentManager.js';
import { cleanExportProject, wrapStoredProject } from '@data/ProjectManager.js';
import { ResolveProjectTheme } from '@data/DocThemeManager.js';
import { filterProjectByTags, collectTagIssues } from '@data/TagManager.js';
import { resolveExportTree } from '@data/NodeTypes.js';
import {
  getLinkStatus, findLinkBySlug, findLinkUsagesInContent, findAnchorsInContent, findNodeInProject, getLinkAnchorElementId,
  getLinksLostByFilter,
} from '@data/LinkManager.js';
import { normalizeFileName, escapeHTML, setIframeContent } from '@common/Common.js';
import { FILE_EXTENSION_PROJECT } from '@core/AppMeta.js';
import { t } from '@core/i18n/I18n.js';
import {
  buildDocument,
  buildPageDocument,
  buildPrintDocument,
  buildPrintPageCss,
  getCachedPageScriptContent,
  buildLanguageCssForProject,
  getCachedThemeStyleContent,
  getCachedThemeScriptContent,
  getPopulatedTabs,
} from '@core/htmlBuilder/HtmlBuilder.js';
import { MIME_TYPE } from '@core/MimeTypes.js';
import { buildEmbedCss } from '@core/markdownParser/MarkdownParser.js';
import { findAssetLinks, findPlainAssetLinks, findAssetByName, getAssetBlob, getAssetPath } from '@data/AssetManager.js';
import { getAssetCache } from '@data/AssetCache.js';

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * @typedef {Object} ExportJob - the export running in the background (@core/ExportProgress.js)
 * @property {AbortSignal|null} signal
 * @property {(fraction: number) => void} report - 0..1
 */

/**
 * `begin` option of the exports: called once the target is chosen (the dialog can close), the rest runs as
 * this job. Cancelling it ends the export with success false and the message of common.export.cancelled.
 * @typedef {() => ExportJob} ExportBegin
 */
const NO_JOB = Object.freeze({ signal: null, report() {} });

/** Runs the part after `begin`; an abort becomes the "cancelled" result. */
async function _runJob(begin, run) {
  const job = begin?.() ?? NO_JOB;
  try {
    return await run(job);
  } catch (error) {
    if (error?.name === 'AbortError')
      return { success: false, message: t('common.export.cancelled') };
    return { success: false, message: t('common.export.failed', { message: error?.message ?? String(error) }) };
  }
}

/**
 * @typedef {Object} ExportScope
 * @property {'project'|'tab'|'entry'} mode
 * @property {string[]} [excludedTabIds] - mode project
 * @property {string} [tabId] - mode tab / entry
 * @property {string} [nodeId] - mode entry, with its children
 */

/**
 * The project as it is exported: filtered by tags, then cut to the scope.
 * @param {Object} project
 * @param {{ tags?: string[]|null, scope?: ExportScope|null }} [options] - tags null: unfiltered
 * @returns {Object} a copy (or the project itself without tags and scope)
 */
export function prepareExportProject(project, { tags = null, scope = null } = {}) {
  return applyExportScope(filterProjectByTags(project, tags), scope);
}

/**
 * @param {Object} project
 * @param {ExportScope|null} scope - null: everything
 * @returns {Object}
 */
export function applyExportScope(project, scope) {
  if (!project || !scope)
    return project;

  const tabs = project.tabs ?? [];
  switch (scope.mode) {
  case 'tab':
    return { ...project, tabs: tabs.filter(tab => tab.id === scope.tabId) };
  case 'entry': {
    const tab = tabs.find(tab => tab.id === scope.tabId);
    const node = tab ? _findNode(tab.nodes, scope.nodeId) : null;
    return { ...project, tabs: node ? [{ ...tab, nodes: [node] }] : [] };
  }
  default: {
    const excluded = new Set(scope.excludedTabIds ?? []);
    return excluded.size ? { ...project, tabs: tabs.filter(tab => !excluded.has(tab.id)) } : project;
  }
  }
}

function _findNode(nodes, nodeId) {
  for (const node of nodes ?? []) {
    if (node.id === nodeId)
      return node;
    const found = _findNode(node.children, nodeId);
    if (found)
      return found;
  }
  return null;
}

/**
 * Exports the project as a browsable folder structure (same layout used for
 * live folder-kind projects). Prompts for a parent directory; the project
 * itself is written into `<chosen path>/<project name>`.
 *
 * @param {Object} project
 * @param {string|null} [folderName]
 * @param {{ begin?: ExportBegin }} [options] - begin: after the folder dialog
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function exportProjectAsFolder(project, folderName = null, { begin = null } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };

  const { canceled, filePaths } = await window.electronAPI.openDialog({
    type: 'folder',
    title: t('common.export.chooseLocation'),
    buttonLabel: t('common.export.exportHere'),
  });

  if (canceled || !filePaths?.length)
    return { success: false, message: 'UserAbort' };

  const targetPath = await window.electronAPI.joinPath(filePaths[0], normalizeFileName(folderName ?? project.name));
  return _runJob(begin, async job => {
    const ok = await writeProjectFolder(project, targetPath);
    job.report(1);
    return {
      success: ok,
      message: ok ? t('common.export.exportedTo', { path: targetPath }) : t('common.export.folderFailed'),
    };
  });
}

/**
 * Saves a copy of the project as a .dfproj file with its assets (see @core/ProjectArchive.js).
 * @param {Object} project
 * @param {string|null} fileName
 * @param {{ begin?: ExportBegin }} [options]
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function exportProjectAsFile(project, fileName = null, { begin = null } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };
  const target = await pickSaveTarget(normalizeFileName(fileName ?? project.name), FILE_EXTENSION_PROJECT, MIME_TYPE.zip);
  if (!target)
    return { success: false, message: 'UserAbort' };

  return _runJob(begin, async job => {
    const ok = await target.write(await buildProjectFile(project, wrapStoredProject(cleanExportProject(project))));
    job.report(1);
    return { success: ok, message: ok ? t('exportModals.project.exported', { name: project.name }) : t('common.export.failed', { message: '' }) };
  });
}

/**
 * @typedef {Object} ExportUnit - one file of an HTML / PDF export
 * @property {string} path - in the ZIP, e.g. "Guide.html" or "Guide/Install.pdf"
 * @property {Object} project - the part of the project in this file
 * @property {boolean} singlePage - only the page of its entry (buildPageDocument), else a full document
 */

/**
 * Splits the export into its files: 'single' one document, 'perTab' one document per tab,
 * 'perEntry' the page of every entry (folders have none, merged children are in their parent's page).
 * The project of every unit gets `exportLinks(link)` for the markdown parser: links to other
 * files become relative links (PDF: text with the file name), links to entries that aren't exported plain text.
 * @param {Object} project - prepared (prepareExportProject)
 * @param {Object} [options]
 * @param {'single'|'perTab'|'perEntry'} [options.split]
 * @param {boolean} [options.singlePage]
 * @param {'html'|'pdf'} [options.extension]
 * @param {Object} [options.sourceProject] - before prepareExportProject: tells removed targets from broken links
 * @returns {ExportUnit[]} in the order of the project
 */
export function getExportUnits(project, { split = 'single', singlePage = false, extension = 'html', sourceProject = project } = {}) {
  const tabs = getPopulatedTabs(project);
  if (!tabs.length)
    return [];

  const units = _splitUnits(project, tabs, split, singlePage, extension);
  const targets = _getLinkTargets(units, tabs);
  const isPdf = extension === 'pdf';
  for (const unit of units)
    unit.project = { ...unit.project, exportLinks: link => _resolveExportLink(link, unit.path, targets, sourceProject, isPdf) };
  return units;
}

function _splitUnits(project, tabs, split, singlePage, extension) {
  if (split === 'single' || singlePage)
    return [{ path: `${uniqueSlug(project.name, new Set())}.${extension}`, project, singlePage }];

  const usedTabNames = new Set();
  if (split === 'perTab')
    return tabs.map(tab => ({ path: `${uniqueSlug(tab.name, usedTabNames)}.${extension}`, project: { ...project, tabs: [tab] }, singlePage: false }));

  return tabs.flatMap(tab => {
    const folder = uniqueSlug(tab.name, usedTabNames);
    const usedNames = new Set();
    return resolveExportTree(tab.nodes).pages.map(page => ({
      path: `${folder}/${uniqueSlug(page.node.name, usedNames)}.${extension}`,
      project: { ...project, tabs: [{ ...tab, nodes: [page.node] }] },
      singlePage: true,
    }));
  });
}

/** Nodes whose content a unit shows (pages and their sections, no folders). */
function _getUnitNodes(unit) {
  const tabs = unit.singlePage ? unit.project.tabs.slice(0, 1) : unit.project.tabs;
  return tabs.flatMap(tab => {
    const pages = resolveExportTree(tab.nodes).pages;
    return (unit.singlePage ? pages.slice(0, 1) : pages)
      .flatMap(page => page.sections.filter(section => section.showContent).map(section => section.node));
  });
}

/**
 * @returns {Map<string, { path: string, node: Object }>} node id -> file that shows it and the exported
 *   node (folders: the file of their first page)
 */
function _getLinkTargets(units, tabs) {
  const targets = new Map();
  for (const unit of units) {
    for (const node of _getUnitNodes(unit))
      targets.set(node.id, { path: unit.path, node });
  }
  for (const tab of tabs) {
    const tree = resolveExportTree(tab.nodes);
    for (const [nodeId, alias] of Object.entries(tree.aliases)) {
      if (!targets.has(nodeId) && targets.has(alias.pageId))
        targets.set(nodeId, { path: targets.get(alias.pageId).path, node: null });
    }
  }
  return targets;
}

/**
 * @returns {null|{ missing: true }|{ broken: string }|{ fileNote: string }|{ href: string, file: string, hash: string, title: string }}
 *   null: target in the same file (normal link); fileNote: PDF, target in another file
 */
function _resolveExportLink(link, fromPath, targets, sourceProject, isPdf = false) {
  const status = getLinkStatus(sourceProject, link);
  if (!status.ok)
    return { broken: status.reason };

  const { nodeId, anchor } = link.target;
  const target = targets.get(nodeId);
  // anchor filtered out by tags
  if (!target || (anchor && !findAnchorsInContent(target.node?.content).includes(anchor)))
    return { missing: true };
  const path = target.path;
  if (path === fromPath)
    return null;
  if (isPdf)
    return { fileNote: path };

  const hash = anchor ? getLinkAnchorElementId(nodeId, anchor) : nodeId;
  const name = findNodeInProject(sourceProject, nodeId)?.node.name ?? '';
  return {
    href: `${_relativePath(fromPath, path)}#${encodeURIComponent(hash)}`,
    file: path,
    hash,
    title: anchor ? `${name} #${anchor}` : name,
  };
}

/** 'A/x.html' -> 'B/y.html' gives '../B/y.html', segments URL-encoded. */
function _relativePath(fromPath, toPath) {
  const from = fromPath.split('/').slice(0, -1);
  const to = toPath.split('/');
  while (from.length && from[0] === to[0] && to.length > 1) {
    from.shift();
    to.shift();
  }
  return '../'.repeat(from.length) + to.map(encodeURIComponent).join('/');
}

/**
 * Links whose target isn't exported (they become plain text).
 * @param {ExportUnit[]} units - getExportUnits
 * @returns {string[]} one message per entry and link
 */
export function getExportLinkWarnings(units) {
  return _getLinkWarnings(units.map(unit => ({
    nodes: _getUnitNodes(unit),
    project: unit.project,
    isLost: link => Boolean(unit.project.exportLinks(link)?.missing),
  })));
}

/**
 * Normal links to assets in a PDF: they can't be clicked, the file name is shown.
 * @param {ExportUnit[]} units
 * @returns {string[]} one message per entry and file
 */
function _getPdfAssetLinkWarnings(units) {
  const warnings = new Map();
  for (const unit of units) {
    for (const node of _getUnitNodes(unit)) {
      for (const name of findPlainAssetLinks(node.content)) {
        const key = `${node.id}|${name.toLowerCase()}`;
        if (!warnings.has(key) && findAssetByName(unit.project, name))
          warnings.set(key, t('common.export.assetLinkInPdf', { file: name, entry: node.name }));
      }
    }
  }
  return [...warnings.values()];
}

function _getLinkWarnings(parts) {
  const warnings = new Map();
  for (const { nodes, project, isLost } of parts) {
    for (const node of nodes) {
      for (const { slug } of findLinkUsagesInContent(node.content)) {
        const link = findLinkBySlug(project, slug);
        const key = `${node.id}|${link?.id}`;
        if (!link || warnings.has(key) || !isLost(link))
          continue;
        warnings.set(key, t('common.export.linkNotExported', { link: link.name, entry: node.name }));
      }
    }
  }
  return [...warnings.values()];
}

/**
 * Everything to know before exporting: tag problems (only with a tag filter) and links whose
 * target isn't exported.
 * @param {Object} sourceProject
 * @param {Object} project - prepared (prepareExportProject)
 * @param {{ tags?: string[]|null, scope?: ExportScope|null, units?: ExportUnit[]|null }} [options] - as for
 *   prepareExportProject; units: HTML, else the links of the project (JSON / folder, removeLinksLostByFilter)
 * @param {boolean} [options.pdf] - with units: also the links to assets (not clickable in a PDF)
 * @returns {string[]}
 */
export function getExportWarnings(sourceProject, project, { tags = null, scope = null, units = null, pdf = false } = {}) {
  const tagWarnings = tags === null ? [] : _getTagWarnings(applyExportScope(sourceProject, scope), project);
  if (units)
    return [...tagWarnings, ...getExportLinkWarnings(units), ...(pdf ? _getPdfAssetLinkWarnings(units) : [])];

  const lost = new Set(getLinksLostByFilter(project, sourceProject));
  const nodes = (project.tabs ?? []).flatMap(tab => _flatten(tab.nodes));
  return [...tagWarnings, ..._getLinkWarnings([{ nodes, project, isLost: link => lost.has(link) }])];
}

/** Problems of the exported entries, and of entries left out because of their own expression. */
function _getTagWarnings(scopedSource, project) {
  const exported = new Set((project.tabs ?? []).flatMap(tab => _flatten(tab.nodes).map(node => node.id)));
  return collectTagIssues(scopedSource)
    .filter(issue => exported.has(issue.node.id) || issue.line === null)
    .map(({ node, line, message }) => (line === null
      ? t('common.export.tagIssueEntry', { entry: node.name, issue: message })
      : t('common.export.tagIssueLine', { entry: node.name, line, issue: message })));
}

function _flatten(nodes) {
  return (nodes ?? []).flatMap(node => [node, ..._flatten(node.children)]);
}

/**
 * Builds one file of the export as standalone HTML (CSS and script inlined).
 * @param {ExportUnit} unit
 * @param {Object} theme
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ html: string|null, msg: string|null }>}
 */
export async function buildExportUnitHtml(unit, theme, { signal = null } = {}) {
  const { project, singlePage } = unit;
  project.exportAssets ??= await createExportAssets(await loadExportAssets(project, { signal }), 'data', unit.path);
  const result = singlePage
    ? await buildPageDocument(project, theme, { signal })
    : await buildDocument(project, theme, { signal });
  if (!result.doc)
    return { html: null, msg: result.msg };

  // same tabs as buildDocument, so the fresh script built there is reused
  const script = singlePage
    ? getCachedPageScriptContent().data
    : getCachedThemeScriptContent(getPopulatedTabs(project), project).data;

  const html = _inlineBlobScripts(_inlineBlobStylesheets(result.doc, project, theme), script);
  return { html, msg: null };
}

/**
 * Builds one file of a PDF export: the print layout (buildPrintDocument), standalone (CSS inlined).
 * @param {ExportUnit} unit
 * @param {Object} theme
 * @param {Object} print - options of buildPrintDocument
 * @param {Object} [options]
 * @param {AbortSignal|null} [options.signal]
 * @param {Map<string, string>|null} [options.layoutCache] - built layouts by unit + layout options; paper size and
 *   margins are only in the page CSS, so a change of them reuses the layout. The caller clears it when the content changes.
 * @returns {Promise<{ html: string|null, msg: string|null }>}
 */
export async function buildExportUnitPrintHtml(unit, theme, print, { signal = null, layoutCache = null } = {}) {
  print = { refPageFormat: t('common.export.refPage', { page: '{page}' }), ...print };
  // printed in another window: the bytes go into the document
  unit.project.exportAssets ??= await createExportAssets(await loadExportAssets(unit.project, { signal }), 'data', unit.path, { links: false });
  const key = JSON.stringify([unit.path, unit.singlePage, print.toc, print.tocTitle, print.tocPages, print.pageBreak, print.refPages]);
  let doc = layoutCache?.get(key);
  if (doc) {
    print.onProgress?.(1);
  } else {
    const result = await buildPrintDocument(unit.project, theme, { ...print, singlePage: unit.singlePage, signal });
    signal?.throwIfAborted();
    if (!result.doc)
      return { html: null, msg: result.msg };
    doc = result.doc;
    layoutCache?.set(key, doc);
  }
  const html = _inlineBlobStylesheets(doc, unit.project, theme, buildPrintPageCss(print));
  return { html, msg: null };
}

/**
 * Builds one PDF file of an export (desktop only): print layout, then printToPDF in the main process.
 * Progress: 30 % building the layout, 70 % printing.
 * @param {ExportUnit} unit
 * @param {Object} theme
 * @param {Object} options
 * @param {import('@data/ExportProfileManager.js').ExportProfileOptions} options.pdf
 * @param {string} [options.tocTitle]
 * @param {string|null} [options.headerText] - null: no header
 * @param {AbortSignal|null} [options.signal]
 * @param {(fraction: number) => void} [options.onProgress]
 * @param {(data: Uint8Array) => void} [options.onFirstPass] - the PDF before the TOC page numbers (preview)
 * @param {Map<string, string>|null} [options.layoutCache] - see buildExportUnitPrintHtml
 * @returns {Promise<{ data: Uint8Array|null, msg: string|null }>}
 */
export async function buildExportUnitPdf(unit, theme, {
  pdf, tocTitle, headerText = null, signal = null, onProgress = () => {}, onFirstPass = null, layoutCache = null,
}) {
  const result = await buildExportUnitPrintHtml(unit, theme, {
    ...pdf, tocTitle, tocPages: true, onProgress: fraction => onProgress(0.3 * fraction),
  }, { signal, layoutCache });
  if (!result.html)
    return { data: null, msg: result.msg };

  const progressId = `${Date.now()}-${Math.random()}`;
  const unsubscribe = window.electronAPI.onPdfProgress(({ id, fraction, firstPass }) => {
    if (id !== progressId)
      return;
    onProgress(0.3 + 0.7 * fraction);
    if (firstPass)
      onFirstPass?.(firstPass);
  });
  const cancel = () => window.electronAPI.cancelPdf(progressId);
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const data = await window.electronAPI.printToPDF(result.html, {
      pageSize: pdf.pageSize,
      landscape: pdf.landscape,
      margins: pdf.margins,
      printBackground: pdf.printBackground,
      headerText,
      footer: pdf.footer,
      tocPages: Boolean(pdf.toc),
      refPages: Boolean(pdf.refPages),
      bookmarks: pdf.bookmarks !== false,
      sendFirstPass: Boolean(onFirstPass),
      progressId,
    });
    signal?.throwIfAborted();
    return { data, msg: null };
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    unsubscribe();
  }
}

/**
 * Generates and saves a PDF export. Desktop: one .pdf per unit (main process, printToPDF), several
 * in a .zip. Web: only one file, through the print dialog of the browser.
 *
 * @param {object} project - prepared (prepareExportProject)
 * @param {string|null} fileName
 * @param {Object} [options]
 * @param {boolean} [options.singlePage]
 * @param {'single'|'perTab'|'perEntry'} [options.split] - web: only 'single'
 * @param {Object} [options.sourceProject] - see getExportUnits
 * @param {import('@data/ExportProfileManager.js').ExportProfileOptions} [options.pdf]
 * @param {string} [options.tocTitle]
 * @param {ExportBegin} [options.begin] - after the save dialog
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function exportProjectAsPDF(project, fileName = null, { singlePage = false, split = 'single', sourceProject = project, pdf = {}, tocTitle, begin = null } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };

  const theme = ResolveProjectTheme(project);
  if (!theme)
    return { success: false, message: t('common.export.noTheme') };

  const web = isPlatformWeb();
  const units = getExportUnits(project, { split: web ? 'single' : split, singlePage, extension: 'pdf', sourceProject });
  if (!units.length)
    return { success: false, message: t('common.export.failed', { message: 'nothing to export' }) };

  // the browser print has no page numbers
  const print = { ...pdf, tocTitle, tocPages: !web, refPages: !web && pdf.refPages };
  if (web) {
    return _runJob(begin, async job => {
      await preloadExportAssets(units[0].project, { signal: job.signal });
      // images from the cache, links to assets name the file (as in the desktop PDF)
      const cache = getAssetCache(units[0].project);
      units[0].project.exportAssets ??= {
        getUrl: id => cache.getUrl(id), load: id => cache.load(id), isMissing: id => cache.isMissing(id), getLink: () => null,
      };
      const result = await buildPrintDocument(units[0].project, theme, {
        ...print, singlePage: units[0].singlePage, signal: job.signal, onProgress: job.report,
      });
      if (!result.doc)
        return { success: false, message: t('common.export.failed', { message: result.msg }) };
      await _printInBrowser(result.doc);
      return { success: true, message: t('common.export.printDialogOpened') };
    });
  }

  const several = units.length > 1;
  const target = await pickSaveTarget(normalizeFileName(fileName ?? project.name), several ? '.zip' : '.pdf', several ? MIME_TYPE.zip : MIME_TYPE.pdf);
  if (!target)
    return { success: false, message: 'UserAbort' };

  return _runJob(begin, async job => {
    const share = 1 / units.length;
    const files = [];
    for (const [index, unit] of units.entries()) {
      const result = await buildExportUnitPdf(unit, theme, {
        pdf, tocTitle,
        headerText: pdf.header ? project.name ?? '' : null,
        signal: job.signal,
        onProgress: fraction => job.report(share * (index + fraction)),
      });
      if (!result.data)
        return { success: false, message: t('common.export.failed', { message: result.msg }) };
      files.push({ path: unit.path, data: result.data });
    }

    if (!several) {
      const ok = await target.write(files[0].data);
      return { success: ok, message: ok ? t('common.export.pdfExported') : t('common.export.failed', { message: '' }) };
    }
    const zip = zipSync(Object.fromEntries(files.map(file => [file.path, file.data])));
    const ok = await target.write(zip);
    return { success: ok, message: ok ? t('common.export.zipExported', { count: files.length }) : t('common.export.failed', { message: '' }) };
  });
}

/** Opens the print dialog of the browser for a document (hidden iframe). */
function _printInBrowser(html) {
  return new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.className = 'print-frame';
    frame.setAttribute('aria-hidden', 'true');
    frame.addEventListener('load', () => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      // print() blocks until the dialog closes in most browsers
      setTimeout(() => frame.remove(), 1000);
      resolve();
    }, { once: true });
    document.body.append(frame);
    setIframeContent(frame, html);
  });
}

/**
 * Generates and saves a standalone HTML export: one .html file, or a .zip when the
 * export is split into several files.
 *
 * @param {object}      project - prepared (prepareExportProject)
 * @param {string|null} fileName
 * @param {Object} [options]
 * @param {boolean} [options.singlePage] - only the page of the first entry (buildPageDocument)
 * @param {'single'|'perTab'|'perEntry'} [options.split]
 * @param {boolean} [options.includeIndex] - index.html with links to all files (only in a ZIP)
 * @param {Object} [options.sourceProject] - see getExportUnits
 * @param {ExportBegin} [options.begin] - after the save dialog
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function exportProjectAsHTML(project, fileName = null, { singlePage = false, split = 'single', includeIndex = false, sourceProject = project, begin = null } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };

  const theme = ResolveProjectTheme(project);
  if (!theme)
    return { success: false, message: t('common.export.noTheme') };

  const units = getExportUnits(project, { split, singlePage, sourceProject });
  if (!units.length)
    return { success: false, message: t('common.export.failed', { message: 'nothing to export' }) };

  const several = units.length > 1;
  const target = await pickSaveTarget(normalizeFileName(fileName ?? project.name), several ? '.zip' : '.html', several ? MIME_TYPE.zip : MIME_TYPE.html);
  if (!target)
    return { success: false, message: 'UserAbort' };

  return _runJob(begin, async job => {
    // one file: embedded; several: copied once into assets/ of the ZIP
    const assets = await loadExportAssets(project, { signal: job.signal });
    for (const unit of units)
      unit.project.exportAssets = await createExportAssets(assets, several ? 'files' : 'data', unit.path);

    const files = [];
    for (const [index, unit] of units.entries()) {
      const result = await buildExportUnitHtml(unit, theme, { signal: job.signal });
      if (!result.html)
        return { success: false, message: t('common.export.failed', { message: result.msg }) };
      files.push({ path: unit.path, html: result.html });
      job.report((index + 1) / (units.length + 1));
    }

    if (!several) {
      const ok = await target.write(files[0].html);
      return { success: ok, message: ok ? t('common.export.htmlExported') : t('common.export.failed', { message: '' }) };
    }

    if (includeIndex)
      files.unshift({ path: 'index.html', html: _buildIndexHtml(project, files, theme) });
    const entries = Object.fromEntries(files.map(file => [file.path, strToU8(file.html)]));
    for (const { asset, blob } of assets.values())
      entries[`assets/${asset.name}`] = new Uint8Array(await blob.arrayBuffer());
    const zip = zipSync(entries);
    const ok = await target.write(zip);
    return { success: ok, message: ok ? t('common.export.zipExported', { count: files.length }) : t('common.export.failed', { message: '' }) };
  });
}

/** index.html of a ZIP: links to all files, grouped by folder. */
function _buildIndexHtml(project, files, theme) {
  const groups = new Map();
  for (const file of files) {
    const slash = file.path.indexOf('/');
    const group = slash === -1 ? '' : file.path.slice(0, slash);
    const name = (slash === -1 ? file.path : file.path.slice(slash + 1)).replace(/\.html$/, '');
    if (!groups.has(group))
      groups.set(group, []);
    groups.get(group).push(`<li><a href="${escapeHTML(file.path.split('/').map(encodeURIComponent).join('/'))}">${escapeHTML(name)}</a></li>`);
  }

  const lists = [...groups].map(([group, items]) =>
    `${group ? `<h2>${escapeHTML(group)}</h2>` : ''}<ul>${items.join('')}</ul>`).join('\n');

  const css = getCachedThemeStyleContent(theme);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(project.name)}</title>
<style>${css}</style>
</head>
<body class="preview-root">
  <div class="dynamic-content preview-root main">
    <h1>${escapeHTML(project.name)}</h1>
    ${lists}
  </div>
</body>
</html>`;
}

/**
 * Replaces all blob-based stylesheet <link> tags with inline <style> tags.
 * 
 * @param {string} html     - The input HTML string
 * @param {Object} project  - The current project object
 * @param {Object} theme    - The current theme object
 * @param {string} [extraCss] - e.g. the page CSS of the print layout
 * @returns {string}        - HTML with embedded CSS
 */
function _inlineBlobStylesheets(html, project, theme, extraCss = '') {
  const cssContent = getCachedThemeStyleContent(theme);
  const langCss = buildLanguageCssForProject(project, theme, 'data');
  const combinedCss = [cssContent, langCss, buildEmbedCss(html), extraCss].join('\n').trim();

  const linkRegex = /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["'](blob:[^"']+)["'][^>]*>/gi;

  let cleanedHtml = html.replace(linkRegex, '');

  if (combinedCss) {
    cleanedHtml = cleanedHtml.replace('</head>', `<style>${combinedCss}</style></head>`);
  }

  return cleanedHtml;
}
/**
 * Replaces all blob-based <script src="blob:..."> tags with inline <script> tags.
 *
 * @param {string} html     - The input HTML string
 * @param {string} script   - JavaScript of the document
 * @returns {string}        - HTML with embedded JavaScript
 */
function _inlineBlobScripts(html, script) {
  const scriptRegex = /<script\s+[^>]*src=["'](blob:[^"']+)["'][^>]*>\s*<\/script>/gi;

  return html.replace(scriptRegex, () => `<script>${script}</script>`);
}

// ─── Assets ──────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} LoadedExportAsset
 * @property {Object} asset
 * @property {Blob} blob
 */

/** Assets the entries of a project link to. */
function _getUsedAssets(project) {
  const names = new Set();
  const walk = nodes => (nodes ?? []).forEach(node => {
    findAssetLinks(node.content).forEach(name => names.add(name.toLowerCase()));
    walk(node.children);
  });
  (project.tabs ?? []).forEach(tab => walk(tab.nodes));
  return (project.assets ?? []).filter(asset => names.has(asset.name.toLowerCase()));
}

/**
 * Bytes of the assets an export uses; missing ones are left out (their embeds show "not found").
 * @param {Object} project - export copy (shares the session of its project)
 * @param {{ signal?: AbortSignal|null }} [options]
 * @returns {Promise<Map<string, LoadedExportAsset>>} asset id -> asset + bytes
 */
export async function loadExportAssets(project, { signal = null } = {}) {
  const loaded = new Map();
  for (const asset of _getUsedAssets(project)) {
    const blob = await getAssetBlob(project, asset);
    signal?.throwIfAborted();
    if (blob)
      loaded.set(asset.id, { asset, blob });
  }
  return loaded;
}

/**
 * Loads the assets an export uses into the cache of the open project, so a document built
 * with it (preview, browser print) has all images right away.
 * @param {Object} project - export copy of the open project
 * @param {{ signal?: AbortSignal|null }} [options]
 */
export async function preloadExportAssets(project, { signal = null } = {}) {
  const cache = getAssetCache(project);
  await Promise.all(_getUsedAssets(project).map(asset => cache.load(asset.id)));
  signal?.throwIfAborted();
}

const _dataUrls = new WeakMap();

/** data: URL of a blob (cached per blob). */
function _toDataUrl(blob, mime) {
  if (!_dataUrls.has(blob)) {
    _dataUrls.set(blob, new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(mime && blob.type !== mime ? new Blob([blob], { type: mime }) : blob);
    }));
  }
  return _dataUrls.get(blob);
}

/**
 * Assets of one export file for the parser (`project.exportAssets`, AssetCache API + getLink).
 * @param {Map<string, LoadedExportAsset>} loaded
 * @param {'data'|'files'} mode - data: embedded as data URLs; files: `assets/<name>` next to the files (ZIP)
 * @param {string} path - path of the file in the export (files: depth of the links)
 * @param {{ links?: boolean }} [options] - links: cards and text excerpts link to the file (not in PDF)
 */
export async function createExportAssets(loaded, mode, path, { links = true } = {}) {
  const prefix = '../'.repeat(path.split('/').length - 1);
  const urls = new Map();
  for (const [id, { asset, blob }] of loaded)
    urls.set(id, mode === 'data' ? await _toDataUrl(blob, asset.mime) : prefix + getAssetPath(asset));

  return {
    getUrl: id => urls.get(id) ?? null,
    isMissing: id => !urls.has(id),
    load: async id => (urls.has(id) ? { url: urls.get(id), blob: loaded.get(id).blob } : null),
    getLink: id => (links && urls.has(id)
      ? { href: urls.get(id), download: mode === 'data' ? loaded.get(id).asset.name : null }
      : null),
  };
}
