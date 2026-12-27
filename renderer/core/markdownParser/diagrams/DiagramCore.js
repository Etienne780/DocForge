import { escapeHTML, hashString } from '@common/Common.js';
import { t, hasString } from '@core/i18n/I18n.js';
import { getThemeValue } from '@data/DocThemeManager.js';
import { getBodyFontStack } from '@core/htmlBuilder/ThemeFonts.js';
import { getWarningIcon, getImportIcon } from '@ui/Icon.js';
import { findPropertyIssues, formatPropertyIssue } from '../PropertyDefs.js';

// ─── Diagrams (```diagram:<type>) ─────────────────────────────────────────────
// Every type registers itself (registerDiagramType) and turns the block text into an
// inline SVG. Colors come from classes (Diagrams.css, theme group `diagram`), never from
// style attributes (CSP). Lines that can't be read are skipped; the console lists them
// (DiagramCheck.js), the diagram only gets a small mark in the preview of the doc editor.
// There it also gets a download button (SVG / PNG, PreviewRuntime.js).

/**
 * Property of a diagram type: checked (warnings), completed and shown in the diagram editor from this
 * definition alone; `when` false: a warning, and the diagram editor hides the field.
 * @typedef {import('../PropertyDefs.js').PropertyDef} DiagramProperty
 */

/**
 * @typedef {Object} DiagramError
 * @property {number} line - 1-based line in the block
 * @property {string} key  - i18n key below diagrams.errors
 * @property {Object} [vars]
 * @property {string} [message] - text instead of key (property warnings)
 * @property {'warning'} [severity] - nothing is missing in the drawing; default: error
 */

/**
 * @typedef {Object} DiagramEnv
 * @property {number} width    - width the diagram is laid out for (px)
 * @property {number} fontSize - px of the diagram text
 * @property {(text: string, scale?: number) => number} measure - text width in px (scale: of fontSize)
 */

/**
 * @typedef {Object} DiagramType
 * @property {string} id
 * @property {DiagramProperty[]} properties
 * @property {(code: string, props: Object, env: DiagramEnv) => { svg: string|null, errors: DiagramError[] }} render
 */

export const DIAGRAM_PREFIX = 'diagram:';

/** Properties every diagram type has. */
export const DIAGRAM_COMMON_PROPERTIES = Object.freeze([
  { name: 'caption', hasValue: true, form: { grow: true } },
  { name: 'width', hasValue: true, valid: value => _parseWidth(value) !== null },
  { name: 'align', values: ['left', 'center', 'right'] },
  { name: 'source' },
]);

/** Width a diagram is laid out for without `width` and theme value. */
const DEFAULT_DIAGRAM_WIDTH = 720;
const MIN_DIAGRAM_WIDTH = 160;
/** Diagram text relative to the body font size. */
const DIAGRAM_FONT_SCALE = 0.85;
// a wider diagram shrinks down to this part of its size, below it scrolls
const DIAGRAM_MIN_SCALE = 0.75;

/** @type {Map<string, DiagramType>} */
const _types = new Map();

/** @param {DiagramType} type */
export function registerDiagramType(type) {
  _types.set(type.id, type);
}

/** @returns {DiagramType[]} */
export function getDiagramTypes() {
  return [..._types.values()];
}

/** @returns {DiagramType|null} */
export function getDiagramType(id) {
  return _types.get(String(id ?? '').toLowerCase()) ?? null;
}

/** @returns {string|null} type id of a ```diagram:<type> language, null for other languages */
export function getDiagramTypeId(langName) {
  const lang = String(langName ?? '').toLowerCase();
  return lang.startsWith(DIAGRAM_PREFIX) ? lang.slice(DIAGRAM_PREFIX.length) : null;
}

/** Block with a registered diagram type (others stay code blocks). */
export const isDiagramBlock = block => !block.isDiff && !!getDiagramType(getDiagramTypeId(block.langName));

