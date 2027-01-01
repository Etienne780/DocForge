import { escapeHTML } from '@common/Common.js';

// ─── Automatic links (https://...) ──────────────────────────────────────────────
// A web address in the text becomes a link. Addresses are taken out before the inline
// formatting, so `_` and `*` in them stay, and put back before footnotes and [toc].
// The same goes for the targets of [text](target) links, put back before `links`.

// ends at spaces, quotes, `|`, backticks, backslashes, placeholders of the parser (control characters,
// tag marks) and in front of `[^1]`, `[[slug]]` and `{#anchor}`. Works on plain and HTML-escaped text.
/** Regex source of an address, see trimAutolink() for its end. */
export const AUTOLINK_SOURCE = '(?<![A-Za-z0-9])https?:\\/\\/(?=[A-Za-z0-9\\u00C0-\\uD7FF])'
  + '(?:(?!\\[[\\^\\[]|\\{#|&(?:lt|gt|quot);)[^\\s<>"`|\\\\\\x00-\\x1F\\uE000-\\uF8FF])+';

// HTML tags and [[slug|Text]] are skipped, [text](target) like in parseLinks()
const SCAN_REGEX = new RegExp(`<[^>]*>|(\\[[^\\]]+\\]\\()([^)]+)\\)|\\[\\[[^\\]\\n]*\\]\\]|(${AUTOLINK_SOURCE})`, 'g');
// `==` of a marked text that is still open in front of the address (see PIECE_REGEX in Inline.js)
const MARK_OPEN_REGEX = /(?<!=)==(?![\s=])(?:(?!==).)*$/;
const BRACKETS = { ')': '(', ']': '[', '}': '{' };

/**
 * Removes what belongs to the sentence from the end of an address: punctuation,
 * formatting markers and closing brackets without an opening one.
 * @param {string} url
 * @returns {string}
 */
export function trimAutolink(url) {
  const count = {};
  for (const char of url)
    count[char] = (count[char] ?? 0) + 1;

  let end = url.length;
  for (; end > 0; end--) {
    const char = url[end - 1];
    if (/[.,:;!?'*_~]/.test(char))
      continue;
    const open = BRACKETS[char];
    if (!open || (count[open] ?? 0) >= count[char])
      break;
    count[char]--;
  }
  return url.slice(0, end);
}

/**
 * Replaces the addresses by \x00AUTOLINK<i>\x00 and the link targets by \x00LINKTARGET<i>\x00.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function extractAutolinks(ctx) {
  if (!ctx.html.includes('://') && !ctx.html.includes(']('))
    return ctx;

  ctx.html = ctx.html.replace(SCAN_REGEX, (match, linkHead, target, address, offset, html) => {
    if (linkHead)
      return `${linkHead}\x00LINKTARGET${ctx.linkTargets.push(target) - 1}\x00)`;
    if (!address)
      return match;
    const text = address.replace(/&amp;/g, '&');
    let url = trimAutolink(text);
    // `==https://example.com==`
    const close = url.indexOf('==');
    if (close > 0 && MARK_OPEN_REGEX.test(html.slice(html.lastIndexOf('\n', offset - 1) + 1, offset)))
      url = trimAutolink(url.slice(0, close));
    ctx.autolinks.push(url);
    return `\x00AUTOLINK${ctx.autolinks.length - 1}\x00${escapeHTML(text.slice(url.length))}`;
  });
  return ctx;
}

/**
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function restoreLinkTargets(ctx) {
  if (ctx.linkTargets.length)
    ctx.html = ctx.html.replace(/\x00LINKTARGET(\d+)\x00/g, (_, i) => ctx.linkTargets[i]);
  return ctx;
}

/**
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function restoreAutolinks(ctx) {
  if (ctx.autolinks.length) {
    ctx.html = ctx.html.replace(/\x00AUTOLINK(\d+)\x00/g, (_, i) => {
      const url = escapeHTML(ctx.autolinks[i]);
      return `<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
    });
  }
  return ctx;
}
