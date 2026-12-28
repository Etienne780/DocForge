import { RegExpParser } from '@eslint-community/regexpp';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';

/**
 * RegexDiagram - draws the syntax tree of a pattern (@eslint-community/regexpp, non-unicode mode)
 * as a railroad diagram in SVG.
 *
 * Every node is a <g class="rx-node" data-start data-end> (its place in the pattern), nested like
 * the tree: the innermost one under the mouse is the hovered node. Colors only through CSS classes
 * (RegexEditor.global.css). A long sequence doesn't wrap, the container scrolls.
 *
 * Layout: every part is a box { w, h, rail, draw(x, y) }. The track enters at the left edge and
 * leaves at the right edge, both at the height `rail` (from the top of the box).
 */

const tr = (key, vars) => t(`languageEditor.regexEditor.diagram.${key}`, vars);

const BOX_H = 24;        // terminal height
const PAD_X = 8;         // text padding in a terminal
const GAP = 12;          // line between two parts of a sequence
const ARC = 8;           // curve radius
const BRANCH_GAP = 8;    // between the branches of an alternative
const FRAME_PAD = 8;     // frame (group, lookaround) around its content
const FRAME_LABEL = 16;  // label line on top of a frame
const LOOP_LABEL = 14;   // label below a loop
const MARGIN = 10;       // around the whole diagram
const END_W = 14;        // start / end marker
const MAX_LABEL = 48;    // longer terminal labels are cut (the title has the whole text)
const MAX_CAPTURE = 24;

const GROUP_COLORS = 6;

const parser = new RegExpParser();

/**
 * @param {string} source
 * @param {Object} [options]
 * @param {Array<string|null>} [options.captures] - text per capture group (index 0 = group 1) of the
 *        selected match, null = the group didn't take part; without it no captured texts are shown
 * @returns {{ ok: boolean, svg: string }} svg is '' for an invalid pattern
 */
export function renderRegexDiagram(source, { captures = null } = {}) {
  let pattern;
  try {
    pattern = parser.parsePattern(source ?? '', 0, (source ?? '').length, { unicode: false });
  } catch {
    return { ok: false, svg: '' };
  }

  const ctx = { captures, groupIndex: _groupNumbers(pattern) };
  const body = _alternatives(pattern, ctx);
  const width = MARGIN * 2 + END_W * 2 + body.w;
  const height = MARGIN * 2 + body.h;
  const rail = MARGIN + body.rail;

  const left = MARGIN;
  const bodyX = left + END_W;
  const right = bodyX + body.w;
  const svg = `<svg class="rx-diagram" xmlns="http://www.w3.org/2000/svg" width="${_n(width)}" height="${_n(height)}" viewBox="0 0 ${_n(width)} ${_n(height)}">
    <path class="rx-line" d="M${_n(left + 4)} ${_n(rail)}H${_n(bodyX)}M${_n(right)} ${_n(rail)}H${_n(right + END_W - 4)}"/>
    <circle class="rx-end" cx="${_n(left + 4)}" cy="${_n(rail)}" r="4"/>
    <circle class="rx-end" cx="${_n(right + END_W - 4)}" cy="${_n(rail)}" r="4"/>
    ${body.draw(bodyX, MARGIN)}
  </svg>`;
  return { ok: true, svg };
}

// ─── Tree -> boxes ──────────────────────────────────────────────────────────

/** capture group number by node (order of the opening bracket) */
function _groupNumbers(pattern) {
  const groups = [];
  const walk = node => {
    if (!node || typeof node !== 'object')
      return;
    if (node.type === 'CapturingGroup')
      groups.push(node);
    for (const key of ['alternatives', 'elements', 'element']) {
      const child = node[key];
      if (Array.isArray(child))
        child.forEach(walk);
      else if (child && typeof child === 'object')
        walk(child);
    }
  };
  walk(pattern);
  groups.sort((a, b) => a.start - b.start);
  return new Map(groups.map((group, index) => [group, index + 1]));
}

