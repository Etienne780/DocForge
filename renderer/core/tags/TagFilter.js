import { normalizeLineEndings } from '@common/Common.js';
import { FENCED_CODE_REGEX, ESCAPE_REGEX, isBlankLine } from '@core/markdownParser/ParserUtils.js';
import { matchPropertyBlock, parsePropertyBlock } from '@core/markdownParser/Properties.js';
import { parseTagExpression, evaluateTagExpression, toActiveTagSet } from './TagExpression.js';

// ─── Tag regions in Markdown ─────────────────────────────────────────────────
//
//   <!-- tag: intern -->            block region (marker alone on its line)
//   ...
//   <!-- /tag -->
//
//   Text <!-- tag: beta -->inline<!-- /tag --> text
//
// Markers are HTML comments, so other Markdown viewers don't show them. They are
// found with the same rules as comments in the parser: not inside code, and not
// after a backslash (`\<!--`). Regions nest; a nested region is only included if
// all regions around it are. A region creates no HTML of its own.
//
// applyTagFilter runs on the raw Markdown before the parser, so the filter works
// for every output format and across `:::` sections.

/**
 * Issue codes (i18n: tags.issues.<code>).
 */
export const TAG_ISSUE = Object.freeze({
  INVALID_EXPRESSION: 'invalidExpression', // region is left out when filtering
  MISSING_END:        'missingEnd',        // region runs to the end of the entry
  ORPHAN_END:         'orphanEnd',         // `<!-- /tag -->` without open region, removed
});

const OPEN_MARKER_REGEX = /^<!--[ \t]*tag[ \t]*:([\s\S]*?)-->$/i;
const CLOSE_MARKER_REGEX = /^<!--[ \t]*\/[ \t]*tag[ \t]*-->$/i;

// fenced code | inline code | escape | comment: same scan as the parser's comment removal
// (the inline code backreference is \4 because of the three fence groups)
const MARKER_SCAN_REGEX = new RegExp(`${FENCED_CODE_REGEX.source}|(\`+)[^\\n]*?\\4(?!\`)|${ESCAPE_REGEX.source}|<!--[\\s\\S]*?-->`, 'g');

/**
 * @typedef {Object} TagMarker
 * @property {'open'|'close'} type
 * @property {number} start       - offset of `<!--`
 * @property {number} end         - offset after `-->`
 * @property {number} line        - 0-based line of `start`
 * @property {boolean} block      - alone on its line (only whitespace around)
 * @property {string} [expression]      - open: text after `tag:`
 * @property {number} [expressionStart] - open: offset of the expression text
 */

/**
 * @typedef {Object} TagRange
 * @property {number} index        - position in ranges (ranges are ordered by start)
 * @property {TagMarker} open
 * @property {TagMarker|null} close - null if the end is missing
 * @property {number} start        - open.start
 * @property {number} end          - close.end, or the text length if the end is missing
 * @property {number} contentStart - open.end
 * @property {number} contentEnd   - close.start, or the text length
 * @property {string} expression
 * @property {import('./TagExpression.js').ParsedTagExpression} parsed
 * @property {number} depth        - 0 for top level regions
 * @property {number|null} parent  - index of the enclosing region
 */

/**
 * @typedef {Object} TagIssue
 * @property {string} code   - TAG_ISSUE
 * @property {number} start  - offset in the text
 * @property {number} end
 * @property {number} line   - 0-based
 * @property {import('./TagExpression.js').TagExpressionError} [error] - INVALID_EXPRESSION: error inside the expression
 */

/**
 * @typedef {Object} TagScan
 * @property {TagRange[]} ranges
 * @property {TagMarker[]} markers - every marker in text order (incl. orphan ends)
 * @property {TagIssue[]} issues
 * @property {Array<{ start: number, end: number }>} propertyComments - `<!-- {...} -->` comments
 */

/**
 * Line start offsets of a text.
 * @param {string} text
 * @returns {number[]}
 */
