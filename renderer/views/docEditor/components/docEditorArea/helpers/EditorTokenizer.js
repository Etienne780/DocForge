import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/StringUtils.js';
import { parseTagExpression, normalizeTagName } from '@core/tags/TagExpression.js';
import { parsePropertyBlock, CALLOUT_LINE_REGEX, AUTOLINK_SOURCE, trimAutolink } from '@core/markdownParser/MarkdownParser.js';
import { getDiagramTypeId, getDiagramSyntax, tokenizeDiagramLine } from '@core/markdownParser/diagrams/Diagrams.js';

/**
 * EditorTokenizer - line based Markdown tokenizer for the editor highlighting.
 *
 * Every line is tokenized on its own with the state the previous line ended with
 * (open code fence, open comment, open property block), so the highlighter only
 * has to re-tokenize changed lines. Returns HTML with `ehl-<token>` classes,
 * the token names match EDITOR_COLOR_TOKENS in @common/EditorColors.js.
 * The syntax follows @core/markdownParser/MarkdownParser.js.
 * Tag markers: `ehl-tag`, names `ehl-tag-name` + `data-tag` (@common/TagColors.js).
 */

/**
 * @typedef {Object} LineState
 * @property {string|null} fence - backticks of the open code fence
 * @property {string|null} diagram - type id while the open code fence is a diagram block with its own syntax
 * @property {boolean} comment   - inside <!-- -->
 * @property {boolean} props     - inside a multi-line property block { ... }
 * @property {number} quote      - levels of the quote the line before is in (a callout type only counts in the first line)
 */

/** @type {LineState} */
export const INITIAL_LINE_STATE = Object.freeze({ fence: null, diagram: null, comment: false, props: false, quote: 0 });

/** @returns {string} compares two line states */
export function lineStateKey(state) {
  return `${state.fence ?? ''}|${state.diagram ?? ''}|${state.comment ? 1 : 0}|${state.props ? 1 : 0}|${state.quote}`;
}

