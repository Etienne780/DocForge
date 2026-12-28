// ─── Diagram text in the editor ───────────────────────────────────────────────
// Highlighting and completion of the lines inside a ```diagram:<type> block. Every type registers
// its own (<Type>Syntax.js); the doc editor uses them through EditorTokenizer.js / EditorCompletions.js.

import { t } from '@core/i18n/I18n.js';
import { PALETTE_SIZE } from './DiagramCore.js';

/**
 * @typedef {'keyword'|'name'|'number'|'operator'|'text'|'comment'|null} DiagramTokenType - null: plain
 * @typedef {[DiagramTokenType, string]} DiagramToken - the texts of a line joined are the line
 */

/**
 * @typedef {Object} DiagramCompletionContext
 * @property {string}   before - line up to the cursor
 * @property {string}   after  - line behind the cursor
 * @property {string[]} lines  - lines of the block
 * @property {number}   index  - line of the cursor in the block
 * @property {string}   indent - indentation of the line
 */

/**
 * @typedef {Object} DiagramSyntax
 * @property {(line: string) => DiagramToken[]} tokenize
 * @property {(line: string) => boolean} [notComment] - a `#` line that is content (class: protected members)
 * @property {(context: DiagramCompletionContext) => { query: string, minQuery: number, items: Object[] }|null} complete
 *   items like in EditorCompletions.js
 */

/** @type {Map<string, DiagramSyntax>} */
const _syntaxes = new Map();

/**
 * @param {string} id - type id
 * @param {DiagramSyntax} syntax
 */
export function registerDiagramSyntax(id, syntax) {
  _syntaxes.set(id, syntax);
}

/** @returns {DiagramSyntax|null} */
export const getDiagramSyntax = id => _syntaxes.get(id) ?? null;

/**
 * Tokens of a line, comments (`#`) included.
 * @param {string} id
 * @param {string} line
 * @returns {DiagramToken[]}
 */
export function tokenizeDiagramLine(id, line) {
  if (/^\s*#/.test(line) && !getDiagramSyntax(id)?.notComment?.(line))
    return [['comment', line]];
  return getDiagramSyntax(id)?.tokenize(line) ?? [[null, line]];
}

/**
 * Tokens from a regex whose groups cover the whole line, one token type per group.
 * @param {string} line
 * @param {RegExp} regex
 * @param {DiagramTokenType[]} types
 * @returns {DiagramToken[]|null} null if the line doesn't match
 */
export function tokenizeGroups(line, regex, types) {
  const match = line.match(regex);
  return match && types.map((type, i) => [type, match[i + 1] ?? '']);
}

/** Detail text of a completion (editorTools.completions.diagramText.<key>). */
export const completionText = key => t(`editorTools.completions.diagramText.${key}`);

/** Completion of the palette colors behind `color=`. */
export function colorCompletion(query) {
  const colors = Array.from({ length: PALETTE_SIZE }, (_, i) => String(i + 1));
  return { query, minQuery: 0, items: colors.map(n => ({ label: n, detail: t('diagramEditor.memory.colorN', { n }), insert: n })) };
}

/** Lines of the block without the one being written (its half typed names are no suggestions). */
export const otherLines = ({ lines, index }) => lines.map((line, i) => (i === index ? '' : line)).join('\n');
