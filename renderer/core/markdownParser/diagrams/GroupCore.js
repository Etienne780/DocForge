import { unquote, paletteColor, newEditKey } from './DiagramCore.js';
import { tokenizeGroups, colorCompletion, completionText } from './DiagramSyntax.js';
import { t } from '@core/i18n/I18n.js';

// ─── Groups (scatter, timeline) ───────────────────────────────────────────────
// `group id [color=N] [text]`: palette color and legend text of the entries that name the id.
// Parsing, the diagram editor model and the editor syntax of the line.

export const GROUP_ID = '[\\w.-]+';
export const GROUP_ID_REGEX = new RegExp(`^${GROUP_ID}$`);
const GROUP_REGEX = new RegExp(`^group\\s+(${GROUP_ID})(?:\\s+color=(\\S*))?(?:\\s+(.*))?$`, 'i');
const TOKEN_REGEX = /^(\s*)(group)(\s+)([\w.-]*)(\s*)(?:(color)(=)(\d*))?(.*)$/i;

export const isGroupLine = text => GROUP_REGEX.test(text);

/**
 * Reads a group line into the group of its id (groupOf(id, line) gets or creates it, see GroupEntry).
 * A second line of the same id: warning, only the first counts.
 * @typedef {{ id, color: number|null, text: string, index: number, declared: boolean, line: number }} GroupEntry
 * @returns {boolean} whether it is a group line
 */
export function readGroupLine(text, line, groupOf, errors) {
  const match = text.match(GROUP_REGEX);
  if (!match)
    return false;
  const group = groupOf(match[1], line);
  if (group.declared) {
    errors.push({ line, key: 'groupTwice', vars: { id: match[1] }, severity: 'warning' });
    return true;
  }
  group.declared = true;
  group.line = line;
  group.text = unquote(match[3] ?? '');
  if (match[2] !== undefined)
    group.color = paletteColor(match[2], line, errors);
  return true;
}

/** New GroupEntry. */
export const newGroup = (id, index, line) => ({ id, color: null, text: '', index, declared: false, line });

// ─── Diagram editor ───────────────────────────────────────────────────────────

/** Model entry of a group: { key, id, color ('' = automatic, '1'-'8'), text, line (null: not declared), comments }. */
export const groupEditItem = group => ({
  key: newEditKey(),
  id: group.id,
  color: group.color ? String(group.color) : '',
  text: group.text,
  line: group.declared ? group.line : null,
  comments: [],
});

/** The line of a model entry. */
export const writeGroupLine = group => `group ${group.id.trim()}${group.color ? ` color=${group.color}` : ''}${group.text.trim() ? ` ${group.text.trim()}` : ''}`;

// ─── Editor syntax ────────────────────────────────────────────────────────────

/** Tokens of a group line, null for other lines. */
export function tokenizeGroupLine(line) {
  if (!/^\s*group\s/i.test(line))
    return null;
  return tokenizeGroups(line, TOKEN_REGEX, [null, 'keyword', null, 'name', null, 'keyword', 'operator', 'number', 'text'])
    ?.filter(([, value]) => value) ?? null;
}

/**
 * Completion in a group line: the keyword at the start of a line, `color=` and the palette colors behind it.
 * @param {string} before - line up to the cursor
 * @param {string} keywordText - completionText key of the `group` keyword
 */
export function completeGroupLine(before, keywordText) {
  const start = before.match(/^\s*([a-z]*)$/i);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'group', detail: completionText(keywordText), insert: 'group ', reopen: true }] };
  const color = before.match(/^\s*group\s+[\w.-]+\s+color=(\d*)$/i);
  if (color)
    return colorCompletion(color[1]);
  const option = before.match(/^\s*group\s+[\w.-]+\s+(\w*)$/i);
  if (option)
    return { query: option[1], minQuery: 0, items: [{ label: 'color', detail: t('diagramEditor.memory.color'), insert: 'color=', reopen: true }] };
  return null;
}
