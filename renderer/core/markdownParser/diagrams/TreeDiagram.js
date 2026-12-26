import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, fitText } from './DiagramCore.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import { FLOW_SHAPES, textLines } from './FlowDiagram.js';
import { nodeSize, renderNode } from './GraphLayout.js';
import { DATA_VALUE, SMALL, title, formatter, svgOf } from './DataCore.js';

// ─── Tree (```diagram:tree) ───────────────────────────────────────────────────
// A hierarchy by indentation, e.g. an org chart, a mind map or the sizes of folders:
//   Management                  one node per line, a deeper indented line is a child of the line above
//     Development  [Team A]     text in a shape like in flow: [box] (round) <diamond> [[sub]] [(db)],
//       Frontend: 120           after a text: a second line; `: N` = size (treemap)
//     (Sales)
// Several lines without indentation: several trees side by side. Each main branch gets a palette
// color. `\n` breaks a text, `#` starts a comment line.
// Properties: layout=down|right|radial|treemap, spacing=N, depth=N (deeper levels hidden),
// values=on|off and unit (treemap).

export const TREE_LAYOUTS = ['down', 'right', 'radial', 'treemap'];
const VALUE_REGEX = new RegExp(`^(.*?)\\s*:\\s*${DATA_VALUE}$`, 'i');
export const TREE_VALUE_REGEX = new RegExp(`^${DATA_VALUE}$`, 'i');
const DETAIL_REGEX = /^(.*?)\s+(\[\[.*\]\]|\[\(.*\)\]|\[.*\]|\(.*\)|<.*>)$/;
const TAB = '    ';

const CELL_PAD = 3;      // treemap: room around the children of a cell
const MARGIN = 2;

/**
 * @returns {{ root: Object, nodes: Object[], errors: Object[] }}
 *   root: invisible node above the lines without indentation,
 *   nodes: { index, level (0 = no indentation), parent, kids, shape, lines, value (number|null), line,
 *     raw: { text, value } (as written, for the diagram editor) }
 */
export function parseTree(code) {
  const root = { index: -1, level: -1, value: null, kids: [], indent: -1, childIndent: null };
  const nodes = [];
  const errors = [];
  const stack = [root];

  code.split('\n').forEach((raw, i) => {
    const line = i + 1;
    const expanded = raw.replace(/\t/g, TAB).trimEnd();
    const text = expanded.trim();
    if (!text || text.startsWith('#'))
      return;
    const indent = expanded.length - expanded.trimStart().length;
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent)
      stack.pop();
    const parent = stack[stack.length - 1];
    // a sibling indented differently than the one before (reported once, the next ones follow it)
    if (parent.childIndent !== null && parent.childIndent !== indent)
      errors.push({ line, key: 'treeIndent', severity: 'warning' });
    parent.childIndent = indent;

    let body = text;
    let value = null;
    let rawValue = '';
    const valueMatch = text.match(VALUE_REGEX);
    if (valueMatch && valueMatch[1]) {
      body = valueMatch[1];
      rawValue = text.slice(text.lastIndexOf(':') + 1).trim();
      value = Number(valueMatch[2].replace(/_/g, ''));
      if (!(value >= 0)) {
        errors.push({ line, key: 'treeValue', vars: { value: rawValue } });
        value = null;
      }
    }

    const node = {
      index: nodes.length, level: parent.level + 1, parent, kids: [], indent, childIndent: null,
      ..._shapeOf(body), value, line, raw: { text: body, value: rawValue },
    };
    parent.kids.push(node);
    nodes.push(node);
    stack.push(node);
  });
  return { root, nodes, errors };
}

/** Shape and text lines of a node text: `[Text]`, `Text  [Detail]` or plain text (box). */
function _shapeOf(body) {
  for (const { shape, regex } of FLOW_SHAPES) {
    const match = body.match(regex);
    if (match)
      return { shape, lines: textLines(match[1]) };
  }
  const detail = body.match(DETAIL_REGEX);
  if (detail) {
    for (const { shape, regex } of FLOW_SHAPES) {
      const match = detail[2].match(regex);
      if (match)
        return { shape, lines: [...textLines(detail[1]), ...textLines(match[1])] };
    }
  }
  return { shape: 'box', lines: textLines(body) };
}

