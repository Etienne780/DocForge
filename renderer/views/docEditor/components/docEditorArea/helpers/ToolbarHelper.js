import { t } from '@core/i18n/I18n.js';
/**
 * Toolbar helper functions for the Markdown editor textarea.
 * All functions operate directly on a textarea element and fire an onChange callback.
 *
 * Usage:
 *   import { insertLinePrefix, wrapSelection } from './helpers/ToolbarHelper.js';
 *
 *   insertLinePrefix(textarea, '## ', content => node.content = content);
 */

/**
 * Inserts a prefix at the beginning of the current line (e.g. '# ' for headings).
 * @param {HTMLTextAreaElement} textarea
 * @param {string} prefix
 * @param {Function} onChange - called with the updated textarea value
 */
export function insertLinePrefix(textarea, prefix, onChange) {
  const cursorPosition = textarea.selectionStart;
  const lineStart = textarea.value.lastIndexOf('\n', cursorPosition - 1) + 1;
  textarea.value =
    textarea.value.slice(0, lineStart) + prefix + textarea.value.slice(lineStart);
  textarea.selectionStart = textarea.selectionEnd = cursorPosition + prefix.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Wraps the selected text (or a placeholder word) with before/after strings.
 * Used for bold (**), italic (*), inline code (`), etc.
 * @param {HTMLTextAreaElement} textarea
 * @param {string} before - e.g. '**'
 * @param {string} after  - e.g. '**'
 * @param {Function} onChange
 */
export function wrapSelection(textarea, before, after, onChange) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end) || t('editorTools.snippets.text');
  textarea.value =
    textarea.value.slice(0, start) + before + selected + after + textarea.value.slice(end);
  textarea.selectionStart = start + before.length;
  textarea.selectionEnd = start + before.length + selected.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Inserts a fenced code block snippet at the cursor position.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function insertCodeBlock(textarea, onChange) {
  const start = textarea.selectionStart;
  const snippet = `\`\`\`javascript\n${t('editorTools.snippets.code')}\n\`\`\`\n`;
  textarea.value =
    textarea.value.slice(0, start) + snippet + textarea.value.slice(start);
  textarea.selectionStart = textarea.selectionEnd = start + snippet.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Inserts a Markdown table template at the cursor position.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function insertTable(textarea, onChange) {
  const start = textarea.selectionStart;
  // cells padded to the width of the longest text of their column (header or value)
  const heads = [1, 2, 3].map(n => t('editorTools.snippets.column', { n }));
  const value = t('editorTools.snippets.value');
  const widths = heads.map(head => Math.max(head.length, value.length));
  const row = cells => `| ${cells.map((cell, i) => cell.padEnd(widths[i])).join(' | ')} |\n`;
  const snippet = '\n' + row(heads) + `|${widths.map(width => '-'.repeat(width + 2)).join('|')}|\n` + row(heads.map(() => value)) + '\n';
  textarea.value =
    textarea.value.slice(0, start) + snippet + textarea.value.slice(start);
  textarea.selectionStart = textarea.selectionEnd = start + snippet.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Inserts a tree block template (```tree) at the cursor position, on its own lines.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function insertTree(textarea, onChange) {
  const start = textarea.selectionStart;
  const before = textarea.value.slice(0, start);
  const lead = before === '' || before.endsWith('\n') ? '' : '\n';
  const snippet = `${lead}\`\`\`tree\n${t('editorTools.snippets.folder')}/\n  ${t('editorTools.snippets.file')}\n\`\`\`\n`;
  textarea.value = before + snippet + textarea.value.slice(start);
  textarea.selectionStart = textarea.selectionEnd = start + snippet.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Inserts a collapsible section (`::: Title` ... `:::`) on its own lines. With a selection,
 * the selected lines become its content. The title is selected afterwards to type over it.
 * @param {HTMLTextAreaElement} textarea
 */
export function insertSection(textarea) {
  const value = textarea.value;
  let start = textarea.selectionStart;
  let end = textarea.selectionEnd;
  const title = t('editorTools.snippets.title');

  let text;
  if (start !== end) {
    // whole lines of the selection
    start = value.lastIndexOf('\n', start - 1) + 1;
    const lineEnd = value.indexOf('\n', end - (value[end - 1] === '\n' ? 1 : 0));
    end = lineEnd < 0 ? value.length : lineEnd;
    text = `::: ${title}\n${value.slice(start, end)}\n:::`;
  } else {
    const before = value.slice(0, start);
    const lead = before === '' || before.endsWith('\n') ? '' : '\n';
    const trail = value.slice(start).startsWith('\n') || start === value.length ? '' : '\n';
    text = `${lead}::: ${title}\n\n:::${trail}`;
    start = end = textarea.selectionStart;
  }

  textarea.focus();
  textarea.setSelectionRange(start, end);
  if (!document.execCommand('insertText', false, text)) {
    textarea.setRangeText(text, start, end, 'end');
    textarea.dispatchEvent(new Event('input'));
  }

  const titleStart = start + text.indexOf(title);
  textarea.setSelectionRange(titleStart, titleStart + title.length);
}

const FOOTNOTE_DEF_LINE_REGEX = /^\[\^([^\]\s]+)\]:[ \t]*(.*)$/;
const FOOTNOTE_REF_TEXT_REGEX = /\[\^([^\]\s]+)\](?!:)/g;

/**
 * Footnote labels of a text (outside of code blocks).
 * @param {string[]} lines
 * @returns {{ defined: Map<string, string>, used: Set<string> }} defined: label -> text (first definition)
 */
export function getFootnoteLabels(lines) {
  const defined = new Map();
  const used = new Set();
  let inFence = false;

  for (const line of lines) {
    if (FENCE_LINE_REGEX.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence)
      continue;

    const definition = line.match(FOOTNOTE_DEF_LINE_REGEX);
    if (definition && !defined.has(definition[1]))
      defined.set(definition[1], definition[2].trim());
    for (const [, label] of line.replace(/`[^`]*`/g, '').matchAll(FOOTNOTE_REF_TEXT_REGEX))
      used.add(label);
  }
  return { defined, used };
}

/**
 * Inserts a footnote: [^n] at the cursor (n = next free number) and the
 * definition `[^n]: ` at the end of the entry, where the cursor goes.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function insertFootnote(textarea, onChange) {
  const { defined, used } = getFootnoteLabels(textarea.value.split('\n'));
  const numbers = [...defined.keys(), ...used].map(Number).filter(Number.isInteger);
  const label = String(Math.max(0, ...numbers) + 1);

  textarea.focus();
  textarea.setRangeText(`[^${label}]`, textarea.selectionEnd, textarea.selectionEnd, 'end');

  const value = textarea.value;
  const trimmed = value.replace(/\s+$/, '');
  // definitions stay together: directly below a definition, otherwise after a blank line
  const lastLine = trimmed.slice(trimmed.lastIndexOf('\n') + 1);
  const gap = !trimmed ? '' : FOOTNOTE_DEF_LINE_REGEX.test(lastLine) ? '\n' : '\n\n';
  textarea.setRangeText(`${gap}[^${label}]: `, trimmed.length, value.length, 'end');
  onChange(textarea.value);
}

/**
 * Inserts a Markdown link at the cursor position.
 * @param {HTMLTextAreaElement} textarea
 * @param {string} text - Display text for the link
 * @param {string} url  - Link URL
 * @param {Function} onChange
 */
export function insertLink(textarea, text, url, onChange) {
  const start = textarea.selectionStart;
  const snippet = `[${text}](${url})`;
  textarea.value =
    textarea.value.slice(0, start) + snippet + textarea.value.slice(start);
  textarea.selectionStart = textarea.selectionEnd = start + snippet.length;
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Comments the selected lines (or the current line) out with <!-- -->,
 * or removes the comment if the lines already are one.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function toggleComment(textarea, onChange) {
  const value = textarea.value;
  const lineStart = value.lastIndexOf('\n', textarea.selectionStart - 1) + 1;
  // a selection ending at the start of a line doesn't include that line
  const selectionEnd = textarea.selectionEnd > textarea.selectionStart && value[textarea.selectionEnd - 1] === '\n'
    ? textarea.selectionEnd - 1
    : textarea.selectionEnd;
  const lineEndIndex = value.indexOf('\n', selectionEnd);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;

  const lines = value.slice(lineStart, lineEnd);
  const indent = lines.match(/^[ \t]*/)[0];
  const body = lines.slice(indent.length);
  const comment = body.match(/^<!--[ \t]?([\s\S]*?)[ \t]?-->[ \t]*$/);

  const replacement = comment
    ? indent + comment[1]
    : `${indent}<!-- ${body} -->`;

  textarea.setRangeText(replacement, lineStart, lineEnd, 'select');
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Moves the line of the cursor (or all selected lines) one line up / down, the selection moves along.
 * @param {HTMLTextAreaElement} textarea
 * @param {-1|1} direction
 * @param {(value: string) => void} onChange
 */
export function moveLines(textarea, direction, onChange) {
  const { value, selectionStart, selectionEnd } = textarea;
  const start = value.lastIndexOf('\n', selectionStart - 1) + 1;
  // a selection ending at the start of a line doesn't include that line
  const lastPos = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd;
  const endIndex = value.indexOf('\n', lastPos);
  const end = endIndex === -1 ? value.length : endIndex;
  const block = value.slice(start, end);

  let from, to, text, shift;
  if (direction < 0) {
    if (start === 0)
      return;
    from = value.lastIndexOf('\n', start - 2) + 1;
    const above = value.slice(from, start - 1);
    to = end;
    text = `${block}\n${above}`;
    shift = -(above.length + 1);
  } else {
    if (end === value.length)
      return;
    const nextIndex = value.indexOf('\n', end + 1);
    to = nextIndex === -1 ? value.length : nextIndex;
    const below = value.slice(end + 1, to);
    from = start;
    text = `${below}\n${block}`;
    shift = below.length + 1;
  }

  textarea.setRangeText(text, from, to);
  textarea.setSelectionRange(selectionStart + shift, selectionEnd + shift);
  textarea.focus();
  onChange(textarea.value);
}

const LIST_ITEM_REGEX = /^([ \t]*)([-*]|\d+\.|n\.) /;
const CHECK_MARK_REGEX = /^([ \t]*(?:[-*]|\d+\.|n\.) )\[([ xX])\](?= |$)/;
const LIST_CONTINUE_REGEX = /^([ \t]*)([-*]|\d+\.|n\.) (\[[ xX]\] )?/;
// also inside of a quote
const FENCE_LINE_REGEX = /^(?:> ?)*[ \t]*`{3,}/;
const QUOTE_PREFIX_REGEX = /^(?:> ?)*>(?: |$)/;

/**
 * Enter in a list item starts the next item: same marker, the next number
 * after a written number (`n.` stays `n.`), an open check mark after a check
 * mark. Enter in an empty item removes its marker and ends the list.
 * Enter in a quote starts the next quote line (also for lists in it), a second
 * empty line in a row ends the quote.
 * Not with a selection, in code blocks only the quote around them goes on.
 * @param {HTMLTextAreaElement} textarea
 * @returns {boolean} true if the Enter was handled
 */
export function continueListOnEnter(textarea) {
  const { value, selectionStart, selectionEnd } = textarea;
  if (selectionStart !== selectionEnd)
    return false;

  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
  const lineEndIndex = value.indexOf('\n', selectionStart);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const line = value.slice(lineStart, lineEnd);

  const replace = (text, from, to) => {
    textarea.setRangeText(text, from, to, 'end');
    textarea.dispatchEvent(new Event('input'));
    return true;
  };

  const linesBefore = value.slice(0, lineStart).split('\n').slice(0, -1);
  const fences = linesBefore.filter(l => FENCE_LINE_REGEX.test(l));
  const isInCode = fences.length % 2 === 1;
  const quote = (!isInCode || fences.at(-1).startsWith('>')) ? line.match(QUOTE_PREFIX_REGEX)?.[0] ?? '' : '';
  if (selectionStart - lineStart < quote.length)
    return false;

  const quotePrefix = quote && `${quote.trimEnd()} `;
  const content = line.slice(quote.length);
  const list = isInCode ? null : content.match(LIST_CONTINUE_REGEX);

  if (!list) {
    if (!quote)
      return false;

    const lineBefore = linesBefore.at(-1) ?? '';
    const isEmptyQuote = text => QUOTE_PREFIX_REGEX.test(text) && !text.replace(QUOTE_PREFIX_REGEX, '').trim();
    // second empty line: end the quote
    if (!isInCode && isEmptyQuote(line) && isEmptyQuote(lineBefore))
      return replace('\n', lineStart - lineBefore.length - 1, lineEnd);
    return replace(`\n${quotePrefix}${isInCode ? content.match(/^[ \t]*/)[0] : ''}`, selectionStart, selectionEnd);
  }

  if (selectionStart - lineStart < quote.length + list[0].length)
    return false;

  // empty item: end the list
  if (!content.slice(list[0].length).trim())
    return replace(quotePrefix, lineStart, lineEnd);

  const [, indent, marker, check] = list;
  const nextMarker = /^\d+\.$/.test(marker) ? `${parseInt(marker, 10) + 1}.` : marker;
  return replace(`\n${quotePrefix}${indent}${nextMarker} ${check ? '[ ] ' : ''}`, selectionStart, selectionEnd);
}

/**
 * Adds check marks to the selected lines (or the current line):
 * list items get `[ ] ` after their marker, other lines `- [ ] `.
 * If all lines already are check marks, they are toggled instead
 * (all checked if one is open, otherwise all unchecked).
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function toggleCheckMark(textarea, onChange) {
  _changeSelectedLines(textarea, lines => {
    const isBlank = line => !line.trim();
    const toggle = lines.every(line => isBlank(line) || CHECK_MARK_REGEX.test(line))
      && lines.some(line => !isBlank(line));

    if (toggle) {
      const check = lines.some(line => CHECK_MARK_REGEX.exec(line)?.[2] === ' ');
      return lines.map(line => line.replace(CHECK_MARK_REGEX, (_, marker) => `${marker}[${check ? 'x' : ' '}]`));
    }

    return lines.map(line => {
      if (lines.length > 1 && isBlank(line))
        return line;
      if (CHECK_MARK_REGEX.test(line))
        return line;
      const list = line.match(LIST_ITEM_REGEX);
      if (list)
        return list[0] + '[ ] ' + line.slice(list[0].length);
      const indent = line.match(/^[ \t]*/)[0];
      return `${indent}- [ ] ${line.slice(indent.length)}`;
    });
  }, onChange);
}

