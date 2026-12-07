import { generateId } from '@common/Common.js';
import { notifyProjectChange } from '@data/ProjectManager.js';
import { getDocThemes, getPresetDocThemes } from '@data/DocThemeManager.js';

// Export profiles (project.exportProfiles): saved settings of the export dialog.
// Stored in .dfproj as 'exportProfile' envelopes, in folder projects in docforge.exports.json.

export const EXPORT_PROFILE_FORMATS = Object.freeze(['project', 'html', 'pdf', 'folder']);
export const EXPORT_SPLITS = Object.freeze(['single', 'perTab', 'perEntry']);
export const PDF_PAGE_SIZES = Object.freeze(['A4', 'A5', 'A3', 'Letter', 'Legal']);
/** New page before: every entry, every chapter (first page of a top-level entry / folder and of a tab), none. */
export const PDF_PAGE_BREAKS = Object.freeze(['entry', 'chapter', 'none']);
/** Page margins in mm. */
export const PDF_MARGIN_PRESETS = Object.freeze({
  narrow: Object.freeze({ top: 10, right: 10, bottom: 10, left: 10 }),
  normal: Object.freeze({ top: 20, right: 15, bottom: 20, left: 15 }),
  wide: Object.freeze({ top: 25, right: 25, bottom: 25, left: 25 }),
});
const MAX_MARGIN = 100;
const SCOPE_MODES = ['project', 'tab', 'entry'];

/**
 * @typedef {Object} ExportProfile
 * @property {string} id
 * @property {string} name
 * @property {string} fileName - without extension, '' = default name
 * @property {'project'|'html'|'pdf'|'folder'} format
 * @property {string[]|null} tags - null: unfiltered
 * @property {{ id: string, isPreset: boolean }|null} theme - doc theme of an HTML / PDF export, null: the project's
 * @property {{ mode: 'project'|'tab'|'entry', excludedTabIds?: string[], tabId?: string, nodeId?: string }} scope
 * @property {'single'|'perTab'|'perEntry'} split
 * @property {ExportProfileOptions} options
 */

/**
 * @typedef {Object} ExportProfileOptions
 * @property {boolean} includeIndex - HTML: index.html in a ZIP
 * @property {string} pageSize - PDF: one of PDF_PAGE_SIZES
 * @property {boolean} landscape
 * @property {{ top: number, right: number, bottom: number, left: number }} margins - mm
 * @property {boolean} header - project name at the top
 * @property {boolean} footer - page number "x / y"
 * @property {boolean} toc - table of contents (with page numbers on desktop)
 * @property {boolean} bookmarks - PDF bookmarks from the headings (desktop)
 * @property {boolean} refPages - page number after links to other entries (desktop)
 * @property {'entry'|'chapter'|'none'} pageBreak - one of PDF_PAGE_BREAKS
 * @property {boolean} printBackground
 */

export function generateExportProfileId() {
  return 'exportProfile_' + generateId();
}

/**
 * @param {string} name
 * @param {Partial<ExportProfile>} [settings]
 * @returns {ExportProfile}
 */
export function createExportProfile(name, settings = {}) {
  return normalizeExportProfile({ ...settings, id: generateExportProfileId(), name });
}

/** Valid profile, unknown values replaced by defaults. @returns {ExportProfile} */
export function normalizeExportProfile(raw) {
  const profile = raw && typeof raw === 'object' ? raw : {};
  const scope = profile.scope && typeof profile.scope === 'object' ? profile.scope : {};
  const mode = SCOPE_MODES.includes(scope.mode) ? scope.mode : 'project';
  const strings = list => (Array.isArray(list) ? list.filter(item => typeof item === 'string') : []);

  return {
    id: typeof profile.id === 'string' && profile.id ? profile.id : generateExportProfileId(),
    name: typeof profile.name === 'string' ? profile.name : '',
    fileName: typeof profile.fileName === 'string' ? profile.fileName : '',
    format: EXPORT_PROFILE_FORMATS.includes(profile.format) ? profile.format : 'html',
    tags: Array.isArray(profile.tags) ? [...new Set(strings(profile.tags))].sort() : null,
    theme: typeof profile.theme?.id === 'string' && profile.theme.id
      ? { id: profile.theme.id, isPreset: Boolean(profile.theme.isPreset) }
      : null,
    scope: mode === 'project'
      ? { mode, excludedTabIds: [...new Set(strings(scope.excludedTabIds))].sort() }
      : { mode, tabId: typeof scope.tabId === 'string' ? scope.tabId : null, ...(mode === 'entry' ? { nodeId: typeof scope.nodeId === 'string' ? scope.nodeId : null } : {}) },
    split: EXPORT_SPLITS.includes(profile.split) ? profile.split : 'single',
    options: normalizeExportOptions(profile.options),
  };
}