/** Levels deeper than depth=N are hidden. */
const depthProp = value => (/^\d+$/.test(value ?? '') && Number(value) >= 1 ? Number(value) : Infinity);

function renderTree(code, props, env) {
  const { root, nodes, errors } = parseTree(code);
  if (!nodes.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'treeEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const layout = TREE_LAYOUTS.includes(props.layout) ? props.layout : 'down';
  const depth = depthProp(props.depth);
  _prepare(root, nodes, depth);

  if (layout === 'treemap')
    return _renderTreemap(root, nodes, errors, depth, props, env);
  // sizes only count in the treemap
  for (const node of nodes) {
    if (node.value !== null)
      errors.push({ line: node.line, key: 'treeValueUnused', severity: 'warning' });
  }
  const { fontSize, measure } = env;
  const gap = /^\d+$/.test(props.spacing ?? '') ? Number(props.spacing) : Math.round(fontSize * 1.2);
  const lineHeight = Math.round(fontSize * 1.3);
  const visible = nodes.filter(node => node.visible);
  for (const node of visible) {
    node.size = nodeSize(node, { measure, lineHeight, right: false });
    node.id = node.lines.join(' ');
  }
  const { width, height } = layout === 'radial' ? _layoutRadial(root, visible, gap) : _layoutTidy(root, visible, gap, layout === 'right');
  const parts = [];
  for (const node of visible) {
    if (node.parent.index >= 0)
      parts.push(_link(node, layout));
  }
  for (const node of visible)
    parts.push(renderNode(node, { lineHeight, fontSize }));
  return { svg: svgOf(Math.ceil(width), height, parts), errors };
}

/**
 * Visible nodes, branch colors, hover keys:
 * a node's `of` are its ancestors, so hovering a node lights up its path and its subtree.
 */
function _prepare(root, nodes, depth) {
  // the main branches: the children of the only tree's root, else the trees themselves
  const branches = root.kids.length === 1 ? root.kids[0].kids : root.kids;
  branches.forEach((branch, i) => {
    branch.color = (i % PALETTE_SIZE) + 1;
  });
  for (const node of nodes) {
    node.color ??= node.parent.color ?? null;
    node.visible = node.level < depth;
    const keys = [];
    for (let up = node.parent; up.index >= 0; up = up.parent)
      keys.push(`n${up.index}`);
    node.of = keys.join(' ');
    node.hidden = node.visible && node.level + 1 >= depth ? _count(node) : 0;
    node.className = ['dg-tree-node', node.color ? `dg-c${node.color}` : 'dg-tree-root', node.hidden ? 'dg-tree-node--more' : ''].filter(Boolean).join(' ');
    if (node.hidden)
      node.title = `${node.lines.join(' ')} (+${node.hidden})`;
  }
}

const _count = node => node.kids.reduce((sum, kid) => sum + 1 + _count(kid), 0);
const _visibleKids = node => node.kids.filter(kid => kid.visible);

// ─── down / right: tidy tree (subtrees as close as their outlines allow) ─────────

function _layoutTidy(root, visible, gap, right) {
  const along = size => (right ? size.w : size.h);
  const across = size => (right ? size.h : size.w);
  const levelGap = Math.max(right ? 32 : 24, Math.round(gap * (right ? 2.5 : 2)));

  // levels: start and size along the layout direction
  const levelSize = [];
  for (const node of visible)
    levelSize[node.level] = Math.max(levelSize[node.level] ?? 0, along(node.size));
  const levelStart = [];
  let at = MARGIN;
  levelSize.forEach((size, level) => {
    levelStart[level] = at;
    at += size + levelGap;
  });

  // outline of a subtree: [min, max] across per level, relative to its root's middle
  const outline = node => {
    const half = node.index >= 0 ? across(node.size) / 2 : 0;
    const kids = _visibleKids(node);
    const own = node.index >= 0 ? [[-half, half]] : [];
    if (!kids.length)
      return own;
    let merged = null;
    const offsets = [];
    for (const kid of kids) {
      const sub = outline(kid);
      if (!merged) {
        offsets.push(0);
        merged = sub.map(range => [...range]);
        continue;
      }
      let shift = -Infinity;
      for (let d = 0; d < Math.min(merged.length, sub.length); d++)
        shift = Math.max(shift, merged[d][1] + gap - sub[d][0]);
      offsets.push(shift);
      sub.forEach(([lo, hi], d) => {
        if (d < merged.length)
          merged[d] = [Math.min(merged[d][0], lo + shift), Math.max(merged[d][1], hi + shift)];
        else
          merged.push([lo + shift, hi + shift]);
      });
    }
    const middle = (offsets[0] + offsets[offsets.length - 1]) / 2;
    kids.forEach((kid, i) => {
      kid.offset = offsets[i] - middle;
    });
    return [...own, ...merged.map(([lo, hi]) => [lo - middle, hi - middle])];
  };
  const full = outline(root);
  const min = Math.min(...full.map(([lo]) => lo));
  const place = (node, center) => {
    for (const kid of _visibleKids(node)) {
      const c = center + kid.offset;
      const a = levelStart[kid.level];
      const { w, h } = kid.size;
      kid.box = right ? { x: a, y: c - h / 2, w, h } : { x: c - w / 2, y: a, w, h };
      place(kid, c);
    }
  };
  place(root, MARGIN - min);
  const ends = _extent(visible);
  return { width: ends.x + MARGIN, height: ends.y + MARGIN };
}

const _extent = nodes => ({
  x: Math.max(...nodes.map(node => node.box.x + node.box.w)),
  y: Math.max(...nodes.map(node => node.box.y + node.box.h)),
});

// ─── radial: rings around the root, each subtree gets an angle by its leaves ──────

function _layoutRadial(root, visible, gap) {
  const leaves = node => {
    const kids = _visibleKids(node);
    node.leaves = kids.length ? kids.reduce((sum, kid) => sum + leaves(kid), 0) : 1;
    return node.leaves;
  };
  leaves(root);
  // the only tree's root sits in the middle
  const center = root.kids.length === 1 ? root.kids[0] : root;
  const assign = (node, from, to) => {
    node.angle = (from + to) / 2;
    node.wedge = to - from;
    let at = from;
    for (const kid of _visibleKids(node)) {
      const share = (to - from) * (kid.leaves / node.leaves);
      assign(kid, at, at + share);
      at += share;
    }
  };
  assign(center, -Math.PI / 2, Math.PI * 1.5);
  const ring = node => node.level - center.level;

  // extent of a box along and across the radius at its angle
  const radial = node => Math.abs(node.size.w * Math.cos(node.angle)) + Math.abs(node.size.h * Math.sin(node.angle));
  const tangent = node => Math.abs(node.size.w * Math.sin(node.angle)) + Math.abs(node.size.h * Math.cos(node.angle));
  const rings = [];
  for (const node of visible) {
    if (node !== center && ring(node) > 0)
      (rings[ring(node)] ??= []).push(node);
  }
  const radius = [0];
  let lastExtent = center.index >= 0 ? Math.max(center.size.w, center.size.h) : 0;
  for (let r = 1; r < rings.length; r++) {
    const list = (rings[r] ?? []).sort((a, b) => a.angle - b.angle);
    const extent = Math.max(0, ...list.map(radial));
    let need = radius[r - 1] + lastExtent / 2 + extent / 2 + gap;
    // neighbours on the ring must not overlap
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const b = list[(i + 1) % list.length];
      if (a === b)
        continue;
      let angle = b.angle - a.angle;
      if (angle <= 0)
        angle += Math.PI * 2;
      need = Math.max(need, ((tangent(a) + tangent(b)) / 2 + gap) / angle);
    }
    radius[r] = need;
    lastExtent = extent;
  }
  for (const node of visible) {
    const r = radius[ring(node)] ?? 0;
    node.cx = Math.cos(node.angle) * r;
    node.cy = Math.sin(node.angle) * r;
    node.radius = r;
    node.box = { x: node.cx - node.size.w / 2, y: node.cy - node.size.h / 2, w: node.size.w, h: node.size.h };
  }
  if (center.index < 0) {
    center.cx = 0;
    center.cy = 0;
    center.radius = 0;
  }
  const minX = Math.min(...visible.map(node => node.box.x));
  const minY = Math.min(...visible.map(node => node.box.y));
  for (const node of new Set([...visible, center])) {
    node.cx -= minX - MARGIN;
    node.cy -= minY - MARGIN;
    if (node.box) {
      node.box.x -= minX - MARGIN;
      node.box.y -= minY - MARGIN;
    }
  }
  const ends = _extent(visible);
  return { width: ends.x + MARGIN, height: ends.y + MARGIN };
}