/**
 * Puts the selected lines (or the current line) into a quote, or takes them
 * out of it (one level) if all of them already are in one.
 * @param {HTMLTextAreaElement} textarea
 * @param {Function} onChange
 */
export function toggleQuote(textarea, onChange) {
  _changeSelectedLines(textarea, lines => {
    if (lines.every(line => QUOTE_PREFIX_REGEX.test(line)))
      return lines.map(line => line.replace(/^> ?/, ''));
    return lines.map(line => lines.length > 1 && !line.trim() ? '>' : `> ${line}`);
  }, onChange);
}

/**
 * Replaces the selected lines (or the current line), the cursor stays at the same text.
 * @param {HTMLTextAreaElement} textarea
 * @param {(lines: string[]) => string[]} change
 * @param {Function} onChange
 */
function _changeSelectedLines(textarea, change, onChange) {
  const value = textarea.value;
  const { selectionStart, selectionEnd } = textarea;
  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
  // a selection ending at the start of a line doesn't include that line
  const lastPos = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n'
    ? selectionEnd - 1
    : selectionEnd;
  const lineEndIndex = value.indexOf('\n', lastPos);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;

  const lines = value.slice(lineStart, lineEnd).split('\n');
  const replacement = change(lines).join('\n');
  if (lines.length === 1 && selectionStart === selectionEnd) {
    // keep the cursor at the same text, behind the inserted marker
    const offset = selectionStart - lineStart;
    const added = replacement.length - lines[0].length;
    textarea.setRangeText(replacement, lineStart, lineEnd, 'preserve');
    textarea.selectionStart = textarea.selectionEnd = lineStart + Math.max(0, Math.min(offset + added, replacement.length));
  } else {
    textarea.setRangeText(replacement, lineStart, lineEnd, 'select');
  }
  textarea.focus();
  onChange(textarea.value);
}

