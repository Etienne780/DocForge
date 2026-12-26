// Embeds: `![alt](target)` shows a preview of the target (EmbedTypes.js), with
// inline properties directly in front: `{float=left width=200}![alt](assets/x.png)`.
//
// `embeds` runs after the inline code is extracted (code stays code) and replaces
// every embed by \x00EMBED<i>\x00. An embed-only line becomes its own block
// (`<div class="embed-line">`, see parseParagraphs): one embed alone (\x00EMBEDB<i>\x00)
// is a block, several (\x00EMBEDL<i>\x00) stand side by side. The others stay in the
// text. restoreEmbedsAsync renders them after the code blocks.
//
// Per-embed values (sizes, clip) are generated CSS rules (no inline styles, CSP):
// registerEmbedRule() gives a class `emb-<hash>`, buildEmbedCss(html) the rules a document uses.

import { hashString, escapeHTML } from '@common/Common.js';
import { session } from '@core/SessionState.js';
import { PROJECT_ASSETS_DIR } from '@core/AppMeta.js';
import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { getFileExtension } from '@core/Path.js';
import { findAssetByName, decodeAssetName } from '@data/AssetManager.js';
import { getAssetCache } from '@data/AssetCache.js';
import { parsePropertyBlock, findPropertyBlockAbove } from './Properties.js';
import { unescapeText } from './Escapes.js';
import { isBlankLine } from './ParserUtils.js';
import { resolveEmbedType, renderEmbedCard, getEmbedTextLanguage, buildAssetLinkAttrs } from './EmbedTypes.js';

// {props}? ![alt](<target> "title"?)
const EMBED_REGEX = /(\{[^{}\n]*\})?!\[([^\]\n]*)\]\(\s*(<[^>\n]*>|[^\s)]+)(?:\s+"([^"\n]*)")?\s*\)/g;
// in the editor the escapes are still written: `\]` in the alt text, `\![` is no embed
const EMBED_SOURCE_REGEX = /(\{[^{}\n]*\})?(?<!\\)!\[((?:\\.|[^\]\n\\])*)\]\(\s*(<[^>\n]*>|[^\s)]+)(?:\s+"([^"\n]*)")?\s*\)/g;
// a normal link as written: `[text](<target> "title"?)`, not after `!` (embed) or `\`
const LINK_SOURCE_REGEX = /(?<![!\\])\[((?:\\.|[^\]\n\\])*)\]\(\s*(<[^>\n]*>|[^\s)]+)(?:\s+"([^"\n]*)")?\s*\)/g;
const EMBED_PLACEHOLDER_REGEX = /\x00EMBED([BL]?)(\d+)\x00/g;
const INLINE_CODE_PLACEHOLDER_REGEX = /\x00INLINECODE(\d+)\x00/g;

/** A line of only embeds, split out of its paragraph (parseParagraphs). */
export const EMBED_LINE_REGEX_SOURCE = '^(?:[ \\t]*\\x00EMBED\\d+\\x00)+[ \\t]*$';
const EMBED_ONLY_SEGMENT_REGEX = /^(?:\s*\x00EMBED\d+\x00)+\s*$/;
// placeholder line of a property block (extractPropertyBlocks) directly above
const PROPERTIES_ABOVE_REGEX = /(?:^|\n)\x03P(\d+)\x03\n[ \t]*$/;

/**
 * The target of an embed.
 * @param {string} raw - as written, <...> allowed
 * @param {Object|null} project
 * @returns {import('./EmbedTypes.js').EmbedTarget}
 */
export function resolveEmbedTarget(raw, project) {
  const href = raw.replace(/^<|>$/g, '').trim();
  const ext = getFileExtension;
  const decode = decodeAssetName;

  if (href.toLowerCase().startsWith(`${PROJECT_ASSETS_DIR}/`)) {
    const name = decode(href.slice(PROJECT_ASSETS_DIR.length + 1));
    const asset = findAssetByName(project, name);
    return { kind: 'asset', href, name, ext: ext(name), mime: asset?.mime ?? getMimeTypeByFileName(name), asset };
  }

  if (/^https?:\/\//i.test(href)) {
    let url = null;
    try { url = new URL(href); } catch { /* stays a plain target */ }
    if (url) {
      const name = decode(url.pathname.split('/').filter(Boolean).pop() ?? '') || url.hostname;
      return { kind: 'url', href, name, ext: ext(url.pathname), mime: getMimeTypeByFileName(url.pathname), asset: null, domain: url.hostname };
    }
  }

  return { kind: 'other', href, name: decode(href.split('/').pop() ?? href), ext: ext(href), mime: '', asset: null };
}