/** Line from the parent to a node: elbow (down / right) or curve (radial). */
function _link(node, layout) {
  const parent = node.parent;
  const keys = [`n${node.index}`, node.of, ..._descendants(node).map(kid => `n${kid.index}`)].filter(Boolean).join(' ');
  const cls = `dg-tree-link${node.color ? ` dg-c${node.color}` : ''}`;
  let d;
  if (layout === 'radial') {
    const r0 = parent.radius;
    const r1 = node.radius;
    const middle = (r0 + r1) / 2;
    const ox = node.cx - Math.cos(node.angle) * r1;
    const oy = node.cy - Math.sin(node.angle) * r1;
    const c1 = r0 ? [ox + Math.cos(parent.angle) * middle, oy + Math.sin(parent.angle) * middle] : [parent.cx, parent.cy];
    const c2 = [ox + Math.cos(node.angle) * middle, oy + Math.sin(node.angle) * middle];
    d = `M${px(parent.cx)},${px(parent.cy)}C${px(c1[0])},${px(c1[1])} ${px(c2[0])},${px(c2[1])} ${px(node.cx)},${px(node.cy)}`;
  } else if (layout === 'right') {
    const x0 = parent.box.x + parent.box.w;
    const y0 = parent.box.y + parent.box.h / 2;
    const x1 = node.box.x;
    const y1 = node.box.y + node.box.h / 2;
    const elbow = x1 - Math.min(16, (x1 - x0) / 2);
    d = `M${px(x0)},${px(y0)}H${px(elbow)}V${px(y1)}H${px(x1)}`;
  } else {
    const x0 = parent.box.x + parent.box.w / 2;
    const y0 = parent.box.y + parent.box.h;
    const x1 = node.box.x + node.box.w / 2;
    const y1 = node.box.y;
    const elbow = y1 - Math.min(12, (y1 - y0) / 2);
    d = `M${px(x0)},${px(y0)}V${px(elbow)}H${px(x1)}V${px(y1)}`;
  }
  return `<path class="${cls}" data-dg-of="${keys}" d="${d}"/>`;
}

