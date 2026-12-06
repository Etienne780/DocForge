import { createSearchRegex, findMatches, getReplacement } from '@common/TextSearch.js';
import { getNodePath } from '@data/ProjectManager.js';
import { findNodeInProject } from '@data/LinkManager.js';
import { isNodeIncluded } from '@data/TagManager.js';
import { findTagRanges, getExcludedTagSpans } from '@core/tags/TagFilter.js';

/**
 * ProjectSearch - search over the content of the project entries (doc editor find / replace).
 *
 * Scopes:
 *   'selection' - a range of the open entry
 *   'entry'     - the open entry
 *   'tab'       - all entries of the active tab
 *   'all'       - all entries of all tabs
 * With a tag filter (activeTags) excluded entries and tag sections are skipped.
 */
export const SEARCH_SCOPES = ['selection', 'entry', 'tab', 'all'];

/**
 * Entries of a scope in tree order.
 * @param {Object} project
 * @param {string} scope
 * @param {{ activeTabId: string|null, activeNodeId: string|null, activeTags?: string[]|null }} context
 * @returns {Array<{ tab: Object, node: Object }>}
 */
export function getScopeEntries(project, scope, { activeTabId, activeNodeId, activeTags = null }) {
  if (!project)
    return [];

  if (scope === 'selection' || scope === 'entry') {
    const found = activeNodeId ? findNodeInProject(project, activeNodeId) : null;
    if (!found)
      return [];
    const path = getNodePath(found.node.id, found.tab.nodes) ?? [found.node];
    return isNodeIncluded(found.node, path.slice(0, -1), activeTags) ? [{ tab: found.tab, node: found.node }] : [];
  }

  const tabs = scope === 'tab'
    ? project.tabs.filter(tab => tab.id === activeTabId)
    : project.tabs;

  const entries = [];
  const walk = (tab, nodes, ancestors) => nodes.forEach(node => {
    if (isNodeIncluded(node, ancestors, activeTags))
      entries.push({ tab, node });
    walk(tab, node.children ?? [], [...ancestors, node]);
  });
  tabs.forEach(tab => walk(tab, tab.nodes, []));
  return entries;
}

/**
 * @typedef {Object} SearchGroup
 * @property {Object} tab
 * @property {Object} node
 * @property {Array<import('@common/TextSearch.js').TextMatch & { replacement?: string }>} matches
 */

/**
 * Searches the entries of a scope.
 * @param {Object} project
 * @param {import('@common/TextSearch.js').SearchOptions & { replace?: string }} options
 * @param {object} context
 * @param {string} context.scope
 * @param {string|null} context.activeTabId
 * @param {string|null} context.activeNodeId
 * @param {{ start: number, end: number }|null} [context.selection] - range for the 'selection' scope
 * @param {boolean} [context.withReplacement=false] - adds the replacement text to every match
 * @param {string[]|null} [context.activeTags] - preview tag filter, null: everything
 * @returns {{ error: string|null, groups: SearchGroup[], total: number }} groups only contain entries with matches
 */
export function searchProject(project, options, { scope, activeTabId, activeNodeId, selection = null, withReplacement = false, activeTags = null }) {
  const { regex, error } = createSearchRegex(options);
  if (!regex)
    return { error, groups: [], total: 0 };

  const groups = [];
  let total = 0;

  for (const { tab, node } of getScopeEntries(project, scope, { activeTabId, activeNodeId, activeTags })) {
    const content = node.content ?? '';
    const range = scope === 'selection' && selection
      ? { from: selection.start, to: selection.end }
      : {};
    let matches = findMatches(content, regex, range);
    if (activeTags && matches.length && content.includes('<!--')) {
      const hidden = getExcludedTagSpans(findTagRanges(content).ranges, activeTags);
      matches = matches.filter(match => !hidden.some(span => match.start < span.end && match.end > span.start));
    }
    if (!matches.length)
      continue;

    if (withReplacement) {
      for (const match of matches)
        match.replacement = getReplacement(match, options.replace ?? '', options);
    }

    groups.push({ tab, node, matches });
    total += matches.length;
  }

  return { error: null, groups, total };
}
