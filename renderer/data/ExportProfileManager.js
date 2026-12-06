import { generateId } from '@common/Common.js';
import { notifyProjectChange } from '@data/ProjectManager.js';

// Export profiles (project.exportProfiles): saved settings of the export dialog.
// Stored in .dfproj as 'exportProfile' envelopes, in folder projects in docforge.exports.json.

export const EXPORT_PROFILE_FORMATS = Object.freeze(['project', 'html', 'folder']);
export const EXPORT_SPLITS = Object.freeze(['single', 'perTab', 'perEntry']);
const SCOPE_MODES = ['project', 'tab', 'entry'];

/**
 * @typedef {Object} ExportProfile
 * @property {string} id
 * @property {string} name
 * @property {string} fileName - without extension, '' = default name
 * @property {'project'|'html'|'folder'} format
 * @property {string[]|null} tags - null: unfiltered
 * @property {{ mode: 'project'|'tab'|'entry', excludedTabIds?: string[], tabId?: string, nodeId?: string }} scope
 * @property {'single'|'perTab'|'perEntry'} split
 * @property {{ includeIndex: boolean }} options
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
    scope: mode === 'project'
      ? { mode, excludedTabIds: [...new Set(strings(scope.excludedTabIds))].sort() }
      : { mode, tabId: typeof scope.tabId === 'string' ? scope.tabId : null, ...(mode === 'entry' ? { nodeId: typeof scope.nodeId === 'string' ? scope.nodeId : null } : {}) },
    split: EXPORT_SPLITS.includes(profile.split) ? profile.split : 'single',
    options: { includeIndex: Boolean(profile.options?.includeIndex) },
  };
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
