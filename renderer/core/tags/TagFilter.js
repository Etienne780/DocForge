import { normalizeLineEndings } from '@common/Common.js';
import { FENCED_CODE_REGEX, ESCAPE_REGEX, isBlankLine } from '@core/markdownParser/ParserUtils.js';
import { matchPropertyBlock, parsePropertyBlock } from '@core/markdownParser/Properties.js';
import { parseTagExpression, evaluateTagExpression, toActiveTagSet } from './TagExpression.js';

// Tag regions: `<!-- tag: EXPR -->` … `<!-- /tag -->` (see DEV_REFERENCE §5 Tags).
// Found like parser comments: not in code, not after `\`.

/** Issue codes. */
export const TAG_ISSUE = Object.freeze({
  INVALID_EXPRESSION: 'invalidExpression', // left out when filtering
  MISSING_END:        'missingEnd',        // runs to the end of the text
  ORPHAN_END:         'orphanEnd',         // end without region, removed
  CROSSES_SECTION:    'crossesSection',    // holds only the start or the end of a ::: section
});

const OPEN_MARKER_REGEX = /^<!--[ \t]*tag[ \t]*:([\s\S]*?)-->$/i;
const CLOSE_MARKER_REGEX = /^<!--[ \t]*\/[ \t]*tag[ \t]*-->$/i;
const SECTION_LINE_REGEX = /^[ \t]*:::(?!:)[ \t]*(.*?)[ \t]*$/; // as in markdownParser/Sections.js

// fenced code | inline code | escape | comment, like the parser (\4: after the three fence groups)
const MARKER_SCAN_REGEX = new RegExp(`${FENCED_CODE_REGEX.source}|(\`+)[^\\n]*?\\4(?!\`)|${ESCAPE_REGEX.source}|<!--[\\s\\S]*?-->`, 'g');

/**
 * @typedef {Object} TagMarker
 * @property {'open'|'close'} type
 * @property {number} start
 * @property {number} end
 * @property {number} line        - 0-based
 * @property {boolean} block      - alone on its line
 * @property {string} [expression]      - open only
 * @property {number} [expressionStart] - open only
 */

/**
 * @typedef {Object} TagRange
 * @property {number} index        - ranges are ordered by start
 * @property {TagMarker} open
 * @property {TagMarker|null} close
 * @property {number} start
 * @property {number} end          - text length without close
 * @property {number} contentStart
 * @property {number} contentEnd
 * @property {string} expression
 * @property {import('./TagExpression.js').ParsedTagExpression} parsed
 * @property {number} depth
 * @property {number|null} parent  - index of the enclosing range
 */

/**
 * @typedef {Object} TagIssue
 * @property {string} code   - TAG_ISSUE
 * @property {number} start
 * @property {number} end
 * @property {number} line   - 0-based
 * @property {import('./TagExpression.js').TagExpressionError} [error]
 */

/**
 * @typedef {Object} TagScan
 * @property {TagRange[]} ranges
 * @property {TagMarker[]} markers - in text order
 * @property {TagIssue[]} issues
 * @property {Array<{ start: number, end: number }>} propertyComments - `<!-- {...} -->` comments
 */

/** @returns {number[]} offsets of the line starts */
function getLineStarts(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1))
    starts.push(i + 1);
  return starts;
}

/** 0-based line of an offset. */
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

/** Only whitespace around [start, end) on its line. */
function isAloneOnLine(text, start, end) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineEndIndex = text.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  return isBlankLine(text.slice(lineStart, start)) && isBlankLine(text.slice(end, lineEnd));
}

/**
 * All tag markers and regions of a text.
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
  const stack = [];
  const skipped = []; // code and comments: their ::: lines don't count

  for (const match of text.matchAll(MARKER_SCAN_REGEX)) {
    const comment = match[0];
    if (!comment.startsWith('\\'))
      skipped.push([match.index, match.index + comment.length]);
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

  _addSectionIssues(text, lineStarts, skipped, result);
  result.issues.sort((a, b) => a.start - b.start);
  return result;
}

/**
 * @param {TagRange[]} ranges
 * @param {Set<string>|Iterable<string>|null} activeTags - null: all included
 * @returns {boolean[]} included, by range index
 */
