import { CODE_BLOCK_PROPS, INLINE_CODE_PROPS } from './CodeBlocks.js';
import { TREE_PROPS } from './CodeTree.js';
import { TABLE_PROPS, TABLE_TARGET_PROPS } from './Tables.js';
import { TOC_PROPS } from './Toc.js';
import { LIST_PROPS } from './Lists.js';
import { SECTION_PROPS } from './Sections.js';
import { getDiagramType, getDiagramTypeId } from './diagrams/DiagramCore.js';

// Elements that take a property block above them, as written in the Markdown: which element a line
// starts and the properties of each. Used by the property check (PropertyCheck.js) and the property
// modal of the doc editor (EditorStructures.js). Embeds and diagrams have their own registers.

/** Opening fence: indent, ticks, lang, rest of the line. */
export const FENCE_LINE_REGEX = /^([ \t]*)(`{3,})([\w#+.-]+(?::[\w#+.-]+)?)?(.*)$/;
export const TABLE_LINE_REGEX = /^[ \t]*\|/;
export const TOC_LINE_REGEX = /^[ \t]*\[toc\][ \t]*$/i;
export const LIST_LINE_REGEX = /^[ \t]*[-*] /;
/** ::: line: indent, title (empty: a closing line). */
export const SECTION_LINE_REGEX = /^([ \t]*):::(?!:)[ \t]*(.*?)[ \t]*$/;

/** Properties by element; table: also its col / row / cell entries. */
export const ELEMENT_PROPS = Object.freeze({
  code: CODE_BLOCK_PROPS,
  tree: TREE_PROPS,
  table: TABLE_PROPS,
  ...TABLE_TARGET_PROPS,
  toc: TOC_PROPS,
  list: LIST_PROPS,
  section: SECTION_PROPS,
  inlineCode: INLINE_CODE_PROPS,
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