const _descendants = node => _visibleKids(node).flatMap(kid => [kid, ..._descendants(kid)]);

// ─── treemap: nested rectangles, area by value ─────────────────────────────────

function _renderTreemap(root, nodes, errors, depth, props, env) {
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const showValues = props.values !== 'off';
  // without any value all leaves count the same; a parent is the sum of its children
  const anyValue = nodes.some(node => node.value !== null);
  const sum = node => {
    if (node.kids.length) {
      if (node.value !== null)
        errors.push({ line: node.line, key: 'treeParentValue', severity: 'warning' });
      node.total = node.kids.reduce((total, kid) => total + sum(kid), 0);
    } else {
      if (anyValue && node.value === null)
        errors.push({ line: node.line, key: 'treeNoValue', severity: 'warning' });
      node.total = anyValue ? node.value ?? 0 : 1;
    }
    return node.total;
  };
  sum(root);
  if (!(root.total > 0))
    return { svg: null, errors };

  const H = Math.round(Math.min(480, Math.max(180, W * 0.55)));
  const small = fontSize * SMALL;
  const header = Math.round(fontSize * 1.5);
  const parts = [];
  const cell = (node, rect) => {
    const { x, y, w, h } = rect;
    const kids = node.kids.filter(kid => kid.total > 0);
    const text = node.lines.join(' ');
    const open = node.visible && kids.length && node.level + 1 < depth && w > CELL_PAD * 2 + 12 && h > header + CELL_PAD + 12;
    const color = node.color ? `dg-c${node.color}` : 'dg-plain';
    const tip = title([text, showValues ? format.value(node.total) : '']);
    const inset = { x: x + 0.5, y: y + 0.5, w: Math.max(0, w - 1), h: Math.max(0, h - 1) };
    const box = `<rect x="${px(inset.x)}" y="${px(inset.y)}" width="${px(inset.w)}" height="${px(inset.h)}" rx="2"/>`;
    const of = node.of ? ` data-dg-of="${node.of}"` : '';
    if (open) {
      const label = fitText(text, w - CELL_PAD * 2 - 2, measure);
      parts.push(`<g class="dg-tree-cell dg-tree-cell--group ${color}" data-dg-key="n${node.index}"${of}>${tip}${box}`
        + (label ? `<text x="${px(x + CELL_PAD + 2)}" y="${px(y + header * 0.5 + fontSize * 0.35)}">${escapeHTML(label)}</text>` : '') + '</g>');
      _squarify(kids, { x: x + CELL_PAD, y: y + header, w: w - CELL_PAD * 2, h: h - header - CELL_PAD }).forEach(({ item, rect: sub }) => cell(item, sub));
      return;
    }
    const label = h >= fontSize * 1.4 ? fitText(text, w - 8, measure) : '';
    const value = showValues && h >= fontSize * 1.4 + small * 1.3 ? fitText(format.value(node.total), w - 8, measure, SMALL) : '';
    parts.push(`<g class="dg-tree-cell ${color}" data-dg-key="n${node.index}"${of}>${tip}${box}`
      + (label ? `<text x="${px(x + 4)}" y="${px(y + 4 + fontSize)}">${escapeHTML(label)}</text>` : '')
      + (value ? `<text class="dg-tree-value" x="${px(x + 4)}" y="${px(y + 4 + fontSize + small * 1.3)}" font-size="${px(small)}">${escapeHTML(value)}</text>` : '')
      + '</g>');
  };
  _squarify(root.kids.filter(kid => kid.total > 0), { x: 0, y: 0, w: W, h: H }).forEach(({ item, rect }) => cell(item, rect));
  return { svg: svgOf(W, H, parts), errors };
}