/**
 * Returns the selected text from a textarea (empty string if no selection).
 * @param {HTMLTextAreaElement} textarea
 * @returns {string}
 */
export function getSelectedText(textarea) {
  return textarea.value.slice(textarea.selectionStart, textarea.selectionEnd);
}

/**
 * Synchronizes the scroll position of the preview pane to match the editor.
 *
 * A reference line of the editor is aligned with its block in the preview, at
 * the same relative height in both panes:
 * - the cursor line, if it is visible in the editor
 * - after the cursor scrolled out of view: the point where it was last seen,
 *   moving on to the viewport bottom at the end / top at the start (no jump)
 * - otherwise a line that moves from the top of the editor viewport (scrolled
 *   to the start) to its bottom (scrolled to the end), so both ends line up
 *
 * @param {HTMLTextAreaElement} editorElement
 * @param {HTMLIFrameElement} previewIframe
 * @returns {boolean} false if the preview could not be synced
 */
export function syncScrollPosition(editorElement, previewIframe) {
  const docPreview = previewIframe.contentWindow?.docPreview;

  if (!docPreview)
    return false;

  const { scrollTop, scrollHeight, clientHeight } = editorElement;
  const editorMaxScroll = scrollHeight - clientHeight;
  const anchors = docPreview.getLineAnchors?.() ?? [];

  if (!anchors.length) {
    // editor can't scroll yet: the preview keeps its own position
    if (editorMaxScroll <= 0)
      return false;
    docPreview.setScrollPosition({ ratio: scrollTop / editorMaxScroll });
    return true;
  }

  const { tops: lineTops, height: textHeight } = getEditorLineTops(editorElement);
  const preview = docPreview.getScrollPosition();

  // reference position in the editor content and its offset in the viewport
  let viewportRatio;
  const { value } = editorElement;
  const cursorLine = getLineIndex(value, editorElement.selectionStart);
  const cursorTop = lineTops[cursorLine];
  if (cursorTop != null && cursorTop >= scrollTop && cursorTop < scrollTop + clientHeight) {
    viewportRatio = clientHeight > 0 ? (cursorTop - scrollTop) / clientHeight : 0;
    cursorReferences.set(editorElement, { value, cursorLine, ratio: viewportRatio, scrollTop });
  } else {
    viewportRatio = getOffscreenRatio(cursorReferences.get(editorElement), value, cursorLine, scrollTop, editorMaxScroll);
  }
  const editorPos = scrollTop + viewportRatio * clientHeight;

  // the end of the text, not the scroll height: a short text leaves empty space below it
  const previewPos = mapEditorToPreview(editorPos, anchors, lineTops, textHeight, preview.scrollHeight);
  const previewMaxScroll = Math.max(preview.scrollHeight - preview.clientHeight, 0);
  let target = Math.min(Math.max(previewPos - viewportRatio * preview.clientHeight, 0), previewMaxScroll);

  // while the editor scrolls, the preview never moves the other way: where many editor lines take
  // little room in the preview (blank lines, comments, properties, collapsed sections) the mapped
  // target can briefly go back. Only for the same text, a cursor move without scrolling may go both ways.
  const last = lastEditorScrolls.get(editorElement);
  lastEditorScrolls.set(editorElement, { value, scrollTop });
  if (last?.value === value) {
    if (scrollTop > last.scrollTop)
      target = Math.max(target, preview.scrollTop);
    else if (scrollTop < last.scrollTop)
      target = Math.min(target, preview.scrollTop);
  }

  docPreview.setScrollPosition(target);
  return true;
}

