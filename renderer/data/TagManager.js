import { generateId } from '@common/Common.js';
import {
  isValidTagName,
  normalizeTagName,
  parseTagExpression,
  evaluateTagExpression,
  toActiveTagSet,
  renameTagInExpression,
  removeTagFromExpression,
} from '@core/tags/TagExpression.js';
import { findTagRanges, rewriteTagMarkers, applyTagFilter, TAG_ISSUE } from '@core/tags/TagFilter.js';
import { t } from '@core/i18n/I18n.js';

// Tag list (settings.tags: { id, name, color: '#rrggbb' | '' = default, description })
// and entry conditions (tagExpression, inheritTags, propagateTags).

export const DEFAULT_NODE_TAG_FIELDS = Object.freeze({
  tagExpression: '',
  inheritTags: true,
  propagateTags: true,
});

const COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function generateTagId() {
  return 'tag_' + generateId();
}

/** @param {{ color?: string, description?: string }} [options] */
export function createTag(name, { color = '', description = '' } = {}) {
  return { id: generateTagId(), name, color: normalizeTagColor(color), description: String(description ?? '') };
}

/** @returns {string} '#rrggbb' or '' */
export function normalizeTagColor(color) {
  return typeof color === 'string' && COLOR_REGEX.test(color) ? color.toLowerCase() : '';
}

/** Drops invalid names and duplicates, fills missing fields. */
export function normalizeTagList(tags) {
  if (!Array.isArray(tags))
    return [];

  const usedNames = new Set();
  const usedIds = new Set();
  const result = [];

  for (const tag of tags) {
    if (!tag || typeof tag !== 'object' || !isValidTagName(tag.name))
      continue;
    const key = normalizeTagName(tag.name);
    if (usedNames.has(key))
      continue;
    usedNames.add(key);

    const id = typeof tag.id === 'string' && tag.id && !usedIds.has(tag.id) ? tag.id : generateTagId();
    usedIds.add(id);
    result.push({
      id,
      name: tag.name,
      color: normalizeTagColor(tag.color),
      description: typeof tag.description === 'string' ? tag.description : '',
    });
  }
  return result;
}

export function getProjectTags(project) {
  return Array.isArray(project?.settings?.tags) ? project.settings.tags : [];
}

/** Name compared ignoring case. */
export function findProjectTagByName(project, name) {
  const key = normalizeTagName(name);
  return getProjectTags(project).find(tag => normalizeTagName(tag.name) === key) ?? null;
}

// ─── Entry conditions ───────────────────────────────────────────────────────

/** Tag fields of a node, defaults for missing / invalid ones. */
export function normalizeNodeTagFields(node) {
  return {
    tagExpression: typeof node?.tagExpression === 'string' ? node.tagExpression : DEFAULT_NODE_TAG_FIELDS.tagExpression,
    inheritTags: typeof node?.inheritTags === 'boolean' ? node.inheritTags : DEFAULT_NODE_TAG_FIELDS.inheritTags,
    propagateTags: typeof node?.propagateTags === 'boolean' ? node.propagateTags : DEFAULT_NODE_TAG_FIELDS.propagateTags,
  };
}

/** Node without default tag fields (for saving). */
export function stripDefaultNodeTagFields(node) {
  const defaults = Object.entries(DEFAULT_NODE_TAG_FIELDS).filter(([key, value]) => key in node && node[key] === value);
  if (!defaults.length)
    return node;

  const rest = { ...node };
  for (const [key] of defaults)
    delete rest[key];
  return rest;
}

/** The node has an own condition. */
export function hasNodeTagExpression(node) {
  return typeof node?.tagExpression === 'string' && node.tagExpression.trim() !== '';
}

/**
 * own(node) && (included(parent) if node inherits and parent propagates).
 * Invalid expressions exclude.
 * @param {Object} node
 * @param {Object[]} ancestors - root first
 * @param {Set<string>|Iterable<string>|null} activeTags - null: always included
 * @returns {boolean}
 */
export function isNodeIncluded(node, ancestors, activeTags) {
  if (activeTags === null || activeTags === undefined)
    return true;

  const active = toActiveTagSet(activeTags);
  const path = [...(ancestors ?? []), node];

  for (let i = path.length - 1; i >= 0; i--) {
    if (!_isOwnConditionTrue(path[i], active))
      return false;
    const parent = path[i - 1];
    if (!parent || !_inherits(path[i], parent))
      break;
  }
  return true;
}

/**
 * Copy of the project with only what matches activeTags: other entries and text parts are
 * removed, so are markers and entry conditions. A child that doesn't inherit stays in the
 * place of its removed parent. Ids, session and the rest are shared with the project.
 * @param {Object} project
 * @param {Set<string>|Iterable<string>|null} activeTags - null: the project itself
 * @returns {Object}
 */
export function filterProjectByTags(project, activeTags) {
  if (!project || activeTags === null || activeTags === undefined)
    return project;

  const active = toActiveTagSet(activeTags);
  const filterNodes = (nodes, ancestors) => (nodes ?? []).flatMap(node => {
    const children = filterNodes(node.children, [...ancestors, node]);
    if (!isNodeIncluded(node, ancestors, active))
      return children;
    return [{ ...node, ...DEFAULT_NODE_TAG_FIELDS, content: applyTagFilter(node.content, active).text, children }];
  });

  return {
    ...project,
    tabs: (project.tabs ?? []).map(tab => ({ ...tab, nodes: filterNodes(tab.nodes, []) })),
  };
}

/**
 * The tag expression a node is shown with: its own one, else the inherited one of the nearest ancestor.
 * @param {Object} node
 * @param {Object[]} ancestors - root first
 * @returns {string} '' without condition
 */
