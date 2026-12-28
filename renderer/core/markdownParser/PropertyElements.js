import { CODE_BLOCK_PROPERTIES, INLINE_CODE_PROPERTIES } from './CodeBlocks.js';
import { TREE_PROPERTIES } from './CodeTree.js';
import { TABLE_PROPERTIES, TABLE_TARGET_PROPERTIES } from './Tables.js';
import { TOC_PROPERTIES } from './Toc.js';
import { LIST_PROPERTIES } from './Lists.js';
import { SECTION_PROPERTIES } from './Sections.js';
import { findEmbedsInLine } from './Embeds.js';
import { getDiagramType, getDiagramTypeId } from './diagrams/DiagramCore.js';

// Elements that take properties, as written in the Markdown: which element a line starts and the
// property definitions of each. Used by the property check (PropertyCheck.js), the completions
// (EditorCompletions.js) and the property modal (EditorStructures.js) of the doc editor.
// Embeds and diagrams have their own registers (getEmbedTypeProperties, getDiagramProperties).

/** Opening fence: indent, ticks, lang, rest of the line. */
export const FENCE_LINE_REGEX = /^([ \t]*)(`{3,})([\w#+.-]+(?::[\w#+.-]+)?)?(.*)$/;
export const TABLE_LINE_REGEX = /^[ \t]*\|/;
export const TOC_LINE_REGEX = /^[ \t]*\[toc\][ \t]*$/i;
export const LIST_LINE_REGEX = /^[ \t]*[-*] /;
/** ::: line: indent, title (empty: a closing line). */
export const SECTION_LINE_REGEX = /^([ \t]*):::(?!:)[ \t]*(.*?)[ \t]*$/;

/**
 * Property definitions by element; table: also its col / row / cell entries.
 * @type {Object<string, import('./PropertyDefs.js').PropertyDef[]>}
 */
export const ELEMENT_PROPERTIES = Object.freeze({
  code: CODE_BLOCK_PROPERTIES,
  tree: TREE_PROPERTIES,
  table: TABLE_PROPERTIES,
  ...TABLE_TARGET_PROPERTIES,
  toc: TOC_PROPERTIES,
  list: LIST_PROPERTIES,
  section: SECTION_PROPERTIES,
  inlineCode: INLINE_CODE_PROPERTIES,
});

/**
 * Element of a fenced block by its language.
 * @param {string} lang
 * @returns {'tree'|'diagram'|'code'}
 */
export function getFenceElementType(lang) {
  if ((lang ?? '').toLowerCase() === 'tree')
    return 'tree';
  return getDiagramType(getDiagramTypeId(lang ?? '')) ? 'diagram' : 'code';
}

/**
 * Element that a line outside of fenced code starts (fences: getFenceElementType).
 * @param {string} line
 * @returns {'table'|'toc'|'section'|'list'|null}
 */
export function getLineElementType(line) {
  if (TABLE_LINE_REGEX.test(line))
    return 'table';
  if (TOC_LINE_REGEX.test(line))
    return 'toc';
  if (line.match(SECTION_LINE_REGEX)?.[2])
    return 'section';
  if (LIST_LINE_REGEX.test(line))
    return 'list';
  return null;
}

/**
 * @typedef {Object} PropertyElement
 * @property {'code'|'tree'|'diagram'|'table'|'toc'|'section'|'list'|'embed'} type
 * @property {string} [diagram] - diagram: id of its type
 * @property {import('./Embeds.js').EmbedSource} [embed] - embed: the embed alone on the line
 */

/**
 * The element a property block directly above `line` belongs to.
 * @param {string|undefined} line
 * @returns {PropertyElement|null} null: none that takes properties
 */
export function getPropertyElement(line) {
  if (line === undefined || !line.trim())
    return null;
  const fence = line.match(FENCE_LINE_REGEX);
  if (fence) {
    const type = getFenceElementType(fence[3]);
    return type === 'diagram' ? { type, diagram: getDiagramTypeId(fence[3]) } : { type };
  }
  const type = getLineElementType(line);
  if (type)
    return { type };
  // an embed alone on its line
  const embeds = findEmbedsInLine(line);
  if (embeds.length === 1 && !line.slice(0, embeds[0].start).trim() && !line.slice(embeds[0].end).trim())
    return { type: 'embed', embed: embeds[0] };
  return null;
}