/**
 * Last sync with a visible cursor, per editor: `{ value, cursorLine, ratio, scrollTop }`.
 * Lets the reference continue smoothly once the cursor is scrolled out of view.
 * @type {WeakMap<HTMLTextAreaElement, object>}
 */
const cursorReferences = new WeakMap();

/**
 * Text and editor scroll position of the last sync (with anchors), per editor: `{ value, scrollTop }`.
 * Gives the scroll direction, so the preview doesn't move against it.
 * @type {WeakMap<HTMLTextAreaElement, object>}
 */
const lastEditorScrolls = new WeakMap();

/**
 * Viewport ratio of the reference point while the cursor is out of view. Continues from
 * where the cursor was last seen (`reference.ratio` at `reference.scrollTop`) and reaches
 * the viewport bottom at the end / the top at the start, so both ends still line up.
 * Without a matching reference (other text, cursor moved) it is the plain scroll ratio.
 * Depends only on the scroll position, so scrolling back returns to the same points.
 * @returns {number} 0 (viewport top) .. 1 (viewport bottom)
 */
function getOffscreenRatio(reference, value, cursorLine, scrollTop, maxScroll) {
  if (!reference || reference.value !== value || reference.cursorLine !== cursorLine)
    return maxScroll > 0 ? scrollTop / maxScroll : 0;

  const { ratio, scrollTop: from } = reference;
  if (scrollTop >= from)
    return maxScroll > from ? ratio + (1 - ratio) * Math.min((scrollTop - from) / (maxScroll - from), 1) : ratio;
  return from > 0 ? ratio * scrollTop / from : ratio;
}