function getLineStarts(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1))
    starts.push(i + 1);
  return starts;
}

/**
 * 0-based line of an offset (binary search over the line starts).
 * @param {number[]} lineStarts
 * @param {number} offset
 * @returns {number}
 */
function lineOf(lineStarts, offset) {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (lineStarts[mid] <= offset)
      low = mid;
    else
      high = mid - 1;
  }
  return low;
}

/**
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {boolean} only whitespace between the line start and start, and between end and the line end
 */
function isAloneOnLine(text, start, end) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = text.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  return isBlankLine(text.slice(lineStart, start)) && isBlankLine(text.slice(end, lineEnd));
}

/**
 * Finds all tag markers and regions of a Markdown text (for the filter, the editor,
 * the tag overlay and the tag view).
 * @param {string} markdown
 * @returns {TagScan}
 */
export function findTagRanges(markdown) {
  const text = String(markdown ?? '');
  /** @type {TagScan} */
  const result = { ranges: [], markers: [], issues: [], propertyComments: [] };
  if (!text.includes('<!--'))
    return result;

  const lineStarts = getLineStarts(text);
  const stack = []; // open ranges

  for (const match of text.matchAll(MARKER_SCAN_REGEX)) {
    const comment = match[0];
    if (!comment.startsWith('<!--'))
      continue; // code or escape

    const start = match.index;
    const end = start + comment.length;
    const line = lineOf(lineStarts, start);
    const block = isAloneOnLine(text, start, end);

    const open = comment.match(OPEN_MARKER_REGEX);
    if (open) {
      const expression = open[1];
      const expressionStart = start + comment.indexOf(':') + 1;
      const marker = { type: 'open', start, end, line, block, expression, expressionStart };
      const parsed = parseTagExpression(expression);
      const parent = stack.length ? stack[stack.length - 1] : null;
      const range = {
        index: result.ranges.length,
        open: marker,
        close: null,
        start,
        end: text.length,
        contentStart: end,
        contentEnd: text.length,
        expression,
        parsed,
        depth: stack.length,
        parent: parent ? parent.index : null,
      };
      result.markers.push(marker);
      result.ranges.push(range);
      stack.push(range);

      if (parsed.error) {
        result.issues.push({
          code: TAG_ISSUE.INVALID_EXPRESSION,
          start: expressionStart + parsed.error.start,
          end: expressionStart + Math.max(parsed.error.end, parsed.error.start + 1),
          line,
          error: parsed.error,
        });
      }
      continue;
    }

    if (CLOSE_MARKER_REGEX.test(comment)) {
      const marker = { type: 'close', start, end, line, block };
      result.markers.push(marker);
      const range = stack.pop();
      if (range) {
        range.close = marker;
        range.end = end;
        range.contentEnd = start;
      } else {
        result.issues.push({ code: TAG_ISSUE.ORPHAN_END, start, end, line });
      }
      continue;
    }

    const inner = comment.slice(4, -3).trim();
    if (inner.startsWith('{') && inner.endsWith('}') && block && parsePropertyBlock(inner.slice(1, -1)))
      result.propertyComments.push({ start, end });
  }

  for (const range of stack)
    result.issues.push({ code: TAG_ISSUE.MISSING_END, start: range.open.start, end: range.open.end, line: range.open.line });

  result.issues.sort((a, b) => a.start - b.start);
  return result;
}

/**
 * Whether each region is included with the given active tags.
 * @param {TagRange[]} ranges
 * @param {Set<string>|Iterable<string>|null} activeTags - null: unfiltered (all included)
 * @returns {boolean[]} by range index
 */
export function getIncludedTagRanges(ranges, activeTags) {
  if (activeTags === null || activeTags === undefined)
    return ranges.map(() => true);

  const active = toActiveTagSet(activeTags);
  const included = [];
  for (const range of ranges) {
    const parentIncluded = range.parent === null ? true : included[range.parent];
    // ranges are ordered by start, so the parent is always evaluated first
    included[range.index] = parentIncluded && evaluateTagExpression(range.parsed.ast, active);
  }
  return included;
}

