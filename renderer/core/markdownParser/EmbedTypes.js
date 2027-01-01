// Preview types of embeds (`![alt](target)`): a type per kind of target, the
// default card for everything else. New types: registerEmbedType().

import { escapeHTML, clamp, normalizeLineEndings } from '@common/Common.js';
import { IMAGE_MIME_TYPES, TEXT_MIME_TYPES } from '@core/MimeTypes.js';
import { findSyntaxDefinitionByName } from '@data/SyntaxDefinitionManager.js';
import { t, hasString } from '@core/i18n/I18n.js';
import { renderCodeExcerpt } from './CodeBlocks.js';

/**
 * @typedef {Object} EmbedTarget
 * @property {'asset'|'url'|'other'} kind
 * @property {string}       href   - the target as written (without <>)
 * @property {string}       name   - asset: file name; url: last path segment or the domain
 * @property {string}       ext    - file extension, lower case, '' if none
 * @property {string}       mime   - asset: asset.mime; url: from the extension
 * @property {Object|null}  asset  - asset entry, null if not in the project
 * @property {string}       [domain] - url
 */

/**
 * @typedef {Object} EmbedRenderEnv
 * @property {Object}  embed     - { props, alt, title, target: EmbedTarget }
 * @property {Object}  ctx       - parse context (project, assets, theme, ...)
 * @property {'block'|'inline'} markup - block: may use block elements (own line), inline: only <span>s
 * @property {'block'|'inline'} display
 * @property {(extra?: string[]) => string} classes - layout classes (display, align, float) + extra
 * @property {(css: string) => string} rule - registers a generated CSS rule (`&` = the element), returns its class
 */

/**
 * @typedef {Object} EmbedType
 * @property {string}   id
 * @property {import('./PropertyDefs.js').PropertyDef[]} properties - own properties (besides the common ones)
 * @property {(target: EmbedTarget, ctx: Object) => boolean} matches - detected for this target
 * @property {(env: EmbedRenderEnv) => string|Promise<string>|null} render - null: render as card
 */

export const EMBED_ALIGNS = Object.freeze(['left', 'center', 'right']);
export const EMBED_FLOATS = Object.freeze(['left', 'right']);
export const EMBED_DISPLAYS = Object.freeze(['block', 'inline']);

const isLength = value => parseEmbedLength(value) !== null;

/**
 * Properties every type takes: layout of the preview box (read in Embeds.js; see CODE_BLOCK_PROPERTIES).
 * @type {import('./PropertyDefs.js').PropertyDef[]}
 */
export const EMBED_COMMON_PROPERTIES = Object.freeze([
  { name: 'width', hasValue: true, valid: isLength },
  { name: 'height', hasValue: true, valid: isLength },
  { name: 'align', values: EMBED_ALIGNS },
  { name: 'float', values: EMBED_FLOATS },
  { name: 'caption', hasValue: true },
  { name: 'display', values: EMBED_DISPLAYS },
  { name: 'as', values: () => getEmbedTypeIds() },
]);

export const EMBED_CARD_TYPE = 'card';

/** @type {EmbedType[]} checked in order, the card last */
const _types = [];

/**
 * Adds a preview type, checked before the ones added earlier (except the card).
 * @param {EmbedType} type
 */
export function registerEmbedType(type) {
  const index = _types.findIndex(t => t.id === type.id);
  if (index !== -1)
    _types.splice(index, 1);
  _types.unshift(type);
}

/** @returns {EmbedType|null} */
export function getEmbedType(id) {
  return _types.find(t => t.id === id) ?? null;
}

/** @returns {string[]} ids of all types */
export function getEmbedTypeIds() {
  return _types.map(t => t.id);
}

/**
 * The preview type of an embed: `as=` if it names a type, else the asset's
 * previewType, else detected from the target.
 * @param {EmbedTarget} target
 * @param {Object<string, string|true>} props
 * @param {Object} ctx
 * @returns {EmbedType}
 */