/** @returns {ExportProfileOptions} */
export function normalizeExportOptions(raw) {
  const options = raw && typeof raw === 'object' ? raw : {};
  const flag = (key, fallback) => (typeof options[key] === 'boolean' ? options[key] : fallback);
  const margin = key => {
    const value = Number(options.margins?.[key]);
    return Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), MAX_MARGIN) : PDF_MARGIN_PRESETS.normal[key];
  };
  return {
    includeIndex: flag('includeIndex', false),
    pageSize: PDF_PAGE_SIZES.includes(options.pageSize) ? options.pageSize : 'A4',
    landscape: flag('landscape', false),
    margins: { top: margin('top'), right: margin('right'), bottom: margin('bottom'), left: margin('left') },
    header: flag('header', false),
    footer: flag('footer', true),
    toc: flag('toc', true),
    bookmarks: flag('bookmarks', true),
    refPages: flag('refPages', false),
    pageBreak: PDF_PAGE_BREAKS.includes(options.pageBreak) ? options.pageBreak : 'chapter',
    printBackground: flag('printBackground', true),
  };
}

/** Preset name of the margins, 'custom' if none matches. */
export function getPdfMarginPreset(margins) {
  const same = preset => ['top', 'right', 'bottom', 'left'].every(key => preset[key] === margins?.[key]);
  return Object.keys(PDF_MARGIN_PRESETS).find(name => same(PDF_MARGIN_PRESETS[name])) ?? 'custom';
}

/** The profile's theme if it still exists, else null (the project's). */
export function resolveExportProfileTheme(project, theme) {
  if (!theme)
    return null;
  const list = theme.isPreset ? getPresetDocThemes() : getDocThemes(project);
  return list.some(item => item.id === theme.id) ? theme : null;
}

/** @returns {ExportProfile[]} */
export function getExportProfiles(project) {
  return project?.exportProfiles ?? [];
}

export function findExportProfile(project, profileId) {
  return getExportProfiles(project).find(profile => profile.id === profileId) ?? null;
}

/**
 * The profile's scope in the project as it is now: a deleted tab or entry falls back to
 * the whole project, deleted tabs are dropped from excludedTabIds.
 * @returns {ExportProfile['scope']}
 */
export function resolveExportProfileScope(project, scope) {
  const tabs = project?.tabs ?? [];
  const tab = tabs.find(tab => tab.id === scope?.tabId);
  const hasNode = (nodes, id) => (nodes ?? []).some(node => node.id === id || hasNode(node.children, id));

  if (scope?.mode === 'tab' && tab)
    return { mode: 'tab', tabId: tab.id };
  if (scope?.mode === 'entry' && tab && hasNode(tab.nodes, scope.nodeId))
    return { mode: 'entry', tabId: tab.id, nodeId: scope.nodeId };
  const tabIds = new Set(tabs.map(tab => tab.id));
  return { mode: 'project', excludedTabIds: (scope?.mode === 'project' ? scope.excludedTabIds ?? [] : []).filter(id => tabIds.has(id)) };
}

/** Adds a profile (normalized). @returns {ExportProfile} */
export function addExportProfile(project, profile) {
  const next = normalizeExportProfile(profile);
  notifyProjectChange(project, p => {
    p.exportProfiles ??= [];
    p.exportProfiles.push(next);
  }, 'exportProfiles');
  return next;
}

/** Replaces the settings of a profile, id stays. */
export function updateExportProfile(project, profileId, changes) {
  const index = getExportProfiles(project).findIndex(profile => profile.id === profileId);
  if (index === -1)
    return null;
  const next = normalizeExportProfile({ ...project.exportProfiles[index], ...changes, id: profileId });
  notifyProjectChange(project, p => {
    p.exportProfiles[index] = next;
  }, 'exportProfiles');
  return next;
}

export function removeExportProfile(project, profileId) {
  if (!findExportProfile(project, profileId))
    return;
  notifyProjectChange(project, p => {
    p.exportProfiles = p.exportProfiles.filter(profile => profile.id !== profileId);
  }, 'exportProfiles');
}