/**
 * Maps a position in the editor content to the matching position in the
 * preview content, interpolated between the block anchors.
 * @param {number} editorPos
 * @param {{ line: number, top: number }[]} anchors
 * @param {number[]} lineTops
 * @param {number} editorHeight  height of the editor text
 * @param {number} previewHeight scroll height of the preview content
 * @returns {number}
 */
function mapEditorToPreview(editorPos, anchors, lineTops, editorHeight, previewHeight) {
  // matching positions, ascending on both sides, framed by start and end of the content
  const points = [{ editor: 0, preview: 0 }];
  for (const { line, top } of anchors) {
    const editor = lineTops[line];
    const last = points[points.length - 1];
    if (editor == null || editor <= last.editor || top < last.preview)
      continue;
    if (editor >= editorHeight || top >= previewHeight)
      break;
    points.push({ editor, preview: top });
  }
  points.push({ editor: editorHeight, preview: previewHeight });

  let i = 1;
  while (i < points.length - 1 && points[i].editor <= editorPos)
    i++;

  const from = points[i - 1];
  const to = points[i];
  const fraction = (editorPos - from.editor) / ((to.editor - from.editor) || 1);
  return from.preview + Math.min(Math.max(fraction, 0), 1) * (to.preview - from.preview);
}

/** Returns the 0-based line index of a text offset. */
function getLineIndex(text, offset) {
  let line = 0;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1))
    line++;
  return line;
}