export function resolveEmbedType(target, props, ctx) {
  const forced = typeof props.as === 'string' ? getEmbedType(props.as) : null;
  if (forced)
    return forced;
  const chosen = target.asset?.previewType ? getEmbedType(target.asset.previewType) : null;
  if (chosen)
    return chosen;
  return _types.find(t => t.id !== EMBED_CARD_TYPE && t.matches(target, ctx)) ?? getEmbedType(EMBED_CARD_TYPE);
}

/** Name of a preview type for the UI, its id for types without a text. */
export function getEmbedTypeLabel(id) {
  const key = `common.embedTypes.${id}`;
  return hasString(key) ? t(key) : id;
}

/** Properties of an embed that its type uses (common + own). @returns {import('./PropertyDefs.js').PropertyDef[]} */
export function getEmbedTypeProperties(type) {
  return [...EMBED_COMMON_PROPERTIES, ...(type?.properties ?? [])];
}

/** Properties of every type (the common ones once). */
export function getAllEmbedProperties() {
  return [...EMBED_COMMON_PROPERTIES, ..._types.flatMap(type => type.properties ?? [])];
}

// ─── Lengths ─────────────────────────────────────────────────────────────────

/**
 * '200' / '200px' / '50%' -> { value, unit }
 * @returns {{ value: number, unit: 'px'|'%' }|null}
 */
export function parseEmbedLength(text) {
  const match = typeof text === 'string' ? text.trim().match(/^(\d+(?:\.\d+)?)(px|%)?$/) : null;
  return match ? { value: Number(match[1]), unit: match[2] === '%' ? '%' : 'px' } : null;
}

const _cssLength = length => `${_round(length.value)}${length.unit}`;
const _round = value => Math.round(value * 1000) / 1000;

// ─── Image ───────────────────────────────────────────────────────────────────

/**
 * clip=x,y,w,h (px of the original or %) -> fractions of the original image.
 * @returns {{ x: number, y: number, w: number, h: number }|null} null if invalid,
 *   or px values without the original size
 */
export function parseEmbedClip(text, size) {
  const parts = typeof text === 'string' ? text.split(',').map(parseEmbedLength) : [];
  if (parts.length !== 4 || parts.some(p => !p))
    return null;

  const fraction = (part, full) => part.unit === '%' ? part.value / 100 : (full ? part.value / full : null);
  const [x, y, w, h] = [
    fraction(parts[0], size?.width), fraction(parts[1], size?.height),
    fraction(parts[2], size?.width), fraction(parts[3], size?.height),
  ];
  if ([x, y, w, h].some(v => v === null) || w <= 0 || h <= 0)
    return null;

  const cx = clamp(x, 0, 1);
  const cy = clamp(y, 0, 1);
  return { x: cx, y: cy, w: Math.min(w, 1 - cx) || w, h: Math.min(h, 1 - cy) || h };
}

/** Original size of an image asset (meta, filled on import), null if unknown. */
function _imageSize(target) {
  const meta = target.asset?.meta;
  return meta?.width > 0 && meta?.height > 0 ? { width: meta.width, height: meta.height } : null;
}

function _isImage(target) {
  return IMAGE_MIME_TYPES.includes(target.mime);
}