/**
 * Squarified treemap: rows of rectangles as close to squares as possible.
 * @returns {{ item: Object, rect: { x, y, w, h } }[]}
 */
function _squarify(items, rect) {
  const sorted = [...items].sort((a, b) => b.total - a.total);
  const total = sorted.reduce((s, item) => s + item.total, 0);
  const result = [];
  let { x, y, w, h } = rect;
  if (!(total > 0) || w <= 0 || h <= 0)
    return result;
  const scale = (w * h) / total;
  const worst = (row, side) => {
    const s = row.reduce((a, b) => a + b, 0);
    return Math.max((side * side * Math.max(...row)) / (s * s), (s * s) / (side * side * Math.min(...row)));
  };
  let row = [];
  const flush = () => {
    const areas = row.map(item => item.total * scale);
    const s = areas.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const width = s / h;
      let at = y;
      row.forEach((item, i) => {
        const height = areas[i] / width;
        result.push({ item, rect: { x, y: at, w: width, h: height } });
        at += height;
      });
      x += width;
      w -= width;
    } else {
      const height = s / w;
      let at = x;
      row.forEach((item, i) => {
        const width = areas[i] / height;
        result.push({ item, rect: { x: at, y, w: width, h: height } });
        at += width;
      });
      y += height;
      h -= height;
    }
    row = [];
  };
  for (const item of sorted) {
    const side = Math.min(w, h);
    const areas = row.map(r => r.total * scale);
    if (!row.length || worst([...areas, item.total * scale], side) <= worst(areas, side))
      row.push(item);
    else {
      flush();
      row.push(item);
    }
  }
  if (row.length)
    flush();
  return result;
}

const notTreemap = props => props.layout !== 'treemap';
const isTreemap = props => props.layout === 'treemap';

registerDiagramType({
  id: 'tree',
  properties: [
    { name: 'layout', values: TREE_LAYOUTS },
    { name: 'spacing', hasValue: true, values: ['16', '24', '32', '48'], valid: value => /^\d+$/.test(value), when: notTreemap },
    { name: 'depth', hasValue: true, values: ['1', '2', '3'], valid: value => /^\d+$/.test(value) && Number(value) >= 1 },
    { name: 'values', values: ['on', 'off'], when: isTreemap },
    { name: 'unit', hasValue: true, values: ['MB', 'GB', '€', '%'], when: isTreemap },
  ],
  render: renderTree,
});