/** @returns {DiagramProperty[]} common properties plus the ones of the type */
export function getDiagramProperties(typeId) {
  return [...DIAGRAM_COMMON_PROPERTIES, ...(getDiagramType(typeId)?.properties ?? [])];
}

// ─── Text width ───────────────────────────────────────────────────────────────

let _canvasContext;

function _measureContext() {
  if (_canvasContext === undefined) {
    try {
      _canvasContext = document.createElement('canvas').getContext('2d') ?? null;
    } catch {
      _canvasContext = null;
    }
  }
  return _canvasContext;
}

/**
 * Text width with the font of the diagram, measured with a canvas; estimated from
 * the number of characters without one.
 * @param {string} fontFamily
 * @param {number} fontSize
 * @returns {(text: string, scale?: number) => number}
 */
function _createMeasure(fontFamily, fontSize) {
  const cache = new Map();
  return (text, scale = 1) => {
    const size = fontSize * scale;
    const key = `${size}\0${text}`;
    if (cache.has(key))
      return cache.get(key);
    const context = _measureContext();
    let width;
    if (context) {
      context.font = `${size}px ${fontFamily}`;
      width = context.measureText(text).width;
    } else {
      width = [...text].length * size * 0.56;
    }
    cache.set(key, width);
    return width;
  };
}

// ─── Block ────────────────────────────────────────────────────────────────────

/** @returns {number|null} px of a `width=` value */
function _parseWidth(value) {
  const match = typeof value === 'string' ? value.match(/^(\d+(?:\.\d+)?)(px)?$/i) : null;
  return match ? Math.max(MIN_DIAGRAM_WIDTH, Number(match[1])) : null;
}

/**
 * Renders a diagram block (isDiagramBlock): <figure> with the SVG, the caption, the source
 * (`source`) and, in the preview of the doc editor, the download button and a mark if it has problems.
 * @param {Object} block - entry of ctx.codeBlocks
 * @param {Object} ctx - parse context
 * @returns {string}
 */
export function renderDiagramBlock(block, ctx) {
  const typeId = getDiagramTypeId(block.langName);
  const type = getDiagramType(typeId);
  const props = block.properties?.props ?? {};

  const contentWidth = Number(getThemeValue(ctx.theme, 'content-max-width')) || DEFAULT_DIAGRAM_WIDTH;
  const width = _parseWidth(props.width) ?? contentWidth;
  const fontFamily = getBodyFontStack(ctx.theme);
  const fontSize = Math.round((Number(getThemeValue(ctx.theme, 'font-size')) || 15) * DIAGRAM_FONT_SCALE);

  // an entry in the doc editor: only there the mark can open the console and a download be saved
  const showTools = !!(ctx.lineAnchors && ctx.nodeId);
  const key = `diagram\0${typeId}\0${width}\0${fontSize}\0${fontFamily}\0${showTools}\0${hashString(JSON.stringify(props))}\0${block.code.length}\0${hashString(block.code)}`;
  const cached = ctx.codeBlockCache?.get(key);
  if (cached) {
    cached.used = true;
    return cached.html;
  }

  const result = _render(type, block.code, props, { width, fontSize, measure: _createMeasure(fontFamily, fontSize) });
  const html = _buildFigure(typeId, result, block, props, { fontFamily, fontSize, showTools });
  ctx.codeBlockCache?.set(key, { used: true, html });
  return html;
}

function _render(type, code, props, env) {
  try {
    const result = type.render(code, props, env);
    return { ...result, errors: [...result.errors, ..._propertyWarnings(type, props)] };
  } catch (error) {
    console.error(`[Diagrams] ${type.id} failed:`, error);
    return { svg: null, errors: [{ line: 0, key: 'failed' }] };
  }
}

/** Warnings for set properties without effect (findPropertyIssues). */
function _propertyWarnings(type, props) {
  return findPropertyIssues(props, [...DIAGRAM_COMMON_PROPERTIES, ...type.properties])
    .map(issue => ({ line: 0, key: 'property', message: formatPropertyIssue(issue, 'diagram'), severity: 'warning' }));
}