function renderImage(env) {
  const { embed, ctx } = env;
  const { target, props } = embed;

  let src = null;
  let pending = false;
  if (target.kind === 'asset') {
    const id = target.asset.id;
    if (ctx.assets?.isMissing?.(id))
      return null;
    src = ctx.assets?.getUrl(id) ?? null;
    if (!src) {
      pending = true;
      ctx.assets?.load(id);
    }
  } else if (target.kind === 'url' && /^https:/i.test(target.href)) {
    src = target.href;
  } else {
    return null;
  }

  const size = _imageSize(target);
  const clip = size ? parseEmbedClip(props.clip, size) : null;
  // size of what is shown: the clip counts as the image
  const shown = size ? { width: size.width * (clip?.w ?? 1), height: size.height * (clip?.h ?? 1) } : null;
  const width = parseEmbedLength(props.width);
  const height = parseEmbedLength(props.height);
  const cover = props.fit === 'cover';
  const caption = typeof props.caption === 'string' && props.caption ? props.caption : null;
  // a % width with caption is the width of the figure, the image fills it
  const widthOnFigure = !!caption && width?.unit === '%';

  const boxCss = [];
  if (width && !widthOnFigure)
    boxCss.push(`width: ${_cssLength(width)};`);
  if (widthOnFigure)
    boxCss.push('width: 100%;');
  if (height)
    boxCss.push(`height: ${_cssLength(height)};`);

  const attrs = [];
  if (shown)
    attrs.push(`width="${Math.round(shown.width)}" height="${Math.round(shown.height)}"`);
  const alt = escapeHTML(embed.alt);
  const title = embed.title ? ` title="${escapeHTML(embed.title)}"` : '';
  const srcAttr = src
    ? `src="${escapeHTML(src)}" alt="${alt}"`
    : `alt="" data-alt="${alt}" data-asset-id="${escapeHTML(target.asset.id)}" data-asset-pending`;
  const loading = pending ? ' embed--loading' : '';

  let box;
  if (!clip) {
    if (width && height)
      boxCss.push(`object-fit: ${cover ? 'cover' : 'contain'};`);
    else if (height)
      boxCss.push('width: auto;'); // else the width attribute keeps the full width
    const cls = boxCss.length ? ' ' + env.rule(`& { ${boxCss.join(' ')} }`) : '';
    const imgClasses = caption ? `embed-img${cls}${loading}` : env.classes(['embed--image', 'embed-img', cls.trim(), loading.trim()]);
    box = `<img class="${imgClasses}" ${srcAttr} ${attrs.join(' ')}${title}>`;
  } else {
    const ratio = shown.width / shown.height;
    const imgRule = `& img { width: ${_round(100 / clip.w)}%; height: ${_round(100 / clip.h)}%;`
      + ` left: ${_round(-clip.x / clip.w * 100)}%; top: ${_round(-clip.y / clip.h * 100)}%; }`;
    const img = `<img class="embed-clip__img${loading}" ${srcAttr} ${attrs.join(' ')}${title}>`;

    if (width && height) {
      // the box has the given size, the clip is fit into it
      const fn = cover ? 'max' : 'min';
      const inner = env.rule(`& { aspect-ratio: ${_round(ratio)}; width: ${fn}(100cqw, ${_round(ratio * 100)}cqh); } ${imgRule}`);
      const frame = env.rule(`& { ${boxCss.join(' ')} }`);
      const frameClasses = caption ? `embed-clip-frame ${frame}` : env.classes(['embed--image', 'embed-clip-frame', frame]);
      box = `<span class="${frameClasses}"><span class="embed-clip ${inner}">${img}</span></span>`;
    } else {
      if (!width && !height)
        boxCss.push(`width: ${Math.round(shown.width)}px;`);
      const cls = env.rule(`& { aspect-ratio: ${_round(ratio)}; ${boxCss.join(' ')} } ${imgRule}`);
      const clipClasses = caption ? `embed-clip ${cls}` : env.classes(['embed--image', 'embed-clip', cls]);
      box = `<span class="${clipClasses}">${img}</span>`;
    }
  }

  if (!caption)
    return box;

  const figureRule = widthOnFigure ? env.rule(`& { width: ${_cssLength(width)}; }`) : '';
  const figureClasses = env.classes(['embed--image', 'embed-figure', figureRule]);
  return env.markup === 'block'
    ? `<figure class="${figureClasses}">${box}<figcaption class="embed-caption">${escapeHTML(caption)}</figcaption></figure>`
    : `<span class="${figureClasses}">${box}<span class="embed-caption">${escapeHTML(caption)}</span></span>`;
}

// ─── Text / code ─────────────────────────────────────────────────────────────

/** Lines of the excerpt without `lines=`. */
export const EMBED_TEXT_DEFAULT_LINES = 4;
/** `lines=all`: the whole file (up to MAX_EMBED_TEXT_LINES). */
export const EMBED_TEXT_ALL_LINES = 'all';
const MAX_EMBED_TEXT_LINES = 500;
// the dialog of a shortened excerpt holds the whole file up to this
const MAX_EMBED_DIALOG_LINES = 5000;