const MIRROR_STYLE_PROPS = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'wordSpacing',
  'lineHeight', 'tabSize', 'textTransform', 'textIndent', 'whiteSpace', 'wordBreak',
  'overflowWrap', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
];

/** @type {WeakMap<HTMLTextAreaElement, { key: string, value: string, result: { tops: number[], height: number } }>} */
const lineTopsCache = new WeakMap();

/**
 * Returns the top of every source line inside the textarea's scroll content
 * and the height of the whole text (with padding).
 * Lines can wrap, so they are measured in a hidden copy with the same styles.
 * @param {HTMLTextAreaElement} textarea
 * @returns {{ tops: number[], height: number }}
 */
function getEditorLineTops(textarea) {
  const style = getComputedStyle(textarea);
  const key = [textarea.clientWidth, ...MIRROR_STYLE_PROPS.map(prop => style[prop])].join('\0');
  const cached = lineTopsCache.get(textarea);
  if (cached && cached.key === key && cached.value === textarea.value)
    return cached.result;

  const mirror = document.createElement('div');
  MIRROR_STYLE_PROPS.forEach(prop => mirror.style[prop] = style[prop]);
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '-99999px',
    boxSizing: 'border-box',
    border: '0',
    width: `${textarea.clientWidth}px`,
  });

  // the zero width space keeps empty lines one line high
  textarea.value.split('\n').forEach(line => {
    const lineEl = document.createElement('div');
    // the global div rule in main.global.css sets font-size and line-height
    lineEl.style.font = 'inherit';
    lineEl.textContent = line + '​';
    mirror.appendChild(lineEl);
  });

  document.body.appendChild(mirror);
  const result = {
    tops: Array.from(mirror.children, lineEl => lineEl.offsetTop),
    height: mirror.offsetHeight,
  };
  mirror.remove();

  lineTopsCache.set(textarea, { key, value: textarea.value, result });
  return result;
}