import { normalizeLineEndings } from '@common/Common.js';
import { isBlankLine } from '@core/markdownParser/ParserUtils.js';
import { findTagRanges, getIncludedTagRanges } from './TagFilter.js';

// Tag overlay of the preview: where the tag regions of an entry end up in the rendered HTML.
// Both ends of a region are marked with a single private use character that the parser keeps as text and
// restoreTagMarks() turns into an empty span. Where a character would change the Markdown (code fence,
// embed line, ...) the end is only known by its source line (data-line of the blocks).

const MARK_START = 0xE000;
const MAX_REGIONS = 3200;
const MARK_REGEX = /[\uE000-\uF8FF]/;
const TAG_OR_MARK_REGEX = /<[^>]*>|[\uE000-\uF8FF]/g;

// the mark goes behind the start of a heading, list item, quote or table row
const LINE_PREFIX_REGEX = /^(?:(?:> ?)*> )?(?:#{1,6} |(?:[-*+]|\d+[.)]) (?:\[[ xX]\] )?|\|[ \t]*)?/;
// lines that a mark would break: fences, sections, properties, comments, [toc], footnotes, embeds, callout types, rules, table separators
const UNSAFE_LINE_REGEX = /^(?:$|```|~~~|:::|\{|<!--|\[toc\]|\[\^[^\]]+\]:|!\[|\[!\w+\]|[|\s:-]+$)/i;

/**
 * @typedef {Object} TagRegion
 * @property {number} id
 * @property {string} expression
 * @property {string[]} names   - tag names, lower-cased
 * @property {number} depth
 * @property {number} startLine - 0-based source line of the first / last content
 * @property {number} endLine
 */

/**
 * Marks the tag regions of a text for the overlay.
 * @param {string} markdown
 * @param {Set<string>|Iterable<string>|null} [activeTags] - tag filter: regions it leaves out are skipped
 * @returns {{ text: string, regions: TagRegion[], hasMarks: boolean }}
 */
export function markTagRegions(markdown, activeTags = null) {
  const text = normalizeLineEndings(String(markdown ?? ''));
  const scan = findTagRanges(text);
  if (!scan.ranges.length)
    return { text, regions: [], hasMarks: false };

  const canMark = !MARK_REGEX.test(text);
  const included = getIncludedTagRanges(scan.ranges, activeTags);
  const markerAt = new Map(scan.markers.map(marker => [marker.start, marker]));
  const markerTo = new Map(scan.markers.map(marker => [marker.end, marker]));
  const lineOf = offset => text.slice(0, offset).split('\n').length - 1;

  const regions = [];
  const inserts = [];
  for (const range of scan.ranges.slice(0, MAX_REGIONS)) {
    if (!included[range.index])
      continue;

    // first / last character of the content, markers and blank space skipped
    let start = range.contentStart;
    let end = range.contentEnd;
    while (start < end && (markerAt.has(start) || /\s/.test(text[start])))
      start = markerAt.get(start)?.end ?? start + 1;
    while (end > start && (markerTo.has(end) || /\s/.test(text[end - 1])))
      end = markerTo.get(end)?.start ?? end - 1;
    if (start >= end)
      continue;

    regions.push({
      id: range.index,
      expression: range.expression.trim(),
      names: range.parsed.names,
      depth: range.depth,
      startLine: lineOf(start),
      endLine: lineOf(end - 1),
    });

    const open = canMark ? _openPosition(text, start, scan.markers) : null;
    const close = canMark ? _closePosition(text, end, scan.markers) : null;
    if (open !== null && close !== null && open >= close)
      continue;
    if (open !== null)
      inserts.push([open, MARK_START + range.index]);
    if (close !== null)
      inserts.push([close, MARK_START + MAX_REGIONS + range.index]);
  }

  let marked = text;
  // stable: at the same place in the order of the regions
  for (const [position, code] of inserts.sort((a, b) => a[0] - b[0]).reverse())
    marked = marked.slice(0, position) + String.fromCharCode(code) + marked.slice(position);
  return { text: marked, regions, hasMarks: inserts.length > 0 };
}

/**
 * Turns the marks into empty spans ([data-tag-open] / [data-tag-close]), drops the ones inside HTML tags.
 * @param {string} html
 * @returns {string}
 */
export function restoreTagMarks(html) {
  return html.replace(TAG_OR_MARK_REGEX, match => {
    if (match.startsWith('<'))
      return match.replace(new RegExp(MARK_REGEX, 'g'), '');
    const id = match.charCodeAt(0) - MARK_START;
    return id < MAX_REGIONS
      ? `<span data-tag-open="${id}"></span>`
      : `<span data-tag-close="${id - MAX_REGIONS}"></span>`;
  });
}

/** The line around an offset: text before and after it without the markers. */
function _splitLine(text, offset, markers) {
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
  const lineEndIndex = text.indexOf('\n', offset);
  const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
  const cut = (from, to) => {
    let out = '';
    let pos = from;
    for (const marker of markers) {
      if (marker.end <= pos || marker.start >= to)
        continue;
      out += text.slice(pos, Math.max(pos, marker.start));
      pos = marker.end;
    }
    return out + text.slice(pos, Math.max(pos, to));
  };
  return { before: cut(lineStart, offset), after: cut(offset, lineEnd) };
}

/** @returns {number|null} where the start mark goes, null if it would change the line */
function _openPosition(text, start, markers) {
  const { before, after } = _splitLine(text, start, markers);
  if (!isBlankLine(before))
    return _isUnsafe(before + after) ? null : start;
  const prefix = after.match(LINE_PREFIX_REGEX)[0];
  // a marker inside the prefix: the offsets don't fit
  if (UNSAFE_LINE_REGEX.test(after.slice(prefix.length)) || !text.startsWith(prefix, start))
    return null;
  return start + prefix.length;
}

/** @returns {number|null} where the end mark goes, null if it would change the line */
function _closePosition(text, end, markers) {
  const { before, after } = _splitLine(text, end, markers);
  if (_isUnsafe(before + after))
    return null;
  // table row: into the last cell
  if (isBlankLine(after) && before.trim().startsWith('|') && before.endsWith('|'))
    return end - before.match(/[ \t]*\|$/)[0].length;
  return end;
}

function _isUnsafe(line) {
  const text = line.trim();
  return UNSAFE_LINE_REGEX.test(text.slice(text.match(LINE_PREFIX_REGEX)[0].length));
}