/** Syntax definition name of a text embed: `lang=`, the asset's meta.lang, else the extension. */
export function getEmbedTextLanguage(target, props, ctx) {
  if (typeof props.lang === 'string' && props.lang)
    return props.lang;
  if (typeof target.asset?.meta?.lang === 'string' && target.asset.meta.lang)
    return target.asset.meta.lang;
  return target.ext && findSyntaxDefinitionByName(target.ext, ctx.project?.languages) ? target.ext : null;
}

function _isText(target, ctx) {
  if (TEXT_MIME_TYPES.includes(target.mime) || target.mime.startsWith('text/'))
    return true;
  return !target.mime && !!target.ext && !!findSyntaxDefinitionByName(target.ext, ctx.project?.languages);
}

/** decoded text of a blob, read once */
const _blobTexts = new WeakMap();

async function _readText(blob) {
  if (!_blobTexts.has(blob))
    _blobTexts.set(blob, blob.text());
  return _blobTexts.get(blob);
}

async function renderText(env) {
  const { embed, ctx } = env;
  const { target, props } = embed;
  // only own assets are read
  if (target.kind !== 'asset' || !ctx.assets)
    return null;

  const loaded = await ctx.assets.load(target.asset.id);
  if (!loaded)
    return null;

  const lines = normalizeLineEndings(await _readText(loaded.blob)).split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '')
    lines.pop();
  const all = String(props.lines ?? '').trim().toLowerCase() === EMBED_TEXT_ALL_LINES;
  const count = all
    ? Math.min(lines.length, MAX_EMBED_TEXT_LINES)
    : clamp(parseInt(props.lines, 10) || EMBED_TEXT_DEFAULT_LINES, 1, MAX_EMBED_TEXT_LINES);
  const rest = lines.length - count;
  const lang = getEmbedTextLanguage(target, props, ctx);
  const link = _assetLink(target, ctx);

  // a code block doesn't fit into a line of text: a card that opens the whole file
  if (env.markup !== 'block' || env.display !== 'block') {
    const dialog = await _renderTextDialog(lines, lang, target.name, ctx, link);
    return renderEmbedCard(env, { dialog });
  }

  const code = await renderCodeExcerpt(lines.slice(0, count).join('\n'), lang, target.name, ctx);

  const width = parseEmbedLength(props.width);
  const widthRule = width ? env.rule(`& { width: ${_cssLength(width)}; }`) : '';
  const open = link ? `<a class="embed-text__open" ${link}>Open file</a>` : '';
  const more = rest > 0 || open ? `<div class="embed-text__more">${rest > 0 ? `<span>+${rest} lines</span>` : ''}${open}</div>` : '';
  const dialog = rest > 0 ? await _renderTextDialog(lines, lang, target.name, ctx, link) : '';
  return `<div class="${env.classes(['embed--text', widthRule, dialog ? 'embed--openable' : ''])}" data-asset-id="${escapeHTML(target.asset.id)}"`
    + `${lang ? ` data-lang="${escapeHTML(lang)}"` : ''} title="${escapeHTML(target.name)}">${code}${more}${dialog}</div>`;
}

/**
 * The whole file of a shortened excerpt or an inline text card with line numbers in a <dialog>; a
 * click on the excerpt / card opens it (SharedRuntime initEmbedTextDialogs), in the preview and in exports.
 * @param {string|null} link - attributes of the link to the file (export), null without
 */
async function _renderTextDialog(lines, lang, name, ctx, link) {
  const shown = lines.slice(0, MAX_EMBED_DIALOG_LINES);
  const cut = lines.length - shown.length;
  const code = await renderCodeExcerpt(shown.join('\n'), lang, name, ctx, { numbers: true, copy: true });
  return `<dialog class="embed-text__dialog" aria-label="${escapeHTML(name)}">`
    + `<div class="embed-text__dialog-head"><span class="embed-text__dialog-title">${escapeHTML(name)}</span>`
    + `${link ? `<a class="embed-text__open" ${link}>Open file</a>` : ''}`
    + `<button type="button" class="embed-text__dialog-close" aria-label="Close">✕</button></div>`
    + `<div class="embed-text__dialog-body">${code}${cut > 0 ? `<div class="embed-text__more">+${cut} lines not shown</div>` : ''}</div>`
    + `</dialog>`;
}

