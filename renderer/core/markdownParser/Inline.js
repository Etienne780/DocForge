import { escapeHTML } from '@common/Common.js';
import {
  LINK_USAGE_REGEX,
  LINK_ANCHOR_REGEX,
  findLinkBySlug,
  getLinkStatus,
  getLinkAnchorElementId,
  findNodeInProject,
} from '@data/LinkManager.js';
import { resolveAssetLink } from './Embeds.js';

// ─── Inline formatting & links ────────────────────────────────────────────────

// block tags of the earlier transforms (the text itself is escaped), formatting must not reach over them
const BLOCK_TAG_REGEX = /(<(?!br\b|\/?span\b)[^>]*>)/;
// ~~struck~~ or ==marked== text, same rules
const PIECE_REGEX = /(?<!~)~~(?![\s~])(?<struck>.+?)(?<![\s~])~~(?!~)|(?<!=)==(?![\s=])(?<marked>.+?)(?<![\s=])==(?!=)/g;

/**
 * Parses inline formatting: bold, italic, bold+italic, strikethrough, marked text.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseInlineFormatting(ctx) {
  ctx.html = ctx.html.split(BLOCK_TAG_REGEX)
    .map((part, i) => i % 2 ? part : _formatInline(part))
    .join('');
  return ctx;
}

function _formatInline(text) {
  // struck and marked parts are formatted on their own and put back at the end, so the tags are always nested
  const pieces = [];
  const html = text.replace(PIECE_REGEX, (...args) => {
    const { struck, marked } = args.at(-1);
    pieces.push(struck !== undefined
      ? `<del>${_formatInline(struck)}</del>`
      : `<mark class="doc-mark">${_formatInline(marked)}</mark>`);
    return `\x00PIECE${pieces.length - 1}\x00`;
  });

  return _formatEmphasis(html).replace(/\x00PIECE(\d+)\x00/g, (_, i) => pieces[i]);
}

function _formatEmphasis(html) {
  return html
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
    .replace(/(?<![\w])_([^_\n]+?)_(?![\w])/g, '<em>$1</em>');
}

// `[ ]` / `[x]` / `[X]` anywhere in the text. Not part of `[[slug]]` and not
// directly before `(` (a link wins: `[x](url)`, `[ ]\(` is a check mark).
const CHECK_MARK_REGEX = /(?<!\[)\[([ xX])\](?![(\]])/g;

/**
 * Box of a check mark (can't be clicked).
 * @param {boolean} checked
 * @returns {string}
 */
export function buildCheckMarkBox(checked) {
  return `<span class="task-box${checked ? ' task-box--checked' : ''}" aria-hidden="true"></span>`;
}

/**
 * Parses check marks in the text (list items starting with one: Lists.js).
 * Runs after the reference links and before the links.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseCheckMarks(ctx) {
  ctx.html = ctx.html.replace(CHECK_MARK_REGEX, (_, mark) => buildCheckMarkBox(mark !== ' '));
  return ctx;
}

/**
 * Parses markdown links.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseLinks(ctx) {
  ctx.html = ctx.html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, href) => {
    // links to project assets (href is HTML-escaped here)
    const asset = resolveAssetLink(_unescapeHTML(href.trim()), ctx);
    if (asset?.fileNote)
      return `${text} <span class="doc-ref-file">(${escapeHTML(asset.fileNote)})</span>`;
    if (asset?.broken)
      return `<span class="doc-ref doc-ref--broken" title="${escapeHTML(asset.broken)}">${text}</span>`;
    if (asset)
      return `<a class="doc-asset-link" ${asset.attrs}>${text}</a>`;
    return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  });
  return ctx;
}

const _HTML_ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const _unescapeHTML = text => text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => _HTML_ENTITIES[entity]);

/**
 * Parses link anchors: {#name} -> empty span with a unique id.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseLinkAnchors(ctx) {
  ctx.html = ctx.html.replace(LINK_ANCHOR_REGEX, (_, anchor) =>
    `<span class="doc-anchor" id="${escapeHTML(getLinkAnchorElementId(ctx.nodeId ?? 'node', anchor))}"></span>`);
  return ctx;
}

/**
 * Parses reference links: [[slug]] / [[slug|Text]], resolved via project.links.
 * Broken or unknown links are rendered as non-clickable spans with the reason as title.
 * @param {ParseContext} ctx
 * @returns {ParseContext}
 */
export function parseReferenceLinks(ctx) {
  ctx.html = ctx.html.replace(LINK_USAGE_REGEX, (match, rawSlug, label) => {
    const slug = rawSlug.trim();
    const link = findLinkBySlug(ctx.project, slug);
    // label is already HTML-escaped by escape-html
    const text = label?.trim() || (link ? escapeHTML(link.name) : escapeHTML(match));

    if (!link)
      return `<span class="doc-ref doc-ref--broken" title="${escapeHTML(`Unknown link '${slug}'`)}">${text}</span>`;

    // export copies (ExportHelper): targets in other files or not exported
    const exported = ctx.project?.exportLinks?.(link) ?? null;
    if (exported?.missing)
      return text;
    // PDF: links between files don't work, the file is named
    if (exported?.fileNote)
      return `${text} <span class="doc-ref-file">(${escapeHTML(exported.fileNote)})</span>`;
    if (exported?.broken)
      return `<span class="doc-ref doc-ref--broken" title="${escapeHTML(exported.broken)}">${text}</span>`;
    if (exported?.href)
      return `<a class="doc-ref" href="${escapeHTML(exported.href)}" data-ref-file="${escapeHTML(exported.file)}" data-ref-hash="${escapeHTML(exported.hash)}" title="${escapeHTML(exported.title)}">${text}</a>`;

    const status = getLinkStatus(ctx.project, link);
    if (!status.ok)
      return `<span class="doc-ref doc-ref--broken" title="${escapeHTML(status.reason)}">${text}</span>`;

    const nodeId = escapeHTML(link.target.nodeId);
    const anchorAttr = link.target.anchor
      ? ` data-ref-anchor="${escapeHTML(getLinkAnchorElementId(link.target.nodeId, link.target.anchor))}"`
      : '';
    // tooltip: the entry the link opens (+ anchor)
    const targetName = findNodeInProject(ctx.project, link.target.nodeId)?.node.name ?? '';
    const title = link.target.anchor ? `${targetName} #${link.target.anchor}` : targetName;
    return `<a class="doc-ref" href="#${nodeId}" data-ref-node="${nodeId}"${anchorAttr} title="${escapeHTML(title)}">${text}</a>`;
  });
  return ctx;
}