/**
 * Text spans the filter removes: excluded regions as a whole, the markers of included ones.
 * @param {TagScan} scan
 * @param {boolean[]} included
 * @returns {{ removed: Array<[number, number]>, markers: Array<[number, number]> }} sorted, not overlapping
 */
function getRemovedSpans(scan, included) {
  const spans = [];
  const markers = scan.markers.map(marker => [marker.start, marker.end]);

  for (const range of scan.ranges) {
    const parentIncluded = range.parent === null || included[range.parent];
    if (!parentIncluded)
      continue; // already inside a removed region
    if (included[range.index])
      continue; // only its markers go (part of `markers`)
    spans.push([range.start, range.end]);
  }

  spans.push(...markers);
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span[0] <= last[1])
      last[1] = Math.max(last[1], span[1]);
    else
      merged.push([...span]);
  }
  return { removed: merged, markers };
}

/**
 * Part of the line [lineStart, lineEnd) that is left after removing spans.
 * @returns {{ text: string, touched: boolean }}
 */
function cutLine(text, lineStart, lineEnd, spans) {
  let out = '';
  let pos = lineStart;
  let touched = false;

  for (let i = 0; i < spans.length && spans[i][0] < lineEnd; i++) {
    const [start, end] = spans[i];
    if (end <= lineStart)
      continue;
    touched = true;
    if (start > pos)
      out += text.slice(pos, start);
    pos = Math.max(pos, end);
  }
  if (pos < lineEnd)
    out += text.slice(pos, lineEnd);
  return { text: out, touched };
}

/**
 * Indices of all lines inside fenced code.
 * @param {string} text
 * @param {number[]} lineStarts
 * @returns {Set<number>}
 */
function getFencedCodeLines(text, lineStarts) {
  const codeLines = new Set();
  for (const match of text.matchAll(FENCED_CODE_REGEX)) {
    const first = lineOf(lineStarts, match.index);
    const last = lineOf(lineStarts, match.index + match[0].length - 1);
    for (let line = first; line <= last; line++)
      codeLines.add(line);
  }
  return codeLines;
}

/**
 * @typedef {Object} TagFilterResult
 * @property {string} text         - Markdown without markers and without excluded regions
 * @property {TagIssue[]} issues
 * @property {number[]|null} lineMap - source line of every line of text, null if nothing changed
 */

/**
 * Removes the tag markers and (with active tags) every region whose expression is false.
 *
 * - activeTags null: unfiltered, only the markers are removed (everything is shown).
 * - Regions with an invalid expression are left out when filtering.
 * - A region without end runs to the end of the text, an end without region is removed.
 * - A property block belongs to the element below the markers: if that element is
 *   removed, the property block is removed too (it never moves to the next element).
 * - Lines that only held removed parts are dropped (plus one blank line if they
 *   stood between two), so no extra blank lines are left.
 *
 * @param {string} markdown
 * @param {Set<string>|Iterable<string>|null} activeTags
 * @returns {TagFilterResult}
 */
export function applyTagFilter(markdown, activeTags = null) {
  const text = normalizeLineEndings(String(markdown ?? ''));
  const scan = findTagRanges(text);
  if (!scan.markers.length)
    return { text, issues: scan.issues, lineMap: null };

  const included = getIncludedTagRanges(scan.ranges, activeTags);
  const { removed, markers } = getRemovedSpans(scan, included);

  const sourceLines = text.split('\n');
  const lineStarts = getLineStarts(text);
  const lines = sourceLines.map((line, i) => {
    const lineStart = lineStarts[i];
    const lineEnd = lineStart + line.length;
    const cut = cutLine(text, lineStart, lineEnd, removed);
    // only tag markers (and whitespace) on the line?
    const withoutMarkers = cut.touched ? cutLine(text, lineStart, lineEnd, markers).text : line;
    return {
      text: cut.text,
      touched: cut.touched,
      markerOnly: cut.touched && isBlankLine(withoutMarkers) && !isBlankLine(line),
      drop: cut.touched && isBlankLine(cut.text),
    };
  });

  _dropPropertiesOfRemovedElements(text, sourceLines, lineStarts, lines, scan);

  const out = [];
  const lineMap = [];
  let droppedLine = false;

  lines.forEach((line, i) => {
    if (line.drop) {
      droppedLine = true;
      return;
    }

    const afterBlankLine = out.length > 0 && isBlankLine(out[out.length - 1]);
    if (droppedLine && afterBlankLine && isBlankLine(line.text)) {
      droppedLine = false;
      return;
    }

    droppedLine = false;
    out.push(line.text);
    lineMap.push(i);
  });

  return { text: out.join('\n'), issues: scan.issues, lineMap };
}