/**
 * Preview type of an embed as written, null if its target isn't found (an unknown asset or path).
 * @param {string} rawTarget - as in the Markdown (<> and escapes included)
 * @param {Object} props
 * @param {Object} project
 * @returns {import('./EmbedTypes.js').EmbedType|null}
 */
export function resolveEmbedSourceType(rawTarget, props, project) {
  const target = resolveEmbedTarget(unescapeText(rawTarget), project);
  if (target.kind === 'other' || (target.kind === 'asset' && !target.asset))
    return null;
  return resolveEmbedType(target, props, { project });
}

/**
 * Assets of an export file (`project.exportAssets`, see ExportHelper), else the cache of the
 * open project (also for its copies, they share its session), none for other projects.
 */
function _defaultAssets(project) {
  if (project?.exportAssets)
    return project.exportAssets;
  const open = session.get('openProject');
  return project && open && (project === open || (project.session && project.session === open.session)) ? getAssetCache(open) : null;
}

/**
 * A Markdown link to an asset (`[text](assets/name)`), null for other targets.
 * Export: attributes to the file, PDF: the file name (fileNote); in the app `data-asset-link`
 * (the editor opens the asset); a missing asset: broken.
 * @param {string} href - as written, `<...>` allowed
 * @param {Object} ctx - parse context
 * @returns {{ attrs?: string, fileNote?: string, broken?: string }|null}
 */
export function resolveAssetLink(href, ctx) {
  const target = resolveEmbedTarget(href, ctx.project);
  if (target.kind !== 'asset')
    return null;
  const assets = ctx.assets ?? _defaultAssets(ctx.project);
  if (!target.asset || (assets?.getLink && assets.isMissing(target.asset.id)))
    return { broken: 'Asset not found' };
  if (assets?.getLink) {
    const link = assets.getLink(target.asset.id);
    return link ? { attrs: buildAssetLinkAttrs(link) } : { fileNote: target.asset.name };
  }
  return { attrs: `href="#" data-asset-link="${escapeHTML(target.asset.id)}" title="${escapeHTML(target.asset.name)}"` };
}

/**
 * Properties of a property block directly above an embed that is alone on its line.
 * @param {string} text
 * @param {number} start - index of the embed (its `{props}` included)
 * @param {number} end - index after it
 * @param {function(string): (Object|null)} getAbove - properties from the text before the line
 * @returns {Object<string, string|true>}
 */
function _propsAboveEmbedLine(text, start, end, getAbove) {
  const lineEnd = text.indexOf('\n', end);
  if (!isBlankLine(text.slice(end, lineEnd === -1 ? text.length : lineEnd)))
    return {};
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  if (!isBlankLine(text.slice(lineStart, start)))
    return {};
  return getAbove(lineStart)?.props ?? {};
}

/**
 * Replaces embeds by placeholders (ctx.embeds[i]). A {...} in front that isn't
 * valid property syntax stays text. An embed alone on its line also takes a property
 * block above it (the {...} in front wins).
 * @param {import('./MarkdownParser.js').ParseContext} ctx
 * @returns {import('./MarkdownParser.js').ParseContext}
 */