const FENCE_REGEX = /^([ \t]*)(`{3,})([\w#+.-]+(?::[\w#+.-]+)?)?(.*)$/;
const HEADING_REGEX = /^(#{1,6})( .*)$/;
const HR_REGEX = /^---[ \t]*$/;
const TOC_REGEX = /^[ \t]*\[toc\][ \t]*$/i;
const SECTION_REGEX = /^([ \t]*:::)(?!:)(.*)$/;
const FOOTNOTE_DEF_REGEX = /^(\[\^[^\]\s]+\]:)(.*)$/;
// like Blockquotes.js of the parser: all levels, then a space or the end
const QUOTE_REGEX = /^((?:> ?)*>)(?: (.*))?$/;
const LIST_REGEX = /^([ \t]*)([-*]|\d+\.|n\.)( .*)$/;
const CHECK_MARK_REGEX = /^ (\[[ xX]\])(?= |$)/;
const TABLE_REGEX = /^[ \t]*\|/;
const PROPERTY_LINE_REGEX = /^([ \t]*)\{(.*)\}([ \t]*)$/;
const PROPERTY_OPEN_REGEX = /^[ \t]*\{[ \t]*$/;
const PROPERTY_CLOSE_REGEX = /^[ \t]*\}[ \t]*$/;
const BLANK_REGEX = /^[ \t]*$/;
/** Tokens of a diagram text (DiagramSyntax.js) -> editor color tokens; others stay `code-block`. */
const DIAGRAM_TOKENS = {
  keyword: 'property',
  name: 'ref',
  number: 'code',
  operator: 'markup',
  text: 'property-value',
  comment: 'comment',
};
const PROPERTY_TOKEN_REGEX = /([a-zA-Z][\w-]*)(?:(=)("[^"\n]*"|[^\s;"]+))?/g;
// same marker syntax as @core/tags/TagFilter.js
const TAG_OPEN_REGEX = /^(<!--[ \t]*tag[ \t]*:)([\s\S]*?)(-->)$/i;
const TAG_CLOSE_REGEX = /^<!--[ \t]*\/[ \t]*tag[ \t]*-->$/i;
const TAG_EXPRESSION_TOKEN_REGEX = /([A-Za-z][A-Za-z0-9_-]*)|(&&|\|\||[!()])/g;

/**
 * Lines that open a block without a matching end: a code fence or comment still open at the
 * end, a multi-line property block ended by a blank line or the end, a `::: Title` section
 * without its `:::`. Uses the states of the tokenized lines.
 * @param {string[]} lines
 * @param {(lineIndex: number) => LineState} getStartState - state at the start of a line
 * @param {(lineIndex: number) => LineState} getEndState - state at the end of a line
 * @returns {Set<number>}
 */
export function findUnclosedLines(lines, getStartState, getEndState) {
  const unclosed = new Set();
  const sections = [];
  let fenceStart = -1;
  let commentStart = -1;
  let propsStart = -1;

  for (let i = 0; i < lines.length; i++) {
    const start = getStartState(i);
    const end = getEndState(i);
    if (!end)
      break;

    if (!start.fence && end.fence)
      fenceStart = i;
    if (!start.comment && end.comment)
      commentStart = i;

    if (!start.props && end.props)
      propsStart = i;
    else if (start.props && !end.props && !PROPERTY_CLOSE_REGEX.test(lines[i]))
      unclosed.add(propsStart);

    if (!start.fence && !start.comment && !start.props) {
      const section = lines[i].match(SECTION_REGEX);
      if (section && section[2].trim())
        sections.push(i);
      else if (section && !section[2].trim())
        sections.pop();
    }
  }

  const last = lines.length ? getEndState(lines.length - 1) : null;
  if (last?.fence && fenceStart >= 0)
    unclosed.add(fenceStart);
  if (last?.comment && commentStart >= 0)
    unclosed.add(commentStart);
  if (last?.props && propsStart >= 0)
    unclosed.add(propsStart);
  sections.forEach(i => unclosed.add(i));
  return unclosed;
}

// ~~text~~ and ==text== count as one piece inside of bold / italic, like in parseInlineFormatting(),
// **text** inside of italic too
const _strikeSource = (char, name) => `(?<!~)~~(?![\\s~])(${name}(?:${char})+?)(?<![\\s~\\\\])~~(?!~)`;
const _markSource = (char, name) => `(?<!=)==(?![\\s=])(${name}(?:${char})+?)(?<![\\s=\\\\])==(?!=)`;
// table cell: ends at a `|`, except an escaped one or one in inline code / [[slug|Text]]
const _cellChar = without => `\\\\.|\`[^\`|]*\\|[^\`]*\`|\\|(?=[^[\\n]*\\]\\])|[^|\\\\${without}]`;
const _textChar = without => without ? `[^${without}]` : '.';
const _boldSource = char => `\\*\\*(?!\\*)(?:${char})+?(?<!\\\\)\\*\\*`;
// one fixed match (lookahead + backreference), otherwise unclosed markers backtrack exponentially
const _piece = (name, source) => `(?=(?<${name}>${source}))\\k<${name}>`;

/** @param {(without: string) => string} charSource - one character of formatted text, except the given ones */
function _buildInlineSource(charSource) {
  const char = charSource('');
  const wrapped = `(?:${_strikeSource(char, '?:')}|${_markSource(char, '?:')})`;
  const bold = _boldSource(char);
  const _emphasisText = (name, without = '') => `(?:${_piece(name, wrapped)}|(?!${wrapped})(?:${charSource(without)}))`;

  return [
    // backslash + ASCII punctuation, like ESCAPE_REGEX of the parser (also stops `\<!--` from opening a comment)
    '(?<escape>\\\\[!-\\/:-@\\[-`{-~])',
    '(?<comment><!--)',
    // embed {props}![alt](target "title"), like EMBED_SOURCE_REGEX of the parser (before code: {props} of inline code)
    '(?<embedProps>\\{[^{}\\n]*\\})?(?<embed>!)\\[(?<embedAlt>(?:\\\\.|[^\\]\\n\\\\])*)\\](?<embedOpen>\\(\\s*)'
      + '(?<embedTarget><[^>\\n]*>|[^\\s)]+)(?<embedTitle>\\s+"[^"\\n]*")?(?<embedClose>\\s*\\))',
    '(?<codeProps>\\{[^{}\\n]*\\})?(?<ticks>`+)(?<code>.*?)\\k<ticks>(?!`)',
    '\\[\\[(?<slug>[^\\]|\\n]+?)(?:\\|[^\\]\\n]*)?\\]\\]',
    '(?<anchor>\\{#[a-z0-9-]+\\})',
    '\\[\\^(?<footnote>[^\\]\\s]+)\\]',
    '\\[(?<linkText>[^\\]]+)\\]\\((?<linkUrl>[^)]+)\\)',
    `(?<autolink>${AUTOLINK_SOURCE})`,
    // check mark anywhere, like CHECK_MARK_REGEX of the parser (a link wins)
    '(?<!\\[)(?<checkMark>\\[[ xX]\\])(?![(\\]])',
    // the closing marker must not be escaped (`*a\*` is no italic)
    `\\*\\*\\*(?<boldItalic>${_emphasisText('pieceA')}+?)` + '(?<!\\\\)\\*\\*\\*',
    `\\*\\*(?<bold>${_emphasisText('pieceB')}+?)` + '(?<!\\\\)\\*\\*',
    // bold inside of italic: `*a **b** c*`
    `\\*(?<italic>(?:${_piece('pieceC', bold)}|${_emphasisText('pieceD', '*')})+?)(?<!\\\\)(?!${bold})\\*`,
    `(?<![\\w])_(?<underscore>${_emphasisText('pieceE', '_')}+?)` + '(?<!\\\\)_(?![\\w])',
    _strikeSource(char, '?<strike>'),
    _markSource(char, '?<mark>'),
    '(?<!\\\\)(?<pipe>\\|)',
  ].join('|');
}

const INLINE_SOURCE = _buildInlineSource(_textChar);
const TABLE_INLINE_SOURCE = _buildInlineSource(_cellChar);

/**
 * @param {string} line
 * @param {LineState} state - state at the start of the line
 * @param {object} [options]
 * @param {(slug: string) => string|null} [options.getRefError] - why a [[slug]] link is broken (null = fine); broken links
 *   are marked, the text is their tooltip
 * @param {(label: string) => boolean} [options.isFootnoteValid] - [^label] references without a definition (false) are marked
 * @param {boolean} [options.unclosed] - the line opens a block that is never closed (code fence, `:::` section,
 *   multi-line property block, comment): its opening marker is marked like a broken link (see findUnclosedLines)
 * @param {(name: string) => { unknown: boolean, description: string }} [options.getTagInfo]
 * @param {Array<string|null>|null} [options.tagMarkerIssues] - problem of the n-th tag marker (missing / extra end)
 * @param {(target: string) => string|null} [options.getEmbedError] - why the target of an embed is broken (null = fine)
 * @returns {{ html: string, state: LineState }} state at the end of the line
 */
export function tokenizeLine(line, state, {
  getRefError = () => null,
  isFootnoteValid = () => true,
  unclosed = false,
  getTagInfo = () => ({ unknown: false, description: '' }),
  tagMarkerIssues = null,
  getEmbedError = () => null,
} = {}) {
  const ctx = { state: { ...state }, getRefError, isFootnoteValid, unclosed, table: false, getTagInfo, tagMarkerIssues, tagMarker: 0, getEmbedError };
  return { html: _line(line, ctx), state: ctx.state };
}

function _line(line, ctx) {
  const state = ctx.state;

  if (state.fence) {
    const close = _findFence(line, state.fence);
    if (close < 0)
      return _fenceContent(line, state.diagram);

    const ticks = state.fence;
    const content = _fenceContent(line.slice(0, close), state.diagram);
    state.fence = null;
    state.diagram = null;
    return content
      + _span('markup', ticks)
      + _inline(line.slice(close + ticks.length), ctx);
  }

  if (state.comment) {
    const end = line.indexOf('-->');
    if (end < 0)
      return _span('comment', line);

    state.comment = false;
    return _span('comment', line.slice(0, end + 3)) + _inline(line.slice(end + 3), ctx);
  }

  if (state.props) {
    if (PROPERTY_CLOSE_REGEX.test(line)) {
      state.props = false;
      return _span('markup', line);
    }
    // like the parser: a blank line ends an unclosed block
    if (BLANK_REGEX.test(line)) {
      state.props = false;
      return escapeHTML(line);
    }
    return _properties(line);
  }

  return _block(line, ctx);
}

function _block(line, ctx) {
  const quoteBefore = ctx.state.quote;
  ctx.state.quote = 0;

  const fence = line.match(FENCE_REGEX);
  if (fence) {
    const [, indent, ticks, lang = '', after] = fence;
    const head = escapeHTML(indent) + _span('markup', ticks) + _span('code-block', lang);
    const close = _findFence(after, ticks);
    if (close < 0) {
      ctx.state.fence = ticks;
      const diagram = getDiagramTypeId(lang);
      ctx.state.diagram = getDiagramSyntax(diagram) ? diagram : null;
      const openHead = ctx.unclosed ? escapeHTML(indent) + _missingEnd(ticks, ticks) + _span('code-block', lang) : head;
      return openHead + _span('code-block', after);
    }
    return head
      + _span('code-block', after.slice(0, close))
      + _span('markup', ticks)
      + _inline(after.slice(close + ticks.length), ctx);
  }

  const propertyLine = line.match(PROPERTY_LINE_REGEX);
  if (propertyLine && !propertyLine[2].startsWith('#')) {
    const [, indent, content, trail] = propertyLine;
    return escapeHTML(indent) + _span('markup', '{') + _properties(content) + _span('markup', '}') + escapeHTML(trail);
  }

  if (PROPERTY_OPEN_REGEX.test(line)) {
    ctx.state.props = true;
    return ctx.unclosed ? _missingEnd(line, '}') : _span('markup', line);
  }

  const heading = line.match(HEADING_REGEX);
  if (heading)
    return `<span class="ehl-heading">${_span('markup', heading[1])}${_inline(heading[2], ctx)}</span>`;

  if (HR_REGEX.test(line) || TOC_REGEX.test(line))
    return _span('markup', line);

  // ::: Title opens a collapsible section, ::: alone closes it
  const section = line.match(SECTION_REGEX);
  if (section)
    return (ctx.unclosed ? _missingEnd(section[1], ':::') : _span('markup', section[1])) + (section[2] ? `<span class="ehl-heading">${_inline(section[2], ctx)}</span>` : '');

  const footnote = line.match(FOOTNOTE_DEF_REGEX);
  if (footnote)
    return _span('ref', footnote[1]) + _inline(footnote[2], ctx);

  const quote = line.match(QUOTE_REGEX);
  if (quote) {
    const levels = quote[1].match(/>/g).length;
    const isFirst = levels > quoteBefore;
    const content = quote[2] === undefined ? '' : ` ${_quoteContent(quote[2], isFirst, ctx)}`;
    // blank lines at the start don't count
    ctx.state.quote = isFirst && !quote[2]?.trim() ? quoteBefore : levels;
    return `<span class="ehl-quote">${_span('markup', quote[1])}${content}</span>`;
  }

  const list = line.match(LIST_REGEX);
  if (list) {
    // check mark `[ ]` / `[x]` directly after the marker
    const check = list[3].match(CHECK_MARK_REGEX);
    if (check)
      return escapeHTML(list[1]) + _span('list', list[2]) + ' ' + _span('list', check[1]) + _inline(list[3].slice(check[0].length), ctx);
    return escapeHTML(list[1]) + _span('list', list[2]) + _inline(list[3], ctx);
  }

  ctx.table = TABLE_REGEX.test(line);
  return _inline(line, ctx);
}

/** Blocks that work inside of a quote, the others (properties, [toc], sections, footnotes) are text there. */
function _quoteContent(text, isFirst, ctx) {
  const callout = isFirst ? text.match(CALLOUT_LINE_REGEX) : null;
  if (callout) {
    const type = text.slice(0, callout[1].length + 3);
    return _span('property', type) + `<span class="ehl-heading">${_inline(text.slice(type.length), ctx)}</span>`;
  }

  const isBlock = [FENCE_REGEX, HEADING_REGEX, HR_REGEX, LIST_REGEX, TABLE_REGEX].some(regex => regex.test(text));
  return isBlock ? _block(text, ctx) : _inline(text, ctx);
}

/** Text inside a code fence; the text of a diagram gets its own tokens. */
function _fenceContent(text, diagram) {
  if (!diagram)
    return _span('code-block', text);
  return tokenizeDiagramLine(diagram, text).map(([type, part]) => _span(DIAGRAM_TOKENS[type] ?? 'code-block', part)).join('');
}

function _inline(text, ctx) {
  if (!text)
    return '';

  // own instance: _inline() is called recursively for bold/italic/link text
  const regex = new RegExp(ctx.table ? TABLE_INLINE_SOURCE : INLINE_SOURCE, 'g');
  let html = '';
  let last = 0;
  let match;

  while ((match = regex.exec(text))) {
    html += escapeHTML(text.slice(last, match.index));
    const groups = match.groups;
    last = match.index + match[0].length;

    if (groups.escape) {
      html += _span('escape', match[0]);
    } else if (groups.comment) {
      const end = text.indexOf('-->', match.index + 4);
      if (end < 0) {
        ctx.state.comment = true;
        if (ctx.unclosed)
          return html + _missingEnd('<!--', '-->') + _span('comment', text.slice(match.index + 4));
        return html + _span('comment', text.slice(match.index));
      }
      const comment = text.slice(match.index, end + 3);
      html += _tagMarker(comment, ctx) ?? _span('comment', comment);
      last = end + 3;
      regex.lastIndex = last;
    } else if (groups.embed) {
      html += _embed(groups, ctx);
    } else if (groups.ticks) {
      if (groups.codeProps)
        html += _span('markup', '{') + _properties(groups.codeProps.slice(1, -1)) + _span('markup', '}');
      html += _span('code', groups.ticks + groups.code + groups.ticks);
    } else if (groups.slug !== undefined) {
      const refError = ctx.getRefError(groups.slug.trim());
      html += refError ? _errorSpan(match[0], refError) : _span('ref', match[0]);
    } else if (groups.anchor) {
      html += _span('anchor', match[0]);
    } else if (groups.footnote !== undefined) {
      html += _span(ctx.isFootnoteValid(groups.footnote) ? 'ref' : 'ref-broken', match[0]);
    } else if (groups.linkText !== undefined) {
      html += _span('markup', '[')
        + `<span class="ehl-link">${_inline(groups.linkText, ctx)}</span>`
        + _span('markup', '](')
        + _span('link-url', groups.linkUrl)
        + _span('markup', ')');
    } else if (groups.autolink) {
      const url = trimAutolink(groups.autolink);
      html += _span('link', url);
      last = match.index + url.length;
      regex.lastIndex = last;
    } else if (groups.checkMark) {
      html += _span('list', match[0]);
    } else if (groups.boldItalic !== undefined) {
      html += _wrap('ehl-bold ehl-italic', '***', groups.boldItalic, ctx);
    } else if (groups.bold !== undefined) {
      html += _wrap('ehl-bold', '**', groups.bold, ctx);
    } else if (groups.italic !== undefined) {
      html += _wrap('ehl-italic', '*', groups.italic, ctx);
    } else if (groups.underscore !== undefined) {
      html += _wrap('ehl-italic', '_', groups.underscore, ctx);
    } else if (groups.strike !== undefined) {
      html += _wrap('ehl-strike', '~~', groups.strike, ctx);
    } else if (groups.mark !== undefined) {
      html += _wrap('ehl-mark', '==', groups.mark, ctx);
    } else if (groups.pipe) {
      html += ctx.table ? _span('table', '|') : '|';
    }
  }

  return html + escapeHTML(text.slice(last));
}

/** `{props}![alt](target "title")`; an invalid `{...}` stays text (like the parser). */
function _embed(groups, ctx) {
  const props = groups.embedProps;
  const inner = props?.slice(1, -1);
  let html = '';
  if (props)
    html += parsePropertyBlock(inner) ? _span('markup', '{') + _properties(inner) + _span('markup', '}') : escapeHTML(props);

  const target = groups.embedTarget;
  const error = ctx.getEmbedError(target);
  return html
    + _span('markup', '![')
    + _span('link', groups.embedAlt)
    + _span('markup', `]${groups.embedOpen}`)
    + (error ? _errorSpan(target, error) : _span('link-url', target))
    + _span('property-value', groups.embedTitle ?? '')
    + _span('markup', groups.embedClose);
}

/** name=value pairs of a property block */
function _properties(text) {
  let html = '';
  let last = 0;

  for (const match of text.matchAll(PROPERTY_TOKEN_REGEX)) {
    const [, name, equals, value] = match;
    html += escapeHTML(text.slice(last, match.index)) + _span('property', name);
    if (equals)
      html += _span('markup', equals) + _span('property-value', value);
    last = match.index + match[0].length;
  }

  return html + escapeHTML(text.slice(last));
}

/** `<!-- tag: EXPR -->` / `<!-- /tag -->`, null for other comments. */
function _tagMarker(comment, ctx) {
  const open = comment.match(TAG_OPEN_REGEX);
  const close = !open && TAG_CLOSE_REGEX.test(comment);
  if (!open && !close)
    return null;

  const issue = ctx.tagMarkerIssues?.[ctx.tagMarker] ?? null;
  ctx.tagMarker++;

  if (close)
    return issue ? _errorSpan(comment, issue) : _span('tag', comment);

  const [, head, expression, end] = open;
  return (issue ? _errorSpan(head, issue) : _span('tag', head))
    + _tagExpression(expression, ctx)
    + _span('tag', end);
}

/** Names (color, description tooltip) and operators. */
function _tagExpression(text, ctx) {
  const parsed = parseTagExpression(text);
  if (parsed.error) {
    const reason = t(`tags.expressionErrors.${parsed.error.code}`);
    return _errorSpan(text, t('tags.invalidExpression', { reason }));
  }

  let html = '';
  let last = 0;
  for (const match of text.matchAll(TAG_EXPRESSION_TOKEN_REGEX)) {
    html += escapeHTML(text.slice(last, match.index));
    last = match.index + match[0].length;

    const [token, name] = match;
    if (!name) {
      html += _span('tag', token);
      continue;
    }

    const info = ctx.getTagInfo(name);
    if (info.unknown) {
      html += _errorSpan(name, t('tags.unknownTag', { name }));
      continue;
    }
    const tooltip = info.description ? ` data-tooltip="${escapeHTML(info.description)}"` : '';
    html += `<span class="ehl-tag-name" data-tag="${normalizeTagName(name)}"${tooltip}>${escapeHTML(name)}</span>`;
  }
  return html + escapeHTML(text.slice(last));
}

function _wrap(className, marker, inner, ctx) {
  return `<span class="${className}">${_span('markup', marker)}${_inline(inner, ctx)}${_span('markup', marker)}</span>`;
}

/** Index of exactly `ticks` (not part of a longer backtick run), -1 if missing. */
function _findFence(text, ticks) {
  const match = new RegExp(`(?<!\`)${ticks}(?!\`)`).exec(text);
  return match ? match.index : -1;
}

function _span(token, text) {
  return text ? `<span class="ehl-${token}">${escapeHTML(text)}</span>` : '';
}

/** Opening marker of a block without an end, with its tooltip. */
function _missingEnd(text, end) {
  return _errorSpan(text, t('editorTools.missingEnd', { end }));
}

/** Text marked like a broken link, with a tooltip (EditorHighlighter shows data-tooltip). */
function _errorSpan(text, message) {
  return `<span class="ehl-ref-broken" data-tooltip="${escapeHTML(message)}">${escapeHTML(text)}</span>`;
}