/**
 * Pattern / group content: one alternative is a sequence, several a choice. The choice covers only
 * the alternatives (inside the brackets), not the group: otherwise both had the same range and the
 * choice (deeper) would win over the group frame at the caret / mouse in the input.
 */
function _alternatives(node, ctx) {
  const branches = node.alternatives.map(alternative => _sequence(alternative, ctx));
  return branches.length === 1
    ? branches[0]
    : _choice(branches, node.alternatives[0].start, node.alternatives.at(-1).end);
}

function _sequence(alternative, ctx) {
  const items = [];
  const elements = alternative.elements;
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];
    // characters in a row are one literal
    if (element.type === 'Character') {
      let j = i;
      while (j + 1 < elements.length && elements[j + 1].type === 'Character')
        j++;
      const chars = elements.slice(i, j + 1);
      const text = chars.map(c => _charText(c.value)).join('');
      items.push(_terminal(`"${text}"`, 'literal', chars[0].start, chars.at(-1).end));
      i = j;
      continue;
    }
    items.push(_element(element, ctx));
  }
  return _seq(items, alternative.start, alternative.end);
}

function _element(node, ctx) {
  switch (node.type) {
    case 'Character':
      return _terminal(`"${_charText(node.value)}"`, 'literal', node.start, node.end);
    case 'CharacterSet':
      return _terminal(_setLabel(node), 'set', node.start, node.end, node);
    case 'CharacterClass':
      return _terminal(_classLabel(node), 'class', node.start, node.end, node);
    case 'Assertion':
      return _assertion(node, ctx);
    case 'Backreference': {
      const number = Array.isArray(node.resolved) ? null : ctx.groupIndex.get(node.resolved);
      const label = typeof node.ref === 'string'
        ? tr('backrefNamed', { name: node.ref })
        : tr('backref', { ref: number ?? node.ref });
      return _terminal(label, 'backref', node.start, node.end, node);
    }
    case 'Quantifier':
      return _quantifier(node, _element(node.element, ctx));
    case 'Group':
      return _frame(_alternatives(node, ctx), tr('nonCapturing'), 'rx-frame--group', node);
    case 'CapturingGroup': {
      const number = ctx.groupIndex.get(node);
      const label = node.name ? tr('groupNamed', { n: number, name: node.name }) : tr('group', { n: number });
      let capture = null;
      if (ctx.captures) {
        const text = ctx.captures[number - 1];
        capture = text == null ? tr('notSet') : `"${_shorten(_visible(text), MAX_CAPTURE)}"`;
      }
      return _frame(_alternatives(node, ctx), label, `rx-frame--capture rx-frame--color-${((number - 1) % GROUP_COLORS) + 1}`, node, capture);
    }
    default:
      return _terminal(node.raw, 'set', node.start, node.end, node);
  }
}

function _assertion(node, ctx) {
  switch (node.kind) {
    case 'start':
      return _terminal(tr('lineStart'), 'anchor', node.start, node.end, node);
    case 'end':
      return _terminal(tr('lineEnd'), 'anchor', node.start, node.end, node);
    case 'word':
      return _terminal(tr(node.negate ? 'notWordBoundary' : 'wordBoundary'), 'anchor', node.start, node.end, node);
    default: {
      const key = node.kind === 'lookahead'
        ? (node.negate ? 'negLookahead' : 'lookahead')
        : (node.negate ? 'negLookbehind' : 'lookbehind');
      return _frame(_alternatives(node, ctx), tr(key), `rx-frame--look ${node.negate ? 'rx-frame--negate' : ''}`, node);
    }
  }
}

// ─── Labels ─────────────────────────────────────────────────────────────────

function _setLabel(node) {
  switch (node.kind) {
    case 'any': return tr('anyChar');
    case 'digit': return tr(node.negate ? 'notDigit' : 'digit');
    case 'word': return tr(node.negate ? 'notWord' : 'word');
    case 'space': return tr(node.negate ? 'notSpace' : 'space');
    default: return node.raw;
  }
}

