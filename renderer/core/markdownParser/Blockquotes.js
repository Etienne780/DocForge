import { isBlankLine } from './ParserUtils.js';
import { CALLOUT_CLOSE_HTML, buildCalloutHead } from './Callouts.js';

// ─── Blockquotes (> text) ───────────────────────────────────────────────────────
// Lines in a row that start with `>` are one quote. `>` alone is a blank line in it,
// `> >` / `>>` a quote inside of it. The content goes through the later transforms like
// any other text, so it can have paragraphs, lists, headings, tables and code blocks.
// A quote starting with `[!NOTE]` etc. is a callout (Callouts.js).

/** Start of a quote line: `>` of every level, followed by a space or the end (`>= 5` stays text). */
const QUOTE_LINE_REGEX = /^(?:&gt; ?)*&gt;(?= |$)/;
const QUOTE_LEVEL_REGEX = /^&gt; ?/;
export const BLOCKQUOTE_CLOSE_HTML = '</blockquote>';

/**
 * Turns the quote lines into <blockquote> and its content (after escape-html).
 * The tags are their own segments, parseParagraphs keeps them out of paragraphs.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseBlockquotes(ctx) {
  if (ctx.html.includes('&gt;'))
    ctx.html = _buildQuotes(ctx.html.split('\n')).join('\n');
  return ctx;
}

function _buildQuotes(lines) {
  const out = [];

  for (let i = 0; i < lines.length; i++) {
    if (!QUOTE_LINE_REGEX.test(lines[i])) {
      out.push(lines[i]);
      continue;
    }

    const content = [];
    for (; i < lines.length && QUOTE_LINE_REGEX.test(lines[i]); i++)
      content.push(lines[i].replace(QUOTE_LEVEL_REGEX, ''));

    // no empty lines at the start and end of a quote
    while (content.length && isBlankLine(content[0])) content.shift();
    while (content.length && isBlankLine(content[content.length - 1])) content.pop();

    if (out.length && !isBlankLine(out[out.length - 1]))
      out.push('');

    const callout = content.length ? buildCalloutHead(content[0]) : null;
    if (callout) {
      const body = content.slice(1);
      while (body.length && isBlankLine(body[0])) body.shift();
      out.push(callout.open, '', callout.title, '', ...(body.length ? [..._buildQuotes(body), ''] : []), CALLOUT_CLOSE_HTML);
    } else {
      out.push('<blockquote>', '', ..._buildQuotes(content), '', BLOCKQUOTE_CLOSE_HTML);
    }

    if (i < lines.length && !isBlankLine(lines[i]))
      out.push('');
    i--;
  }

  return out;
}