export function extractEmbeds(ctx) {
  if (!ctx.html.includes('!['))
    return ctx;

  const plain = text => unescapeText((text ?? '').replace(INLINE_CODE_PLACEHOLDER_REGEX, (_, i) => ctx.inlineCodes[i]?.code ?? ''));

  const blockAbove = lineStart => {
    const placeholder = ctx.html.slice(0, lineStart).match(PROPERTIES_ABOVE_REGEX);
    return placeholder ? ctx.properties[placeholder[1]] : null;
  };

  ctx.html = ctx.html.replace(EMBED_REGEX, (match, propsText, alt, target, title, offset) => {
    const properties = propsText ? parsePropertyBlock(propsText.slice(1, -1)) : null;
    const above = _propsAboveEmbedLine(ctx.html, offset + (propsText && !properties ? propsText.length : 0), offset + match.length, blockAbove);
    const props = {};
    for (const [name, value] of Object.entries({ ...above, ...properties?.props }))
      props[name] = typeof value === 'string' ? plain(value) : value;

    const i = ctx.embeds.length;
    ctx.embeds.push({
      props,
      alt: plain(alt),
      title: title ? plain(title) : '',
      target: resolveEmbedTarget(plain(target), ctx.project),
    });
    return `${properties ? '' : propsText ?? ''}\x00EMBED${i}\x00`;
  });

  if (ctx.embeds.length && ctx.assets === null)
    ctx.assets = _defaultAssets(ctx.project);
  return ctx;
}

/**
 * Wraps a paragraph segment of only embeds into its own block, null for other segments.
 * Only floating embeds: `embed-line--float` (takes no space, the text around stays one paragraph).
 * @param {string} segment - trimmed
 * @param {Object[]} embeds - ctx.embeds
 * @returns {string|null}
 */
export function wrapEmbedLine(segment, embeds) {
  if (!EMBED_ONLY_SEGMENT_REGEX.test(segment))
    return null;
  const indices = [...segment.matchAll(/\x00EMBED(\d+)\x00/g)].map(m => m[1]);
  const mark = indices.length === 1 ? 'B' : 'L';
  const float = indices.every(i => FLOATS.includes(embeds[i]?.props.float));
  return `<div class="embed-line${float ? ` ${EMBED_LINE_FLOAT_CLASS}` : ''}">`
    + `${segment.replace(/\x00EMBED(\d+)\x00/g, `\x00EMBED${mark}$1\x00`)}</div>`;
}

export const EMBED_LINE_FLOAT_CLASS = 'embed-line--float';

const ALIGNS = ['left', 'center', 'right'];
const FLOATS = ['left', 'right'];

/**
 * Renders one embed.
 * @param {Object} embed - entry of ctx.embeds
 * @param {''|'B'|'L'} line - '': in the text, B: alone on its line, L: on a line of only embeds
 * @param {Object} ctx
 * @returns {Promise<string>}
 */
async function renderEmbed(embed, line, ctx) {
  // block elements (figure, code) only outside of the text
  const ownLine = line !== '';
  const { props, target } = embed;
  const align = ALIGNS.includes(props.align) ? props.align : null;
  const float = FLOATS.includes(props.float) ? props.float : null;
  const display = props.display === 'block' || props.display === 'inline'
    ? props.display
    : (align || line === 'B' ? 'block' : 'inline');

  const env = {
    embed,
    ctx,
    markup: ownLine ? 'block' : 'inline',
    display,
    classes: (extra = []) => [
      'embed',
      `embed--${display}`,
      align && display === 'block' ? `embed--align-${align}` : '',
      float ? `embed--float-${float}` : '',
      ...extra,
    ].filter(Boolean).join(' '),
    rule: registerEmbedRule,
  };

  const missing = () => target.kind === 'other'
    || (target.kind === 'asset' && (!target.asset || !!ctx.assets?.isMissing?.(target.asset.id)));
  if (missing())
    return renderEmbedCard(env, { missing: true });

  const type = resolveEmbedType(target, props, ctx);
  try {
    const html = await type.render(env);
    if (html)
      return html;
  } catch (error) {
    console.warn(`[Embeds] ${type.id} preview of '${target.href}' failed:`, error);
  }
  return renderEmbedCard(env, { missing: missing() });
}

/**
 * Puts the rendered embeds in place of their placeholders.
 * @param {import('./MarkdownParser.js').ParseContext} ctx
 * @returns {Promise<import('./MarkdownParser.js').ParseContext>}
 */
export async function restoreEmbedsAsync(ctx) {
  if (!ctx.embeds.length)
    return ctx;

  const found = [...ctx.html.matchAll(EMBED_PLACEHOLDER_REGEX)];
  const rendered = await Promise.all(found.map(([, block, i]) => renderEmbed(ctx.embeds[i], block, ctx)));
  let n = 0;
  ctx.html = ctx.html.replace(EMBED_PLACEHOLDER_REGEX, () => rendered[n++]);
  return ctx;
}