/**
 * i18n key of a text of a diagram property. The type's own text wins over the common one, for a property
 * that means something else there (e.g. `scale` of memory and of timeline):
 *   label:      diagramEditor.<type>.props.<name>               | diagramEditor.props.<name>
 *   value:      diagramEditor.<type>.values.<name>.<value>      | diagramEditor.values.<name>.<value>
 *   completion: editorTools.completions.diagram.<type>.<name>   | editorTools.completions.diagram.<name>
 * @param {'label'|'value'|'completion'} kind
 */
export function diagramPropertyTextKey(typeId, kind, name, value) {
  const [own, common] = {
    label: [`diagramEditor.${typeId}.props.${name}`, `diagramEditor.props.${name}`],
    value: [`diagramEditor.${typeId}.values.${name}.${value}`, `diagramEditor.values.${name}.${value}`],
    completion: [`editorTools.completions.diagram.${typeId}.${name}`, `editorTools.completions.diagram.${name}`],
  }[kind];
  return hasString(own) ? own : common;
}

/** Text of a problem for the UI. @param {DiagramError} error */
export function diagramErrorText(error) {
  return error.message ?? t(`diagrams.errors.${error.key}`, error.vars);
}

/**
 * Problems of a diagram, e.g. lines that can't be read.
 * @param {string} typeId - registered type
 * @param {string} code
 * @param {Object} props
 * @returns {DiagramError[]}
 */
export function checkDiagram(typeId, code, props) {
  const fontSize = 13;
  // the text widths only change the drawing, an estimate is enough
  const measure = (text, scale = 1) => text.length * fontSize * scale * 0.56;
  return _render(getDiagramType(typeId), code, props, { width: DEFAULT_DIAGRAM_WIDTH, fontSize, measure }).errors;
}

function _buildFigure(typeId, { svg, errors }, block, props, { fontFamily, fontSize, showTools }) {
  const classes = ['diagram', `diagram--${typeId}`];
  if (['left', 'center', 'right'].includes(props.align))
    classes.push(`diagram--align-${props.align}`);

  const body = svg
    ? _buildScroll(svg.replace('<svg ', `<svg class="diagram__svg" font-family="${escapeHTML(fontFamily)}" font-size="${fontSize}" `))
    : `<pre class="diagram__fallback"><code>${escapeHTML(block.code)}</code></pre>`;
  const caption = typeof props.caption === 'string' && props.caption
    ? `<figcaption class="diagram__caption">${escapeHTML(props.caption)}</figcaption>`
    : '';
  const source = props.source
    ? `<details class="diagram__source"><summary>Source</summary><pre><code>${escapeHTML(block.code)}</code></pre></details>`
    : '';
  const tools = showTools && (svg || errors.length)
    ? `<div class="diagram__tools">${svg ? _buildDownload() : ''}${errors.length ? _buildProblemMark(errors.length) : ''}</div>`
    : '';

  return `<figure class="${classes.join(' ')}">${tools}${body}${caption}${source}</figure>`;
}

/**
 * Scroll area around the svg. The hidden canvas (width from its attribute, no inline style) is the
 * smallest width of the frame, so the svg shrinks down to DIAGRAM_MIN_SCALE and scrolls below it.
 */
function _buildScroll(svg) {
  const width = Number(svg.match(/<svg[^>]* width="([\d.]+)"/)?.[1]);
  const min = width > 0 ? `<canvas class="diagram__min" width="${Math.ceil(width * DIAGRAM_MIN_SCALE)}" height="1"></canvas>` : '';
  return `<div class="diagram__scroll"><div class="diagram__frame">${min}${svg}</div></div>`;
}

/** Download button: the doc editor shows the formats and saves the file PreviewRuntime.js builds. */
function _buildDownload() {
  const label = escapeHTML(t('diagrams.download'));
  return `<button type="button" class="diagram__tool diagram__download" data-diagram-download title="${label}" aria-label="${label}" aria-haspopup="menu">${getImportIcon()}</button>`;
}