export function getShownTagExpression(node, ancestors) {
  const path = [...(ancestors ?? []), node];
  for (let i = path.length - 1; i >= 0; i--) {
    if (hasNodeTagExpression(path[i]))
      return path[i].tagExpression.trim();
    if (i === 0 || !_inherits(path[i], path[i - 1]))
      break;
  }
  return '';
}

function _inherits(node, parent) {
  return normalizeNodeTagFields(node).inheritTags && normalizeNodeTagFields(parent).propagateTags;
}

function _isOwnConditionTrue(node, active) {
  if (!hasNodeTagExpression(node))
    return true;
  return evaluateTagExpression(parseTagExpression(node.tagExpression).ast, active);
}

// ─── Project wide changes ───────────────────────────────────────────────────

/** Calls fn for every node of every tab. */
function _forEachNode(project, fn) {
  const walk = nodes => (nodes ?? []).forEach(node => {
    fn(node);
    walk(node.children);
  });
  (project?.tabs ?? []).forEach(tab => walk(tab.nodes));
}

/** Renames a tag in all markers and entry conditions. Mutates. @returns {number} changed entries */
export function renameTagInProject(project, oldName, newName) {
  const key = normalizeTagName(oldName);
  let changed = 0;

  _forEachNode(project, node => {
    let nodeChanged = false;

    const content = rewriteTagMarkers(node.content ?? '', expression =>
      parseTagExpression(expression).names.includes(key) ? renameTagInExpression(expression, oldName, newName) : undefined);
    if (content.changed) {
      node.content = content.text;
      nodeChanged = true;
    }

    if (hasNodeTagExpression(node) && parseTagExpression(node.tagExpression).names.includes(key)) {
      node.tagExpression = renameTagInExpression(node.tagExpression, oldName, newName);
      nodeChanged = true;
    }

    if (nodeChanged)
      changed++;
  });
  return changed;
}

/**
 * Removes a tag from all markers and entry conditions; markers left empty go (content stays).
 * Mutates. @returns {number} changed entries
 */
export function removeTagFromProject(project, name) {
  let changed = 0;

  _forEachNode(project, node => {
    let nodeChanged = false;

    const content = rewriteTagMarkers(node.content ?? '', expression => {
      const result = removeTagFromExpression(expression, name);
      if (!result.changed)
        return undefined;
      return result.text ? result.text : null;
    });
    if (content.changed) {
      node.content = content.text;
      nodeChanged = true;
    }

    if (hasNodeTagExpression(node)) {
      const result = removeTagFromExpression(node.tagExpression, name);
      if (result.changed) {
        node.tagExpression = result.text;
        nodeChanged = true;
      }
    }

    if (nodeChanged)
      changed++;
  });
  return changed;
}

/** @returns {string[]} names used in the project, lower-cased, sorted */
export function collectUsedTagNames(project) {
  const names = new Set();
  _forEachNode(project, node => {
    for (const range of findTagRanges(node.content ?? '').ranges)
      range.parsed.names.forEach(name => names.add(name));
    if (hasNodeTagExpression(node))
      parseTagExpression(node.tagExpression).names.forEach(name => names.add(name));
  });
  return [...names].sort();
}

/**
 * @typedef {Object} TagIssue
 * @property {Object} node
 * @property {number|null} line - 1-based, null: the entry's own expression
 * @property {string} message
 */

/**
 * All tag problems of the project: invalid or unknown expressions of entries and markers,
 * missing or extra ends, regions that break a ::: section.
 * Unknown names only count if the project has a tag list.
 * @returns {TagIssue[]} in tree order, per entry its own expression first
 */
export function collectTagIssues(project) {
  const issues = [];
  _forEachNode(project, node => issues.push(...findNodeTagIssues(project, node)));
  return issues;
}

/**
 * Tag problems of one entry, see collectTagIssues().
 * @returns {TagIssue[]}
 */
export function findNodeTagIssues(project, node) {
  const issues = [];
  const hasList = getProjectTags(project).length > 0;
  const unknownOf = names => (hasList ? names.filter(name => !findProjectTagByName(project, name)) : []);
  const unknownMessages = names => unknownOf(names).map(name => t('tags.unknownTag', { name }));
  const reasonOf = error => t(`tags.expressionErrors.${error.code}`);

  const add = (line, message) => issues.push({ node, line, message });

  if (hasNodeTagExpression(node)) {
    const parsed = parseTagExpression(node.tagExpression);
    if (parsed.error)
      add(null, t('tags.invalidEntryExpression', { reason: reasonOf(parsed.error) }));
    else
      unknownMessages(parsed.names).forEach(message => add(null, message));
  }

  const scan = findTagRanges(node.content ?? '');
  const found = [
    ...scan.issues.map(issue => ({ line: issue.line, start: issue.start, message: _tagIssueMessage(issue, reasonOf) })),
    ...scan.ranges.filter(range => !range.parsed.error).flatMap(range =>
      unknownMessages(range.parsed.names).map(message => ({ line: range.open.line, start: range.open.start, message }))),
  ];
  found.sort((a, b) => a.start - b.start).forEach(issue => add(issue.line + 1, issue.message));
  return issues;
}

function _tagIssueMessage(issue, reasonOf) {
  switch (issue.code) {
  case TAG_ISSUE.INVALID_EXPRESSION: return t('tags.invalidExpression', { reason: reasonOf(issue.error) });
  case TAG_ISSUE.MISSING_END:        return t('tags.missingEnd');
  case TAG_ISSUE.ORPHAN_END:         return t('tags.orphanEnd');
  default:                           return t('tags.crossesSection');
  }
}