export function getIncludedTagRanges(ranges, activeTags) {
  if (activeTags === null || activeTags === undefined)
    return ranges.map(() => true);

  const active = toActiveTagSet(activeTags);
  const included = [];
  for (const range of ranges) {
    const parentIncluded = range.parent === null ? true : included[range.parent];
    included[range.index] = parentIncluded && evaluateTagExpression(range.parsed.ast, active);
  }
  return included;
}

/**
 * Outermost excluded regions, markers included (editor dimming, search).
 * @param {TagRange[]} ranges
 * @param {Set<string>|Iterable<string>|null} activeTags - null: none
 * @returns {Array<{ start: number, end: number }>} sorted, not overlapping
 */
export function getExcludedTagSpans(ranges, activeTags) {
  if (activeTags === null || activeTags === undefined || !ranges.length)
    return [];
  const included = getIncludedTagRanges(ranges, activeTags);
  return ranges
    .filter(range => !included[range.index] && (range.parent === null || included[range.parent]))
    .map(range => ({ start: range.start, end: range.end }));
}

/** Spans to remove: excluded regions and all markers (removed: sorted, merged). */
function getRemovedSpans(scan, included) {
  const spans = [];
  const markers = scan.markers.map(marker => [marker.start, marker.end]);

  for (const range of scan.ranges) {
    const parentIncluded = range.parent === null || included[range.parent];
    if (!parentIncluded)
      continue;
    if (included[range.index])
      continue;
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

/** Rest of a line without the spans; touched: a span hit it. */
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

/** @returns {Set<number>} lines inside fenced code */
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
 * @property {string} text
 * @property {TagIssue[]} issues
 * @property {number[]|null} lineMap - source line per line, null if unchanged
 */

/**
 * Removes all markers and the regions that don't match. Props above a removed element go too;
 * lines left empty are dropped.
 * @param {string} markdown
 * @param {Set<string>|Iterable<string>|null} activeTags - null: unfiltered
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
 * Rewrites the expressions of all open markers.
 * @param {string} markdown
 * @param {(expression: string, range: TagRange) => string|null|undefined} rewrite - new text;
 *   null removes marker + end (content stays); undefined keeps it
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

/** Removes a marker, a block marker with its line. */
function _markerRemoval(text, marker) {
  if (!marker.block)
    return { start: marker.start, end: marker.end, text: '' };

  const lineStart = text.lastIndexOf('\n', marker.start - 1) + 1;
  const lineEndIndex = text.indexOf('\n', marker.end);
  if (lineEndIndex !== -1)
    return { start: lineStart, end: lineEndIndex + 1, text: '' };
  return { start: Math.max(0, lineStart - 1), end: text.length, text: '' };
}

/** Drops property blocks whose element (first line below, markers skipped) was removed. */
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
      continue;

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

/** Ranges that hold only one end of a ::: section get CROSSES_SECTION on their markers. */
function _addSectionIssues(text, lineStarts, skipped, result) {
  if (!result.ranges.length || !text.includes(':::'))
    return;

  const isSkipped = offset => skipped.some(([start, end]) => offset >= start && offset < end);
  const sections = [];
  const open = [];
  text.split('\n').forEach((line, i) => {
    const match = line.match(SECTION_LINE_REGEX);
    if (!match || isSkipped(lineStarts[i]))
      return;
    if (match[1])
      open.push(lineStarts[i]);
    else if (open.length)
      sections.push([open.pop(), lineStarts[i]]);
  });

  for (const range of result.ranges) {
    const inside = offset => offset >= range.start && offset < range.end;
    if (!sections.some(([start, end]) => inside(start) !== inside(end)))
      continue;
    for (const marker of [range.open, range.close].filter(Boolean))
      result.issues.push({ code: TAG_ISSUE.CROSSES_SECTION, start: marker.start, end: marker.end, line: marker.line });
  }
}
