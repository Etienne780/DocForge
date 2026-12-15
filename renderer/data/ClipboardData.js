import { PROJECT_SCHEMA_VERSION, SYNTAX_DEFINITION_SCHEMA_VERSION, THEME_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity, unwrapEntity } from '@core/Envelope.js';
import { shiftMarkdownHeadings } from '@core/htmlBuilder/DocumentLayout.js';
import { t } from '@core/i18n/I18n.js';
import { normalizeLineEndings } from '@common/Common.js';
import { parseColor } from '@common/ColorPicker.js';
import { migrateProject } from '@migration/ProjectMigration.js';
import { migrateSyntaxDefinition } from '@migration/SyntaxDefinitionMigration.js';
import { migrateTheme } from '@migration/ThemeMigration.js';
import { cleanCopyNode, createNode, generateNodeId } from '@data/ProjectManager.js';
import { MAX_SECTION_HEADING_LEVEL } from '@data/NodeTypes.js';
import { findSyntaxState, findSyntaxStateRule } from '@data/SyntaxDefinitionManager.js';
import { getEntry, getSchemaEntry } from '@data/DocThemeManager.js';
import { findNodeAssets } from '@data/AssetImport.js';
import { normalizeAssetList } from '@data/AssetManager.js';

/**
 * Clipboard payloads (@core/Clipboard.js) of entries, language states / rules and theme values.
 * Each payload holds its data in the envelope of its persisted type, so it is migrated like a file:
 *   nodes:       { project: <project envelope { tabs: [{ nodes: [node] }], assets }> } (assets the entries
 *                link to; their bytes stay in memory, see rememberCopiedAssets() in @data/AssetImport.js)
 *   syntaxRule / syntaxState: { language: <language envelope (states: all as stubs, the copied one
 *                with its rules / only the copied rule)>, stateId, ruleId }
 *   themeValue:  { theme: <theme envelope { settings: { entries: [entry] } }>, key, type }
 */

// ─── Entries ──────────────────────────────────────────────────────────────────

/**
 * @param {Object} node - with its children
 * @param {Object|null} [project] - the entry's project: the assets it links to are taken along
 * @returns {{ payload: Object, text: string, assets: Object[] }} text: Markdown of the entry and its children
 */
export function buildNodeClip(node, project = null) {
  const assets = project ? findNodeAssets(project, [node]) : [];
  const data = { tabs: [{ nodes: [cleanCopyNode(node)] }], assets: structuredClone(assets) };
  return {
    payload: { project: wrapEntity('project', PROJECT_SCHEMA_VERSION, data) },
    text: _nodeMarkdown(node, 0),
    assets,
  };
}

/**
 * @param {Object} payload
 * @returns {Object[]} the copied entries with new ids
 */
export function readNodeClip(payload) {
  const project = unwrapEntity(payload?.project, migrateProject);
  return (project?.tabs?.[0]?.nodes ?? []).map(_withNewIds);
}

/**
 * @param {Object} payload
 * @returns {Object[]} the assets the copied entries link to
 */
export function readNodeClipAssets(payload) {
  return normalizeAssetList(unwrapEntity(payload?.project, migrateProject)?.assets);
}

/**
 * An entry made from plain text: named after its first heading.
 * @param {string} text
 * @returns {Object}
 */
export function nodeFromText(text) {
  const content = normalizeLineEndings(text);
  const heading = content.match(/^#{1,6}\s+(.+?)\s*#*\s*$/m)?.[1];
  return createNode(heading || t('sidebar.newEntryName'), content);
}

function _withNewIds(node) {
  return { ...node, id: generateNodeId(), children: (node.children ?? []).map(_withNewIds) };
}

/** Like a merged page: a heading with the name if the content has none, children shifted down. */
function _nodeMarkdown(node, depth) {
  const content = (node.content || '').trim();
  const heading = /^#{1,6}\s/.test(content)
    ? ''
    : `${'#'.repeat(Math.min(1 + depth, MAX_SECTION_HEADING_LEVEL))} ${node.name}`;
  return [
    heading,
    shiftMarkdownHeadings(content, depth),
    ...(node.children ?? []).map(child => _nodeMarkdown(child, depth + 1)),
  ].filter(Boolean).join('\n\n');
}

// ─── Language states / rules ──────────────────────────────────────────────────

/**
 * @param {Object} def - language
 * @param {string} stateId
 * @param {string|null} [ruleId] - a rule of the state, else the whole state
 * @returns {{ payload: Object, text: string }|null}
 */
export function buildSyntaxClip(def, stateId, ruleId = null) {
  const syntaxState = findSyntaxState(def, stateId);
  const rule = ruleId ? findSyntaxStateRule(syntaxState, ruleId) : null;
  if (!syntaxState || (ruleId && !rule))
    return null;

  // the other states only by id + name: references of the copied rules are matched by them
  const data = {
    ...def,
    examples: [],
    previewExampleId: null,
    states: def.states.map(s => s.id !== stateId ? { ...s, rules: [] } : { ...s, rules: rule ? [rule] : s.rules }),
  };
  return {
    payload: { language: wrapEntity('language', SYNTAX_DEFINITION_SCHEMA_VERSION, data), stateId, ruleId },
    text: JSON.stringify(rule ?? syntaxState, null, 2),
  };
}

/**
 * @param {Object} payload
 * @returns {{ sourceDef: Object, state: Object, rule: Object|null }|null}
 */
export function readSyntaxClip(payload) {
  const sourceDef = unwrapEntity(payload?.language, migrateSyntaxDefinition);
  const syntaxState = findSyntaxState(sourceDef, payload?.stateId);
  const rule = payload?.ruleId ? findSyntaxStateRule(syntaxState, payload.ruleId) : null;
  if (!syntaxState || (payload?.ruleId && !rule))
    return null;
  return { sourceDef, state: syntaxState, rule };
}

// ─── Theme values ─────────────────────────────────────────────────────────────

/**
 * @param {Object} theme
 * @param {string} key
 * @returns {{ payload: Object, text: string }|null} text: the value
 */
export function buildThemeValueClip(theme, key) {
  const entry = getEntry(theme, key);
  if (!entry)
    return null;
  const data = { settings: { entries: [{ name: key, value: entry.value, active: entry.active }] } };
  return {
    payload: { theme: wrapEntity('theme', THEME_SCHEMA_VERSION, data), key, type: entry.type },
    text: String(entry.value),
  };
}

/**
 * @param {Object} payload
 * @returns {{ type: string, value: *, active: boolean }|null}
 */
export function readThemeValueClip(payload) {
  const entry = getEntry(unwrapEntity(payload?.theme, migrateTheme), payload?.key);
  return entry ? { type: entry.type, value: entry.value, active: entry.active } : null;
}

/**
 * A value for the theme field `key` from plain text (e.g. a color from another program).
 * @param {string} key
 * @param {string} text
 * @returns {*} null if the text doesn't fit the field
 */
export function themeValueFromText(key, text) {
  const schema = getSchemaEntry(key);
  const value = String(text ?? '').trim();
  if (!schema || !value)
    return null;

  switch (schema.type) {
    case 'color': {
      const color = parseColor(value);
      return color ? _toHex(color) : null;
    }
    case 'number': {
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    }
    case 'select':
      return schema.options?.includes(value) ? value : null;
    case 'toggle':
      return value === 'true' ? true : value === 'false' ? false : null;
    default:
      return null;
  }
}

function _toHex({ r, g, b, a }) {
  const byte = n => Math.round(n).toString(16).padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}${a < 1 ? byte(a * 255) : ''}`;
}