// ─── Card (default) ──────────────────────────────────────────────────────────

/**
 * Card of a target: name / domain, the link and an icon, nothing is fetched.
 * Also shown for targets a type can't show and for missing assets.
 * @param {EmbedRenderEnv} env
 * @param {Object} [options]
 * @param {boolean} [options.missing] - the asset or its bytes are not found
 * @param {string} [options.dialog] - <dialog> the card opens instead of linking (text embeds in a line);
 *   kept in a <template> (no <dialog> inside a <p>), the runtime puts it in the page on the first click
 */
export function renderEmbedCard(env, { missing = false, dialog = '' } = {}) {
  const { target } = env.embed;
  const badge = escapeHTML((target.ext || (target.kind === 'url' ? 'url' : 'file')).slice(0, 4).toUpperCase());
  const title = escapeHTML(env.embed.alt || target.name || target.href);
  const sub = missing
    ? 'Asset not found'
    : target.kind === 'url' ? target.domain ?? target.href : target.name;
  const classes = env.classes(['embed--card', missing ? 'embed-card--missing' : '', dialog ? 'embed--openable' : '']);
  const body = `<span class="embed-card__icon">${badge}</span>`
    + `<span class="embed-card__body"><span class="embed-card__title">${title}</span>`
    + `<span class="embed-card__sub">${escapeHTML(sub)}</span></span>`;

  if (dialog) {
    return `<span class="${classes}" role="button" tabindex="0" title="${escapeHTML(target.name)}">${body}`
      + `<template class="embed-text__dialog-tpl">${dialog}</template></span>`;
  }
  if (target.kind === 'url' && !missing)
    return `<a class="${classes}" href="${escapeHTML(target.href)}" target="_blank" rel="noopener" title="${escapeHTML(target.href)}">${body}</a>`;
  const link = missing ? null : _assetLink(target, env.ctx);
  if (link)
    return `<a class="${classes}" ${link} title="${escapeHTML(target.name)}">${body}</a>`;
  return `<span class="${classes}" title="${escapeHTML(target.href)}">${body}</span>`;
}

/**
 * Link attributes to the file of an asset in an export (`assets.getLink()`), null without:
 * a copied file opens in a new tab, an embedded one (data URL) is downloaded.
 */
function _assetLink(target, ctx) {
  const link = target.kind === 'asset' && target.asset ? ctx?.assets?.getLink?.(target.asset.id) : null;
  return link ? buildAssetLinkAttrs(link) : null;
}

/** Attributes of an `<a>` to an exported asset file (`assets.getLink()` result). */
export function buildAssetLinkAttrs(link) {
  return link.download
    ? `href="${escapeHTML(link.href)}" download="${escapeHTML(link.download)}"`
    : `href="${escapeHTML(link.href)}" target="_blank" rel="noopener"`;
}

// ─── Built-in types ──────────────────────────────────────────────────────────

_types.push(
  {
    id: 'image',
    properties: [
      { name: 'fit', values: ['contain', 'cover'] },
      { name: 'clip', hasValue: true, valid: value => value.split(',').length === 4 && value.split(',').every(isLength) },
    ],
    matches: target => _isImage(target),
    render: renderImage,
  },
  {
    id: 'text',
    properties: [
      { name: 'lines', hasValue: true, values: [EMBED_TEXT_ALL_LINES], valid: value => value.toLowerCase() === EMBED_TEXT_ALL_LINES || /^\d+$/.test(value) },
      { name: 'lang', hasValue: true },
    ],
    matches: (target, ctx) => target.kind === 'asset' && _isText(target, ctx),
    render: renderText,
  },
  {
    id: EMBED_CARD_TYPE,
    properties: [],
    matches: () => true,
    render: env => renderEmbedCard(env),
  },
);