/** Button in the corner, opens the console (PreviewRuntime.js). */
function _buildProblemMark(count) {
  const label = escapeHTML(t('diagrams.problems', { count }));
  return `<button type="button" class="diagram__tool diagram__problems" data-diagram-problems title="${label}" aria-label="${label}">${getWarningIcon()}</button>`;
}

// ─── SVG helpers ──────────────────────────────────────────────────────────────

/** Rounded to 0.1 px for the SVG attributes. */
export const px = value => Math.round(value * 10) / 10;

/** Number of palette colors (theme group `diagram`, classes dg-c1 … dg-c8). */
export const PALETTE_SIZE = 8;

/** Palette class of the n-th entry (0-based), the colors repeat. */
export const paletteClass = index => `dg-c${(index % PALETTE_SIZE) + 1}`;

/** A `color=N` token in a line (group 1: the value). */
export const COLOR_TOKEN_REGEX = /(?:^|\s)color=(\d+)(?=\s|$)/i;

/** A `color=N` value: the palette color 1…PALETTE_SIZE, else null and an error. */
export function paletteColor(value, line, errors) {
  const n = Number(value);
  if (Number.isInteger(n) && n >= 1 && n <= PALETTE_SIZE)
    return n;
  errors.push({ line, key: 'paletteColor', vars: { max: PALETTE_SIZE } });
  return null;
}

/** Text shortened with … so it fits into maxWidth; '' if not even … fits. */
export function fitText(text, maxWidth, measure, scale = 1) {
  if (measure(text, scale) <= maxWidth)
    return text;
  const chars = [...text];
  for (let n = chars.length - 1; n > 0; n--) {
    const candidate = `${chars.slice(0, n).join('').trimEnd()}…`;
    if (measure(candidate, scale) <= maxWidth)
      return candidate;
  }
  return '';
}

// ─── Diagram editor ───────────────────────────────────────────────────────────

const _edits = new Map();

/**
 * Model of a type for the diagram editor (structure edit modal): read(code) -> model, write(model) -> code.
 * The model keeps the comments (attachComments) and has `errors` of the lines that couldn't be read.
 * @param {string} id
 * @param {{ read: (code: string) => Object, write: (model: Object) => string, empty: () => Object }} edit
 */
export function registerDiagramEdit(id, edit) {
  _edits.set(id, edit);
}

export const getDiagramEdit = id => _edits.get(id) ?? null;

/**
 * Comment lines (`#`) of a diagram text, each attached to the next entry below it (`entry.comments`),
 * so the diagram editor writes them back in front of it.
 * @param {string} code
 * @param {Array<Array<{ line: number, comments: string[] }>>} lists - on the same line the earlier list wins
 * @returns {string[]} comments after the last entry
 */
export function attachComments(code, lists) {
  const entries = lists
    .flatMap((list, priority) => list.map(entry => ({ entry, priority })))
    .filter(({ entry }) => Number.isFinite(entry.line))
    .sort((a, b) => a.entry.line - b.entry.line || a.priority - b.priority);
  const trailing = [];
  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    if (!text.startsWith('#'))
      return;
    const next = entries.find(({ entry }) => entry.line > i + 1);
    (next ? next.entry.comments : trailing).push(text);
  });
  return trailing;
}

/** Text with line breaks -> one line with `\n` (diagram editor). */
export const joinTextLines = text => String(text ?? '').split(/\r?\n/).map(line => line.trim()).join('\\n');

let _editKey = 0;
/** Unique key of an entry in a diagram editor model. */
export const newEditKey = () => `k${++_editKey}`;

/** Text of a value in quotes ("…" / '…') without them. */
export function unquote(text) {
  const match = String(text ?? '').trim().match(/^(["'])(.*)\1$/);
  return match ? match[2] : String(text ?? '').trim();
}

/** Lines of a text (`\n` in it breaks the line), quotes removed. */
export const textLines = text => (text ? unquote(text).split('\\n').map(line => line.trim()) : []);