function _classLabel(node) {
  const parts = node.elements.map(element => {
    if (element.type === 'Character')
      return _charText(element.value);
    if (element.type === 'CharacterClassRange')
      return `${_charText(element.min.value)}–${_charText(element.max.value)}`;
    if (element.type === 'CharacterSet')
      return _setLabel(element);
    return element.raw;
  });
  if (!parts.length)
    return tr(node.negate ? 'anyChar' : 'nothing');
  return `${tr(node.negate ? 'noneOf' : 'oneOf')} ${parts.join(' ')}`;
}

/** a char as text: control chars and whitespace visible */
function _charText(value) {
  switch (value) {
    case 0x20: return '␣';
    case 0x09: return '\\t';
    case 0x0a: return '\\n';
    case 0x0d: return '\\r';
    case 0x0b: return '\\v';
    case 0x0c: return '\\f';
    case 0x00: return '\\0';
  }
  if (value < 0x20 || (value >= 0x7f && value < 0xa0) || (value >= 0xd800 && value <= 0xdfff))
    return `\\u${value.toString(16).padStart(4, '0')}`;
  return String.fromCharCode(value);
}

function _visible(text) {
  return text.replace(/\t/g, '→').replace(/ /g, '·');
}

function _shorten(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// ─── Boxes ──────────────────────────────────────────────────────────────────

function _attrs(start, end) {
  return `data-start="${start}" data-end="${end}"`;
}

/**
 * @param {string} label
 * @param {string} kind - literal | set | class | anchor | backref
 * @param {Object} [node] - for the title (the source text)
 */
function _terminal(label, kind, start, end, node = null) {
  const full = label;
  const shown = _shorten(label, MAX_LABEL);
  const w = Math.max(BOX_H, _measure(shown, kind === 'literal' ? 'mono' : 'ui') + PAD_X * 2);
  const title = node?.raw && node.raw !== full ? `${full}  ${node.raw}` : full;
  return {
    w, h: BOX_H, rail: BOX_H / 2,
    draw: (x, y) => `
      <g class="rx-node rx-terminal rx-terminal--${kind}" ${_attrs(start, end)}>
        <title>${escapeHTML(title)}</title>
        <rect x="${_n(x)}" y="${_n(y)}" width="${_n(w)}" height="${BOX_H}" rx="${kind === 'anchor' ? BOX_H / 2 : 4}"/>
        <text class="${kind === 'literal' ? 'rx-text-mono' : 'rx-text'}" x="${_n(x + w / 2)}" y="${_n(y + BOX_H / 2)}" text-anchor="middle" dominant-baseline="central">${escapeHTML(shown)}</text>
      </g>`,
  };
}

function _seq(items, start, end) {
  if (!items.length) {
    const w = GAP * 2;
    return {
      w, h: BOX_H, rail: BOX_H / 2,
      draw: (x, y) => `<g class="rx-node" ${_attrs(start, end)}><path class="rx-line" d="M${_n(x)} ${_n(y + BOX_H / 2)}h${w}"/></g>`,
    };
  }
  if (items.length === 1)
    return items[0];

  const rail = Math.max(...items.map(item => item.rail));
  const below = Math.max(...items.map(item => item.h - item.rail));
  const w = items.reduce((sum, item) => sum + item.w, 0) + GAP * (items.length - 1);
  return {
    w, h: rail + below, rail,
    draw: (x, y) => {
      let out = '';
      let cx = x;
      items.forEach((item, index) => {
        if (index > 0) {
          out += `<path class="rx-line" d="M${_n(cx)} ${_n(y + rail)}h${GAP}"/>`;
          cx += GAP;
        }
        out += item.draw(cx, y + rail - item.rail);
        cx += item.w;
      });
      return out;
    },
  };
}

function _choice(branches, start, end) {
  const inner = Math.max(...branches.map(branch => branch.w));
  const w = inner + ARC * 4;
  const tops = [];
  let h = 0;
  branches.forEach((branch, index) => {
    if (index > 0)
      h += BRANCH_GAP;
    tops.push(h);
    h += branch.h;
  });
  const rail = branches[0].rail;
  return {
    w, h, rail,
    draw: (x, y) => {
      const railY = y + rail;
      const left = x + ARC * 2;
      const right = left + inner;
      let out = '';
      branches.forEach((branch, index) => {
        const top = y + tops[index];
        const by = top + branch.rail;
        if (index === 0) {
          out += `<path class="rx-line" d="M${_n(x)} ${_n(railY)}H${_n(left)}M${_n(left + branch.w)} ${_n(by)}H${_n(x + w)}"/>`;
        } else {
          out += `<path class="rx-line" d="M${_n(x)} ${_n(railY)}Q${_n(x + ARC)} ${_n(railY)} ${_n(x + ARC)} ${_n(railY + ARC)}`
            + `V${_n(by - ARC)}Q${_n(x + ARC)} ${_n(by)} ${_n(left)} ${_n(by)}"/>`;
          out += `<path class="rx-line" d="M${_n(left + branch.w)} ${_n(by)}H${_n(right)}`
            + `Q${_n(x + w - ARC)} ${_n(by)} ${_n(x + w - ARC)} ${_n(by - ARC)}V${_n(railY + ARC)}Q${_n(x + w - ARC)} ${_n(railY)} ${_n(x + w)} ${_n(railY)}"/>`;
        }
        out += branch.draw(left, top);
      });
      return `<g class="rx-node rx-choice" ${_attrs(start, end)}>${out}</g>`;
    },
  };
}

/**
 * Frame around a group or lookaround, label on top (+ the captured text of the selected match).
 * @param {Object} content
 * @param {string} label
 * @param {string} classes
 * @param {Object} node
 * @param {string|null} [capture]
 */
function _frame(content, label, classes, node, capture = null) {
  const labelW = _measure(label, 'ui') + (capture ? _measure(capture, 'mono') + 6 : 0);
  const inner = Math.max(content.w, labelW);
  const w = inner + FRAME_PAD * 2;
  const contentTop = FRAME_LABEL + 4;
  const h = contentTop + content.h + FRAME_PAD;
  const rail = contentTop + content.rail;
  return {
    w, h, rail,
    draw: (x, y) => {
      const railY = y + rail;
      const captureX = x + FRAME_PAD / 2 + _measure(label, 'ui') + 6;
      return `
        <g class="rx-node rx-frame ${classes}" ${_attrs(node.start, node.end)}>
          <title>${escapeHTML(node.raw)}</title>
          <rect class="rx-frame-box" x="${_n(x)}" y="${_n(y + FRAME_LABEL / 2)}" width="${_n(w)}" height="${_n(h - FRAME_LABEL / 2)}" rx="6"/>
          <text class="rx-frame-label" x="${_n(x + FRAME_PAD / 2)}" y="${_n(y + FRAME_LABEL / 2)}" dominant-baseline="central">${escapeHTML(label)}</text>
          ${capture ? `<text class="rx-frame-capture" x="${_n(captureX)}" y="${_n(y + FRAME_LABEL / 2)}" dominant-baseline="central">${escapeHTML(capture)}</text>` : ''}
          <path class="rx-line" d="M${_n(x)} ${_n(railY)}H${_n(x + FRAME_PAD)}M${_n(x + FRAME_PAD + content.w)} ${_n(railY)}H${_n(x + w)}"/>
          ${content.draw(x + FRAME_PAD, y + contentTop)}
        </g>`;
    },
  };
}

/** x?, x*, x+, x{n,m}, lazy: a line over it (may be skipped) and a loop below it (repeated) */
function _quantifier(node, content) {
  const { min, max, greedy } = node;
  if (min === 1 && max === 1)
    return content;

  const skip = min === 0;
  const loop = max > 1;
  const label = _quantifierLabel(min, max, greedy);
  const labelW = label ? _measure(label, 'ui') : 0;
  const inner = Math.max(content.w, labelW);
  const w = inner + ARC * 4;
  const top = skip ? ARC * 2 : 0;
  const bottom = (loop ? ARC * 2 : 0) + (label ? LOOP_LABEL : 0);
  const h = top + content.h + bottom;
  const rail = top + content.rail;

  return {
    w, h, rail,
    draw: (x, y) => {
      const railY = y + rail;
      const cx = x + ARC * 2 + (inner - content.w) / 2;
      const contentBottom = y + top + content.h;
      const r = x + w;
      let out = `<path class="rx-line" d="M${_n(x)} ${_n(railY)}H${_n(cx)}M${_n(cx + content.w)} ${_n(railY)}H${_n(r)}"/>`;
      if (skip) {
        const sy = y + ARC;
        out += `<path class="rx-line rx-line--skip" d="M${_n(x)} ${_n(railY)}Q${_n(x + ARC)} ${_n(railY)} ${_n(x + ARC)} ${_n(railY - ARC)}`
          + `V${_n(sy + ARC)}Q${_n(x + ARC)} ${_n(sy)} ${_n(x + ARC * 2)} ${_n(sy)}H${_n(r - ARC * 2)}`
          + `Q${_n(r - ARC)} ${_n(sy)} ${_n(r - ARC)} ${_n(sy + ARC)}V${_n(railY - ARC)}Q${_n(r - ARC)} ${_n(railY)} ${_n(r)} ${_n(railY)}"/>`;
      }
      if (loop) {
        const ly = contentBottom + ARC;
        const mid = x + w / 2;
        out += `<path class="rx-line rx-line--loop" d="M${_n(r - ARC * 2)} ${_n(railY)}Q${_n(r - ARC)} ${_n(railY)} ${_n(r - ARC)} ${_n(railY + ARC)}`
          + `V${_n(ly - ARC)}Q${_n(r - ARC)} ${_n(ly)} ${_n(r - ARC * 2)} ${_n(ly)}H${_n(x + ARC * 2)}`
          + `Q${_n(x + ARC)} ${_n(ly)} ${_n(x + ARC)} ${_n(ly - ARC)}V${_n(railY + ARC)}Q${_n(x + ARC)} ${_n(railY)} ${_n(x + ARC * 2)} ${_n(railY)}"/>`;
        // arrow to the left: back to the start
        out += `<path class="rx-arrow" d="M${_n(mid - 3)} ${_n(ly)}l5 -3.5v7z"/>`;
      }
      if (label) {
        const ty = contentBottom + (loop ? ARC * 2 : 0) + LOOP_LABEL / 2;
        out += `<text class="rx-quantifier-label" x="${_n(x + w / 2)}" y="${_n(ty)}" text-anchor="middle" dominant-baseline="central">${escapeHTML(label)}</text>`;
      }
      return `<g class="rx-node rx-quantifier" ${_attrs(node.start, node.end)}><title>${escapeHTML(node.raw)}</title>${out}${content.draw(cx, y + top)}</g>`;
    },
  };
}

function _quantifierLabel(min, max, greedy) {
  let label = '';
  if (max === Infinity)
    label = min > 1 ? tr('atLeast', { min }) : '';
  else if (min === max)
    label = tr('exactly', { n: min });
  else if (max > 1)
    label = tr('between', { min, max });
  if (!greedy)
    label = label ? `${label} · ${tr('lazy')}` : tr('lazy');
  return label;
}

// ─── Measuring ──────────────────────────────────────────────────────────────

let _canvas = null;
const _fonts = {};

/**
 * Text width with the font of the CSS (.rx-text-mono 12px mono, .rx-text 11px base font).
 * @param {string} text
 * @param {'mono'|'ui'} kind
 */
function _measure(text, kind) {
  if (typeof document === 'undefined')
    return text.length * (kind === 'mono' ? 7.2 : 6.2);
  if (!_canvas)
    _canvas = document.createElement('canvas').getContext('2d');
  if (!_fonts[kind]) {
    const style = getComputedStyle(document.documentElement);
    const family = style.getPropertyValue(kind === 'mono' ? '--font-family-mono' : '--font-family-base').trim() || (kind === 'mono' ? 'monospace' : 'sans-serif');
    _fonts[kind] = `${kind === 'mono' ? 12 : 11}px ${family}`;
  }
  _canvas.font = _fonts[kind];
  return Math.ceil(_canvas.measureText(text).width);
}

/** short numbers in the SVG */
function _n(value) {
  return Math.round(value * 10) / 10;
}
