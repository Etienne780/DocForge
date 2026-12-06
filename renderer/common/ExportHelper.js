import { exportWithSaveDialog } from '@core/Platform.js';
import { exportProjectAsFolder as writeProjectFolder } from '@core/DocumentManager.js';
import { cleanExportProject, wrapStoredProject } from '@data/ProjectManager.js';
import { ResolveProjectTheme } from '@data/DocThemeManager.js';
import { filterProjectByTags } from '@data/TagManager.js';
import { normalizeFileName } from '@common/Common.js';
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
 * Generates and triggers the download of a standalone HTML export
 * for the entire active project — all tabs in one self-contained file.
 *
 * @param {object}      project
 * @param {string|null} fileName
 * @param {{ singlePage?: boolean }} [options] - only the page of the first entry (buildPageDocument)
 *
 * @returns {{ success: boolean, message: string }}
 */
export async function exportProjectAsHTML(project, fileName = null, { singlePage = false } = {}) {
  if (!project)
    return { success: false, message: t('common.export.invalidProject') };

  const theme = ResolveProjectTheme(project);
  if (!theme)
    return { success: false, message: t('common.export.noTheme') };

  const result = singlePage ? await buildPageDocument(project, theme) : await buildDocument(project, theme);
  if (!result.doc)
    return { success: false, message: t('common.export.failed', { message: result.msg }) };

  // same tabs as buildDocument, so the fresh script built there is reused
  const script = singlePage
    ? getCachedPageScriptContent().data
    : getCachedThemeScriptContent(getPopulatedTabs(project), project).data;

  let html = result.doc;
  html = _inlineBlobStylesheets(html, project, theme);
  html = _inlineBlobScripts(html, script);

  const safeName = normalizeFileName(fileName ?? project.name);

  const ok = await exportWithSaveDialog(
    html,
    safeName,
    '.html',
    'text/html',
  );

  return { success: ok, message: ok ? t('common.export.htmlExported') : 'UserAbort' };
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