// ─── Generated CSS ───────────────────────────────────────────────────────────

/** class -> CSS rule text */
const _rules = new Map();

/**
 * @param {string} css - rules, `&` stands for the element
 * @returns {string} class of the element, `emb-<hash>` (same CSS, same class)
 */
export function registerEmbedRule(css) {
  const cls = `emb-${hashString(css)}`;
  if (!_rules.has(cls))
    _rules.set(cls, css.replaceAll('&', `.${cls}`));
  return cls;
}

/**
 * The generated rules a document uses.
 * @param {string} html
 * @returns {string} CSS, '' if none
 */
export function buildEmbedCss(html) {
  const classes = new Set(html.match(/\bemb-[0-9a-z]+\b/g) ?? []);
  return [...classes].map(cls => _rules.get(cls)).filter(Boolean).join('\n');
}

// ─── Editor ──────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} EmbedSource
 * @property {number} start - column of the embed (its `{props}` included)
 * @property {number} end   - column after it
 * @property {string|null} propsText - `{...}` as written, null if none
 * @property {Object<string, string|true>} props - an invalid `{...}` in front is not part of the embed
 * @property {string} alt
 * @property {string} target - as written, <...> included
 * @property {string} title
 * @property {boolean} preview - false: a normal link `[text](target)` (options.links)
 */

/**
 * Embeds of one Markdown line (not in inline code), as written (escapes not resolved).
 * @param {string} line
 * @param {{ links?: boolean }} [options] - links: normal links too (preview false), in line order
 * @returns {EmbedSource[]}
 */
export function findEmbedsInLine(line, { links = false } = {}) {
  const code = [...line.matchAll(/(`+)[^\n]*?\1(?!`)/g)].map(m => [m.index, m.index + m[0].length]);
  const inCode = (start, end) => code.some(([from, to]) => start < to && end > from);

  const embeds = [];
  for (const match of line.matchAll(EMBED_SOURCE_REGEX)) {
    const [text, propsText, alt, target, title] = match;
    const properties = propsText ? parsePropertyBlock(propsText.slice(1, -1)) : null;
    // an invalid {...} is text in front of the embed
    const start = match.index + (propsText && !properties ? propsText.length : 0);
    const end = match.index + text.length;
    if (inCode(start, end))
      continue;
    embeds.push({
      start,
      end,
      propsText: properties ? propsText : null,
      props: properties ? { ...properties.props } : {},
      alt,
      target,
      title: title ?? '',
      preview: true,
    });
  }
  if (!links)
    return embeds;

  for (const match of line.matchAll(LINK_SOURCE_REGEX)) {
    const [text, alt, target, title] = match;
    const start = match.index;
    const end = start + text.length;
    if (inCode(start, end) || embeds.some(e => start < e.end && end > e.start))
      continue;
    embeds.push({ start, end, propsText: null, props: {}, alt, target, title: title ?? '', preview: false });
  }
  return embeds.sort((a, b) => a.start - b.start);
}

// ─── Languages ───────────────────────────────────────────────────────────────

/**
 * Syntax definition names of the text embeds in a Markdown text (their
 * highlight styles must be in the document).
 * @param {string} content
 * @param {Object|null} project
 * @returns {string[]}
 */
export function findEmbedLanguages(content, project) {
  if (!content?.includes('!['))
    return [];
  const ctx = { project };
  const names = new Set();
  const blockAbove = lineStart => {
    const lines = content.slice(0, lineStart).split('\n');
    return findPropertyBlockAbove(lines, lines.length - 1);
  };
  for (const match of content.matchAll(EMBED_REGEX)) {
    const [text, propsText, , target] = match;
    const inline = (propsText ? parsePropertyBlock(propsText.slice(1, -1)) : null)?.props;
    const start = match.index + (propsText && !inline ? propsText.length : 0);
    const props = { ..._propsAboveEmbedLine(content, start, match.index + text.length, blockAbove), ...inline };
    const resolved = resolveEmbedTarget(target, project);
    if (resolved.kind === 'other' || resolveEmbedType(resolved, props, ctx).id !== 'text')
      continue;
    const lang = getEmbedTextLanguage(resolved, props, ctx);
    if (lang)
      names.add(lang);
  }
  return [...names];
}
