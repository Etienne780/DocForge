import { exportWithSaveDialog } from '@core/Platform.js';
import { zipSync, strToU8 } from 'fflate';
import { exportProjectAsFolder as writeProjectFolder, uniqueSlug } from '@core/DocumentManager.js';
import { cleanExportProject, wrapStoredProject } from '@data/ProjectManager.js';
import { ResolveProjectTheme } from '@data/DocThemeManager.js';
import { filterProjectByTags, collectTagIssues } from '@data/TagManager.js';
import { resolveExportTree } from '@data/NodeTypes.js';
import {
  getLinkStatus, findLinkBySlug, findLinkUsagesInContent, findAnchorsInContent, findNodeInProject, getLinkAnchorElementId,
  getLinksLostByFilter,
} from '@data/LinkManager.js';
import { normalizeFileName, escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import {
  buildDocument,
  buildPageDocument,
  getCachedPageScriptContent,
  buildLanguageCssForProject,
  getCachedThemeStyleContent,
  getCachedThemeScriptContent,
  getPopulatedTabs,
} from '@core/htmlBuilder/HtmlBuilder.js';

// ─── Public API ───────────────────────────────────────────────────────────────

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
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function exportProjectAsFolder(project, folderName = null) {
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
  const ok = await writeProjectFolder(project, targetPath);

  return {
    success: ok,
    message: ok ? t('common.export.exportedTo', { path: targetPath }) : t('common.export.folderFailed'),
  };
}

/**
 * Converts a project into a JSON export string.
 *
 * This function:
 * - cleans the project
 * - optionally includes linked docTheme
 * - serializes everything into formatted JSON
 *
 * @param {Object} project - The project to export
 * @returns {string} JSON export string
 */
export function exportProjectAsJSON(project) {
  return JSON.stringify(wrapStoredProject(cleanExportProject(project)), null, 2);
}

/**
 * @typedef {Object} ExportUnit - one file of an HTML export
 * @property {string} path - in the ZIP, e.g. "Guide.html" or "Guide/Install.html"
 * @property {Object} project - the part of the project in this file
 * @property {boolean} singlePage - only the page of its entry (buildPageDocument), else a full document
 */

/**
 * Splits the export into its files: 'single' one document, 'perTab' one document per tab,
 * 'perEntry' the page of every entry (folders have none, merged children are in their parent's page).
 * The project of every unit gets `exportLinks(link)` for the markdown parser: links to other
 * files become relative links, links to entries that aren't exported plain text.
 * @param {Object} project - prepared (prepareExportProject)
 * @param {Object} [options]
 * @param {'single'|'perTab'|'perEntry'} [options.split]
 * @param {boolean} [options.singlePage]
 * @param {Object} [options.sourceProject] - before prepareExportProject: tells removed targets from broken links
 * @returns {ExportUnit[]} in the order of the project
 */
export function getExportUnits(project, { split = 'single', singlePage = false, sourceProject = project } = {}) {
  const tabs = getPopulatedTabs(project);
  if (!tabs.length)
    return [];

  const units = _splitUnits(project, tabs, split, singlePage);
  const targets = _getLinkTargets(units, tabs);
  for (const unit of units)
    unit.project = { ...unit.project, exportLinks: link => _resolveExportLink(link, unit.path, targets, sourceProject) };
  return units;
}

function _splitUnits(project, tabs, split, singlePage) {
  if (split === 'single' || singlePage)
    return [{ path: `${uniqueSlug(project.name, new Set())}.html`, project, singlePage }];

  const usedTabNames = new Set();
  if (split === 'perTab')
    return tabs.map(tab => ({ path: `${uniqueSlug(tab.name, usedTabNames)}.html`, project: { ...project, tabs: [tab] }, singlePage: false }));

  return tabs.flatMap(tab => {
    const folder = uniqueSlug(tab.name, usedTabNames);
    const usedNames = new Set();
    return resolveExportTree(tab.nodes).pages.map(page => ({
      path: `${folder}/${uniqueSlug(page.node.name, usedNames)}.html`,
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
 * @returns {null|{ missing: true }|{ broken: string }|{ href: string, file: string, hash: string, title: string }}
 *   null: target in the same file (normal link)
 */
function _resolveExportLink(link, fromPath, targets, sourceProject) {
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
 * @returns {string[]}
 */
export function getExportWarnings(sourceProject, project, { tags = null, scope = null, units = null } = {}) {
  const tagWarnings = tags === null ? [] : _getTagWarnings(applyExportScope(sourceProject, scope), project);
  if (units)
    return [...tagWarnings, ...getExportLinkWarnings(units)];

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
 *
 * @returns {{ success: boolean, message: string }}
 */
export async function exportProjectAsHTML(project, fileName = null, { singlePage = false, split = 'single', includeIndex = false, sourceProject = project } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };

  const theme = ResolveProjectTheme(project);
  if (!theme)
    return { success: false, message: t('common.export.noTheme') };

  const units = getExportUnits(project, { split, singlePage, sourceProject });
  if (!units.length)
    return { success: false, message: t('common.export.failed', { message: 'nothing to export' }) };

  const files = [];
  for (const unit of units) {
    const result = await buildExportUnitHtml(unit, theme);
    if (!result.html)
      return { success: false, message: t('common.export.failed', { message: result.msg }) };
    files.push({ path: unit.path, html: result.html });
  }

  const safeName = normalizeFileName(fileName ?? project.name);

  if (files.length === 1) {
    const ok = await exportWithSaveDialog(files[0].html, safeName, '.html', 'text/html');
    return { success: ok, message: ok ? t('common.export.htmlExported') : 'UserAbort' };
  }

  if (includeIndex)
    files.unshift({ path: 'index.html', html: _buildIndexHtml(project, files, theme) });

  const zip = zipSync(Object.fromEntries(files.map(file => [file.path, strToU8(file.html)])));
  const ok = await exportWithSaveDialog(zip, safeName, '.zip', 'application/zip');
  return { success: ok, message: ok ? t('common.export.zipExported', { count: files.length }) : 'UserAbort' };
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
 * @returns {string}        - HTML with embedded CSS
 */
function _inlineBlobStylesheets(html, project, theme) {
  const cssContent = getCachedThemeStyleContent(theme);
  const langCss = buildLanguageCssForProject(project, theme, 'data');
  const combinedCss = (cssContent + '\n' + langCss).trim();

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