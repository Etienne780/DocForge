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
import { findTagRanges, rewriteTagMarkers } from '@core/tags/TagFilter.js';

// ─── Tags of a project ──────────────────────────────────────────────────────
//
// project.settings.tags: optional list of known tags
//   { id, name, color, description }
//   name        - tag name (see isValidTagName), unique ignoring case
//   color       - '#rrggbb' or '' (= the shared default tag color of the app theme)
//   description - optional, shown as tooltip when not empty
//
// Entries (nodes) carry their own condition:
//   node.tagExpression - '' = no condition
//   node.inheritTags   - the entry also needs the condition of its parent
//   node.propagateTags - the children of the entry may inherit its condition
// The inherited condition only applies when the child inherits AND the parent propagates.

export const DEFAULT_NODE_TAG_FIELDS = Object.freeze({
  tagExpression: '',
  inheritTags: true,
  propagateTags: true,
});

const COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * @returns {string}
 */
export function generateTagId() {
  return 'tag_' + generateId();
}

/**
 * @param {string} name
 * @param {Object} [options]
 * @param {string} [options.color] - '#rrggbb', '' = default color
 * @param {string} [options.description]
 * @returns {{ id: string, name: string, color: string, description: string }}
 */
export function createTag(name, { color = '', description = '' } = {}) {
  return { id: generateTagId(), name, color: normalizeTagColor(color), description: String(description ?? '') };
}

/**
 * @param {*} color
 * @returns {string} '#rrggbb' or '' (default color)
 */
export function normalizeTagColor(color) {
  return typeof color === 'string' && COLOR_REGEX.test(color) ? color.toLowerCase() : '';
}

/**
 * Cleans a stored tag list: drops entries without a valid name and later
 * duplicates (ignoring case), fills missing fields.
 * @param {*} tags
 * @returns {Array<{ id: string, name: string, color: string, description: string }>}
 */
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

/**
 * @param {Object|null} project
 * @returns {Array<{ id: string, name: string, color: string, description: string }>}
 */
export function getProjectTags(project) {
  return Array.isArray(project?.settings?.tags) ? project.settings.tags : [];
}

/**
 * @param {Object|null} project
 * @param {string} name - compared ignoring case
 * @returns {{ id: string, name: string, color: string, description: string }|null}
 */
export function findProjectTagByName(project, name) {
  const key = normalizeTagName(name);
  return getProjectTags(project).find(tag => normalizeTagName(tag.name) === key) ?? null;
}

// ─── Entry conditions ───────────────────────────────────────────────────────

/**
 * Fills the tag fields of a loaded node with valid values (defaults when missing).
 * @param {Object} node
 * @returns {{ tagExpression: string, inheritTags: boolean, propagateTags: boolean }}
 */
export function normalizeNodeTagFields(node) {
  return {
    tagExpression: typeof node?.tagExpression === 'string' ? node.tagExpression : DEFAULT_NODE_TAG_FIELDS.tagExpression,
    inheritTags: typeof node?.inheritTags === 'boolean' ? node.inheritTags : DEFAULT_NODE_TAG_FIELDS.inheritTags,
    propagateTags: typeof node?.propagateTags === 'boolean' ? node.propagateTags : DEFAULT_NODE_TAG_FIELDS.propagateTags,
  };
}

/**
 * Returns the node without tag fields that have their default value. Used when
 * writing projects (keeps files and diffs small); loading fills them in again.
 * @param {Object} node
 * @returns {Object} shallow copy (or the node itself when nothing is removed)
 */
export function stripDefaultNodeTagFields(node) {
  const defaults = Object.entries(DEFAULT_NODE_TAG_FIELDS).filter(([key, value]) => key in node && node[key] === value);
  if (!defaults.length)
    return node;

  const rest = { ...node };
  for (const [key] of defaults)
    delete rest[key];
  return rest;
}

/**
 * @param {Object} node
 * @returns {boolean} the node has an own condition
 */
export function hasNodeTagExpression(node) {
  return typeof node?.tagExpression === 'string' && node.tagExpression.trim() !== '';
}

/**
 * Whether an entry is included with the given active tags.
 *
 *   included(node) = own(node) && (included(parent) if node inherits and parent propagates)
 *
 * An entry without own condition is included unless an inherited condition excludes it.
 * An invalid expression excludes the entry (nothing slips into a filtered version by mistake).
 *
 * @param {Object} node
 * @param {Object[]} ancestors - from the tab root down to the parent of node
 * @param {Set<string>|Iterable<string>|null} activeTags - null: unfiltered (always included)
 * @returns {boolean}
 */
export function isNodeIncluded(node, ancestors, activeTags) {
  if (activeTags === null || activeTags === undefined)
    return true;

  const active = toActiveTagSet(activeTags);
  const path = [...(ancestors ?? []), node];

  // walk up as long as the condition is inherited
  for (let i = path.length - 1; i >= 0; i--) {
    if (!_isOwnConditionTrue(path[i], active))
      return false;
    const parent = path[i - 1];
    if (!parent || !_inherits(path[i], parent))
      break;
  }
  return true;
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

/**
 * Renames a tag in every text marker and entry condition of the project (whole names,
 * ignoring case). Mutates the nodes; call it inside notifyProjectChange.
 * @param {Object} project
 * @param {string} oldName
 * @param {string} newName
 * @returns {number} number of changed entries
 */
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
 * Takes a tag out of every text marker and entry condition of the project. A marker
 * without any tag left is removed with its end (the content stays), an entry condition
 * becomes empty. Invalid expressions are not changed. Mutates the nodes.
 * @param {Object} project
 * @param {string} name
 * @returns {number} number of changed entries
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

/**
 * Tag names used anywhere in the project (text markers and entry conditions), lower-cased.
 * @param {Object} project
 * @returns {string[]} sorted
 */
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