/**
 * Rewrites the expressions of all open markers (e.g. to rename or remove a tag).
 * @param {string} markdown
 * @param {(expression: string, range: TagRange) => string|null|undefined} rewrite -
 *   new expression text, null removes the marker and its end (the content stays),
 *   undefined keeps the marker as it is
 * @returns {{ text: string, changed: boolean }}
 */
export function rewriteTagMarkers(markdown, rewrite) {
  const text = String(markdown ?? '');
  const scan = findTagRanges(text);
  const edits = [];

  for (const range of scan.ranges) {
    const result = rewrite(range.expression, range);
    if (result === undefined)
      continue;

    if (result === null) {
      edits.push(_markerRemoval(text, range.open));
      if (range.close)
        edits.push(_markerRemoval(text, range.close));
      continue;
    }

    // keep the whitespace around the expression
    const expression = range.expression;
    const lead = expression.match(/^\s*/)[0];
    const trail = expression.match(/\s*$/)[0];
    const next = `${lead || ' '}${result.trim()}${trail || ' '}`;
    if (next !== expression)
      edits.push({ start: range.open.expressionStart, end: range.open.expressionStart + expression.length, text: next });
  }

  if (!edits.length)
    return { text, changed: false };

  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const edit of edits)
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  return { text: out, changed: true };
}

/** Edit that removes a marker; a marker alone on its line takes the line with it. */
function _markerRemoval(text, marker) {
  if (!marker.block)
    return { start: marker.start, end: marker.end, text: '' };

  const lineStart = text.lastIndexOf('\n', marker.start - 1) + 1;
  const lineEndIndex = text.indexOf('\n', marker.end);
  if (lineEndIndex !== -1)
    return { start: lineStart, end: lineEndIndex + 1, text: '' };
  // last line: take the line break before it
  return { start: Math.max(0, lineStart - 1), end: text.length, text: '' };
}

/**
 * Marks property blocks for removal whose element (the first line below them that
 * is not only tag markers) was removed by the filter.
 */
function _dropPropertiesOfRemovedElements(text, sourceLines, lineStarts, lines, scan) {
  const codeLines = getFencedCodeLines(text, lineStarts);
  const blocks = [];

  for (let i = 0; i < sourceLines.length; i++) {
    if (codeLines.has(i) || lines[i].touched)
      continue;
    const block = matchPropertyBlock(sourceLines, i);
    if (block) {
      blocks.push({ first: i, last: block.end });
      i = block.end;
    }
  }

  for (const comment of scan.propertyComments)
    blocks.push({ first: lineOf(lineStarts, comment.start), last: lineOf(lineStarts, comment.end - 1) });

  for (const { first, last } of blocks) {
    if (lines.slice(first, last + 1).some(line => line.drop))
      continue; // removed with its region

    let next = last + 1;
    while (next < lines.length && lines[next].markerOnly)
      next++;

    const element = lines[next];
    if (!element || isBlankLine(sourceLines[next]) || !element.drop)
      continue;

    for (let line = first; line <= last; line++) {
      lines[line].drop = true;
      lines[line].touched = true;
    }
  }
}
