import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote } from './DiagramCore.js';

// ─── Flow (```diagram:flow) ───────────────────────────────────────────────────
// Boxes and arrows, laid out automatically in layers. One statement per line:
//   start (Start)              node: id + shape with text: [box] (round) <diamond> [[subprocess]] [(database)]
//   start -> check -> end      edges, also as a chain; a node can get its shape right there: a [Text] -> b
//   check -> save: yes         label of the edges of the line
//   a --> b   a -.-> b         dashed     a ==> b  thick     a -- b  no arrow     a <-> b  both ends
//   group Backend {            group around the nodes declared / first used inside, can be nested
//     api [API]
//   }
//   group Tools: lint, test    group of nodes by id (not nested)
// A node belongs to the group it first appears in. `\n` breaks a text, `#` starts a comment line.
// Properties: direction=down|right, edges=ortho|curved|straight, spacing=N (px between the nodes).
//
// Layout: every group is laid out on its own (its content as one block in the group around it), so no
// other node can end up inside a group. In a group: back edges of cycles are turned around, the items
// get layers by the longest path, edges over several layers get points in between, the order in the
// layers is sorted by the neighbours (fewer crossings) and the position across is pulled towards them.

const ID = '[\\w.]+';
const OPERATORS = ['<->', '-.->', '-->', '==>', '->', '--'];
const SHAPES = [
  { shape: 'sub', regex: /^\[\[(.*)\]\]$/ },
  { shape: 'db', regex: /^\[\((.*)\)\]$/ },
  { shape: 'box', regex: /^\[(.*)\]$/ },
  { shape: 'round', regex: /^\((.*)\)$/ },
  { shape: 'diamond', regex: /^<(.*)>$/ },
];
const GROUP_OPEN_REGEX = /^group\s+(.+?)\s*\{$/i;
const GROUP_LIST_REGEX = new RegExp(`^group\\s+(.+?)\\s*:\\s*(${ID}(?:\\s*,\\s*${ID})*)$`, 'i');
const PALETTE_SIZE = 8;

const PAD_X = 12;
const PAD_Y = 8;
const MIN_NODE_WIDTH = 56;
const SUB_INSET = 8;        // inner lines of a subprocess
const DB_CAP = 7;           // height of the top / bottom ellipse of a database
const GROUP_PADDING = 14;
const ARROW = 9;
const SELF_LOOP = 22;       // room right of a node with an edge to itself
const DUMMY_SIZE = 8;       // across size of a point of a long edge
const PORT_SPREAD = 0.6;    // part of a side the ports of several edges spread over

const textLines = text => (text ? unquote(text).split('\\n').map(line => line.trim()) : []);

// ─── Parse ────────────────────────────────────────────────────────────────────

/**
 * Splits a statement at the edge operators outside of shapes.
 * @returns {{ parts: string[], operators: string[], label: string|null, open: boolean,
 *   segments: { operator: boolean, start: number, end: number }[], labelAt: number|null }}
 *   open: a shape isn't closed; segments: parts and operators in the text, labelAt: the ':' of the label (editor highlighting)
 */
export function splitStatement(text) {
  const parts = [];
  const operators = [];
  const segments = [];
  const addPart = (from, to) => {
    parts.push(text.slice(from, to).trim());
    segments.push({ operator: false, start: from, end: to });
  };
  let depth = 0;
  let diamond = false;
  let start = 0;
  let label = null;
  let labelAt = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (diamond) {
      // a diamond ends at a '>' followed by the end, an operator or ':'
      if (ch === '>' && /^\s*(?:$|:|<->|-\.->|-->|==>|->|--)/.test(text.slice(i + 1)))
        diamond = false;
      continue;
    }
    if (depth === 0) {
      const operator = OPERATORS.find(op => text.startsWith(op, i));
      if (operator) {
        addPart(start, i);
        operators.push(operator);
        segments.push({ operator: true, start: i, end: i + operator.length });
        i += operator.length - 1;
        start = i + 1;
        continue;
      }
      if (ch === ':') {
        label = text.slice(i + 1).trim();
        labelAt = i;
        addPart(start, i);
        break;
      }
      if (ch === '<' && /\S/.test(text.slice(start, i))) {
        diamond = true;
        continue;
      }
    }
    if (ch === '[' || ch === '(')
      depth++;
    else if ((ch === ']' || ch === ')') && depth > 0)
      depth--;
  }
  if (labelAt === null)
    addPart(start, text.length);
  return { parts, operators, label, open: depth > 0 || diamond, segments, labelAt };
}

/** `id [shape text]` -> { id, shape, lines } (shape null without one); null if not readable. */
function parseEndpoint(text) {
  const match = text.match(new RegExp(`^(${ID})\\s*(.*)$`));
  if (!match)
    return null;
  const [, id, rest] = match;
  if (!rest)
    return { id, shape: null, lines: null };
  for (const { shape, regex } of SHAPES) {
    const inner = rest.match(regex);
    if (inner)
      return { id, shape, lines: textLines(inner[1]) };
  }
  return null;
}

const EDGE_STYLES = {
  '->':   { style: 'solid',  start: false, end: true },
  '-->':  { style: 'dashed', start: false, end: true },
  '-.->': { style: 'dashed', start: false, end: true },
  '==>':  { style: 'thick',  start: false, end: true },
  '--':   { style: 'solid',  start: false, end: false },
  '<->':  { style: 'solid',  start: true,  end: true },
};

/**
 * @returns {{ root: Object, nodes: Map<string, Object>, groups: Object[], edges: Object[], errors: Object[] }}
 *   root / groups: { name, parent, children: (node|group)[] }, nodes: { id, shape, lines, parent, explicit }
 */
export function parseFlow(code) {
  const root = { name: null, parent: null, children: [], isGroup: true, depth: -1 };
  const nodes = new Map();
  const groups = [];
  const edges = [];
  const errors = [];
  const stack = [root];
  const lists = []; // { group, ids, line }

  const current = () => stack[stack.length - 1];
  const node = (endpoint, line) => {
    let entry = nodes.get(endpoint.id);
    if (!entry) {
      entry = { id: endpoint.id, shape: 'box', lines: [endpoint.id], parent: current(), explicit: false, index: nodes.size, line };
      nodes.set(endpoint.id, entry);
      current().children.push(entry);
    }
    if (endpoint.shape) {
      if (entry.explicit)
        errors.push({ line, key: 'flowNodeTwice', vars: { id: endpoint.id } });
      else
        Object.assign(entry, { shape: endpoint.shape, lines: endpoint.lines.length ? endpoint.lines : [''], explicit: true });
    }
    return entry;
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    if (text === '}') {
      if (stack.length > 1)
        stack.pop();
      else
        errors.push({ line, key: 'flowGroupEnd' });
      return;
    }

    let match = text.match(GROUP_OPEN_REGEX);
    if (match) {
      const group = { name: unquote(match[1]), parent: current(), children: [], isGroup: true, index: groups.length, depth: stack.length - 1, line };
      groups.push(group);
      current().children.push(group);
      stack.push(group);
      return;
    }

    match = text.match(GROUP_LIST_REGEX);
    if (match) {
      const group = { name: unquote(match[1]), parent: current(), children: [], isGroup: true, index: groups.length, depth: stack.length - 1, line };
      groups.push(group);
      current().children.push(group);
      lists.push({ group, ids: match[2].split(',').map(id => id.trim()), line });
      return;
    }

    const statement = splitStatement(text);
    const endpoints = statement.parts.map(parseEndpoint);
    if (statement.open || endpoints.some(e => !e) || (statement.label !== null && !statement.operators.length)) {
      errors.push({ line, key: 'flowLine' });
      return;
    }
    const entries = endpoints.map(endpoint => node(endpoint, line));
    const label = textLines(statement.label);
    statement.operators.forEach((operator, n) => {
      edges.push({ from: entries[n], to: entries[n + 1], ...EDGE_STYLES[operator], lines: label, index: edges.length, line });
    });
  });

  if (stack.length > 1)
    errors.push({ line: stack[stack.length - 1].line, key: 'flowGroupOpen', vars: { name: stack[stack.length - 1].name }, severity: 'warning' });

  // group Name: a, b -> the nodes move into the group (only from the group around it)
  for (const { group, ids, line } of lists) {
    for (const id of ids) {
      const entry = nodes.get(id) ?? node({ id, shape: null }, line);
      if (entry.parent !== group.parent) {
        errors.push({ line, key: 'flowNodeGroup', vars: { id } });
        continue;
      }
      entry.parent.children.splice(entry.parent.children.indexOf(entry), 1);
      entry.parent = group;
      group.children.push(entry);
    }
  }

  return { root, nodes, groups, edges, errors };
}

// ─── Layout ───────────────────────────────────────────────────────────────────

/** Node size from its text and shape (real px). */
function nodeSize(node, { measure, lineHeight }) {
  const textWidth = Math.max(0, ...node.lines.map(line => measure(line)));
  const textHeight = node.lines.length * lineHeight;
  let w = Math.max(MIN_NODE_WIDTH, textWidth + PAD_X * 2);
  let h = textHeight + PAD_Y * 2;
  if (node.shape === 'diamond') {
    w = Math.max(MIN_NODE_WIDTH, textWidth * 1.4 + h);
    h = h * 1.6 + textWidth * 0.25;
  } else if (node.shape === 'sub') {
    w += SUB_INSET * 2;
  } else if (node.shape === 'db') {
    h += DB_CAP * 2;
  } else if (node.shape === 'round') {
    w += h / 3;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

/**
 * Lays out the content of a group (recursively its groups first).
 * @returns {{ w: number, h: number }} real size of the group (with padding + title, none for the root)
 */
function layoutGroup(group, model, ctx) {
  const { right, gap, layerGap, measure, lineHeight, titleHeight } = ctx;
  const toAbstract = ({ w, h }) => (right ? { along: w, across: h } : { along: h, across: w });

  // items of this level
  const items = group.children.map((child, order) => {
    const size = child.isGroup ? layoutGroup(child, model, ctx) : child.size;
    const extra = !child.isGroup && child.selfLoop ? SELF_LOOP * 2 : 0;
    const abstract = toAbstract(size);
    return { ref: child, order, along: abstract.along, across: abstract.across + (right ? 0 : extra), alongExtra: right ? extra : 0 };
  });
  const itemOf = new Map(items.map(item => [item.ref, item]));
  const lift = node => {
    let ref = node;
    while (ref && ref.parent !== group)
      ref = ref.parent;
    return ref ? itemOf.get(ref) : null;
  };

  // edges between the items of this level
  const levelEdges = [];
  for (const edge of model.edges) {
    if (edge.from === edge.to)
      continue;
    const u = lift(edge.from);
    const v = lift(edge.to);
    if (u && v && u !== v)
      levelEdges.push({ edge, u, v });
  }

  // back edges of cycles turned around (DFS, items with fewer incoming edges first)
  const outgoing = new Map(items.map(item => [item, []]));
  levelEdges.forEach(e => outgoing.get(e.u).push(e));
  const state = new Map();
  const visit = item => {
    state.set(item, 1);
    for (const e of outgoing.get(item)) {
      const s = state.get(e.v);
      if (s === 1)
        e.reversed = true;
      else if (!s)
        visit(e.v);
    }
    state.set(item, 2);
  };
  const incoming = new Map(items.map(item => [item, 0]));
  levelEdges.forEach(e => incoming.set(e.v, incoming.get(e.v) + 1));
  [...items]
    .sort((a, b) => incoming.get(a) - incoming.get(b) || a.order - b.order)
    .forEach(item => { if (!state.get(item)) visit(item); });
  const tail = e => (e.reversed ? e.v : e.u);
  const head = e => (e.reversed ? e.u : e.v);

  // layers: longest path from the sources
  const rank = new Map(items.map(item => [item, 0]));
  for (let pass = 0; pass < items.length; pass++) {
    let changed = false;
    for (const e of levelEdges) {
      const r = rank.get(tail(e)) + 1;
      if (r > rank.get(head(e))) {
        rank.set(head(e), r);
        changed = true;
      }
    }
    if (!changed)
      break;
  }

  // points in between for edges over several layers
  const all = [...items];
  for (const e of levelEdges) {
    const from = tail(e);
    const to = head(e);
    const chain = [from];
    for (let r = rank.get(from) + 1; r < rank.get(to); r++) {
      const dummy = { dummy: true, order: (from.order + to.order) / 2, along: 0, across: DUMMY_SIZE, alongExtra: 0 };
      rank.set(dummy, r);
      all.push(dummy);
      chain.push(dummy);
    }
    chain.push(to);
    e.chain = chain;
  }

  // edges from / to outside the group: points from the border to the item (in from -> to order),
  // so they don't cross the content (into the group from the start side, out of it at the end side)
  const borderEdges = [];
  const lastRank = Math.max(0, ...items.map(item => rank.get(item)));
  if (group.parent) {
    for (const edge of model.edges) {
      const u = lift(edge.from);
      const v = lift(edge.to);
      if (!u === !v)
        continue;
      const item = u ?? v;
      const points = [];
      const [first, last] = u ? [rank.get(item) + 1, lastRank] : [0, rank.get(item) - 1];
      for (let r = first; r <= last; r++) {
        const dummy = { dummy: true, order: item.order, along: 0, across: DUMMY_SIZE, alongExtra: 0 };
        rank.set(dummy, r);
        all.push(dummy);
        points.push(dummy);
      }
      borderEdges.push({ edge, out: !!u, points, chain: u ? [item, ...points] : [...points, item] });
    }
  }

  const layerCount = Math.max(0, ...all.map(item => rank.get(item))) + 1;
  const layers = Array.from({ length: layerCount }, () => []);
  all.forEach(item => layers[rank.get(item)].push(item));
  layers.forEach(layer => layer.sort((a, b) => a.order - b.order));

  // neighbours in the layer before / after (through the chains)
  const preds = new Map(all.map(item => [item, []]));
  const succs = new Map(all.map(item => [item, []]));
  for (const e of [...levelEdges, ...borderEdges]) {
    for (let i = 1; i < e.chain.length; i++) {
      succs.get(e.chain[i - 1]).push(e.chain[i]);
      preds.get(e.chain[i]).push(e.chain[i - 1]);
    }
  }

  // order in the layers: by the mean index of the neighbours, down and up a few times
  const indexOf = new Map();
  const reindex = () => layers.forEach(layer => layer.forEach((item, i) => indexOf.set(item, i)));
  reindex();
  for (let iteration = 0; iteration < 4; iteration++) {
    const down = iteration % 2 === 0;
    const order = down ? layers.slice(1) : layers.slice(0, -1).reverse();
    for (const layer of order) {
      const key = new Map(layer.map(item => {
        const neighbours = (down ? preds : succs).get(item);
        return [item, neighbours.length ? neighbours.reduce((sum, n) => sum + indexOf.get(n), 0) / neighbours.length : indexOf.get(item)];
      }));
      layer.sort((a, b) => key.get(a) - key.get(b));
      layer.forEach((item, i) => indexOf.set(item, i));
    }
  }

  // along: layer after layer
  let along = 0;
  const labelLines = Math.max(0, ...levelEdges.map(e => e.edge.lines.length));
  const between = layerGap + (labelLines ? labelLines * lineHeight + 6 : 0);
  layers.forEach((layer, r) => {
    const thickness = Math.max(0, ...layer.map(item => item.along + item.alongExtra));
    layer.forEach(item => { item.a = along + thickness / 2; });
    along += thickness + (r < layers.length - 1 ? between : 0);
  });

  // across: packed, then pulled towards the neighbours (mean of two packings keeps the order and gaps)
  const separation = (a, b) => (a.across + b.across) / 2 + (a.dummy || b.dummy ? gap / 2 : gap);
  layers.forEach(layer => {
    let cursor = 0;
    layer.forEach(item => {
      item.c = cursor + item.across / 2;
      cursor += item.across + gap;
    });
  });
  const place = (layer, desired) => {
    const n = layer.length;
    const left = desired.slice();
    for (let i = 1; i < n; i++)
      left[i] = Math.max(left[i], left[i - 1] + separation(layer[i - 1], layer[i]));
    const rightPos = desired.slice();
    for (let i = n - 2; i >= 0; i--)
      rightPos[i] = Math.min(rightPos[i], rightPos[i + 1] - separation(layer[i], layer[i + 1]));
    layer.forEach((item, i) => { item.c = (left[i] + rightPos[i]) / 2; });
  };
  for (let iteration = 0; iteration < 6; iteration++) {
    const down = iteration % 2 === 0;
    const order = down ? layers.slice(1) : layers.slice(0, -1).reverse();
    for (const layer of order) {
      const desired = layer.map(item => {
        const neighbours = (down ? preds : succs).get(item);
        return neighbours.length ? neighbours.reduce((sum, n) => sum + n.c, 0) / neighbours.length : item.c;
      });
      place(layer, desired);
    }
  }

  const minC = Math.min(0, ...all.map(item => item.c - item.across / 2));
  all.forEach(item => { item.c -= minC; });
  const contentAcross = Math.max(0, ...all.map(item => item.c + item.across / 2));
  const contentAlong = along;

  group.layout = { items, all, levelEdges, borderEdges };

  // real size: content (+ padding and title for a group)
  const content = right ? { w: contentAlong, h: contentAcross } : { w: contentAcross, h: contentAlong };
  if (!group.name && group.parent === null)
    return content;
  const titleWidth = measure(group.name) + GROUP_PADDING * 2;
  return {
    w: Math.ceil(Math.max(content.w + GROUP_PADDING * 2, titleWidth)),
    h: Math.ceil(content.h + GROUP_PADDING * 2 + titleHeight),
  };
}

/** Absolute boxes of the nodes / groups and points of the dummies, from the top-left of a group. */
function placeGroup(group, x, y, size, ctx) {
  const { right, titleHeight } = ctx;
  const isRoot = !group.name && group.parent === null;
  group.box = { x, y, w: size.w, h: size.h };
  const originX = x + (isRoot ? 0 : GROUP_PADDING);
  const originY = y + (isRoot ? 0 : GROUP_PADDING + titleHeight);
  const centerOf = item => (right ? { cx: originX + item.a, cy: originY + item.c } : { cx: originX + item.c, cy: originY + item.a });

  for (const item of group.layout.all) {
    const { cx, cy } = centerOf(item);
    if (item.dummy) {
      item.point = { x: cx, y: cy };
    } else if (item.ref.isGroup) {
      const real = right ? { w: item.along, h: item.across } : { w: item.across, h: item.along };
      placeGroup(item.ref, cx - real.w / 2, cy - real.h / 2, real, ctx);
    } else {
      const { w, h } = item.ref.size;
      item.ref.box = { x: cx - w / 2, y: cy - h / 2, w, h };
    }
  }
}

// ─── Edges ────────────────────────────────────────────────────────────────────

/** Point on the side of a box: 'start' (top / left) or 'end' (bottom / right) of the flow. */
function port(box, side, offset, right) {
  if (right)
    return { x: side === 'start' ? box.x : box.x + box.w, y: box.y + box.h / 2 + offset };
  return { x: box.x + box.w / 2 + offset, y: side === 'start' ? box.y : box.y + box.h };
}

/** Path through the points: straight lines, curves or right angles (along the flow first). */
function edgePath(points, mode, right) {
  let d = `M${px(points[0].x)} ${px(points[0].y)}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    if (mode === 'straight' || (right ? p.y === q.y : p.x === q.x)) {
      d += ` L${px(q.x)} ${px(q.y)}`;
    } else if (mode === 'curved') {
      if (right) {
        const dx = (q.x - p.x) / 2;
        d += ` C${px(p.x + dx)} ${px(p.y)} ${px(q.x - dx)} ${px(q.y)} ${px(q.x)} ${px(q.y)}`;
      } else {
        const dy = (q.y - p.y) / 2;
        d += ` C${px(p.x)} ${px(p.y + dy)} ${px(q.x)} ${px(q.y - dy)} ${px(q.x)} ${px(q.y)}`;
      }
    } else if (right) {
      const mx = (p.x + q.x) / 2;
      d += ` H${px(mx)} V${px(q.y)} H${px(q.x)}`;
    } else {
      const my = (p.y + q.y) / 2;
      d += ` V${px(my)} H${px(q.x)} V${px(q.y)}`;
    }
  }
  return d;
}

/** Direction the path arrives at points[last] (unit vector). */
function arrival(points, mode, right) {
  const q = points[points.length - 1];
  const p = points[points.length - 2];
  let dx = q.x - p.x;
  let dy = q.y - p.y;
  if (mode !== 'straight') {
    if (right)
      dy = 0;
    else
      dx = 0;
  }
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

/** Filled arrow head with the tip at (x, y), pointing in dir. */
function arrowHead({ x, y }, dir) {
  const bx = x - dir.x * ARROW;
  const by = y - dir.y * ARROW;
  const nx = -dir.y * 4.5;
  const ny = dir.x * 4.5;
  return `<path class="dg-flow-head" d="M${px(x)} ${px(y)} L${px(bx + nx)} ${px(by + ny)} L${px(bx - nx)} ${px(by - ny)} z"/>`;
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderNode(node, { lineHeight, fontSize }) {
  const { x, y, w, h } = node.box;
  const cx = x + w / 2;
  let shape;
  if (node.shape === 'diamond') {
    shape = `<path d="M${px(cx)} ${px(y)} L${px(x + w)} ${px(y + h / 2)} L${px(cx)} ${px(y + h)} L${px(x)} ${px(y + h / 2)} z"/>`;
  } else if (node.shape === 'round') {
    shape = `<rect x="${px(x)}" y="${px(y)}" width="${w}" height="${h}" rx="${px(h / 2)}"/>`;
  } else if (node.shape === 'db') {
    const ry = DB_CAP;
    shape = `<path d="M${px(x)} ${px(y + ry)} A${px(w / 2)} ${ry} 0 0 1 ${px(x + w)} ${px(y + ry)} V${px(y + h - ry)} A${px(w / 2)} ${ry} 0 0 1 ${px(x)} ${px(y + h - ry)} z"/>`
      + `<path class="dg-flow-detail" d="M${px(x)} ${px(y + ry)} A${px(w / 2)} ${ry} 0 0 0 ${px(x + w)} ${px(y + ry)}"/>`;
  } else {
    shape = `<rect x="${px(x)}" y="${px(y)}" width="${w}" height="${h}" rx="4"/>`;
    if (node.shape === 'sub')
      shape += `<path class="dg-flow-detail" d="M${px(x + SUB_INSET)} ${px(y)} V${px(y + h)} M${px(x + w - SUB_INSET)} ${px(y)} V${px(y + h)}"/>`;
  }
  const textTop = y + h / 2 - (node.lines.length * lineHeight) / 2;
  const texts = node.lines.map((line, i) =>
    `<text x="${px(cx)}" y="${px(textTop + i * lineHeight + lineHeight / 2 + fontSize * 0.35)}">${escapeHTML(line)}</text>`).join('');
  const groups = [];
  for (let g = node.parent; g?.name; g = g.parent)
    groups.push(`g${g.index}`);
  const of = groups.length ? ` data-dg-of="${groups.join(' ')}"` : '';
  const title = node.lines.join(' ') !== node.id ? `<title>${escapeHTML(node.id)}</title>` : '';
  return `<g class="dg-flow-node dg-flow-node--${node.shape}" data-dg-key="n${node.index}"${of}>${title}${shape}${texts}</g>`;
}

function renderFlow(code, props, env) {
  const model = parseFlow(code);
  const { root, nodes, groups, edges, errors } = model;
  if (!nodes.size) {
    if (!errors.length)
      errors.push({ line: 0, key: 'flowEmpty', severity: 'warning' });
    return { svg: null, errors };
  }

  const { fontSize, measure } = env;
  const right = props.direction === 'right';
  const mode = ['ortho', 'curved', 'straight'].includes(props.edges) ? props.edges : 'ortho';
  const gap = /^\d+$/.test(props.spacing ?? '') ? Number(props.spacing) : Math.round(fontSize * 2);
  const lineHeight = Math.round(fontSize * 1.3);
  const ctx = {
    right,
    fontSize,
    gap,
    layerGap: Math.round(gap * (right ? 1.8 : 1.4)),
    measure,
    lineHeight,
    titleHeight: Math.round(fontSize * 1.6),
  };

  for (const edge of edges) {
    if (edge.from === edge.to)
      edge.from.selfLoop = true;
  }
  for (const node of nodes.values())
    node.size = nodeSize(node, ctx);

  const size = layoutGroup(root, model, ctx);
  placeGroup(root, 0, 0, size, ctx);

  // ─── edges: points from the layer chains, ports spread over the sides ───
  // points of an edge: out of the groups of `from` (innermost first), at the level of both, into the groups of `to`
  const routes = [];
  const exits = new Map(edges.map(edge => [edge, []]));
  const entries = new Map(edges.map(edge => [edge, []]));
  const collect = group => {
    for (const { edge, chain, reversed } of group.layout.levelEdges) {
      const inner = chain.slice(1, -1).map(item => item.point);
      routes.push({ edge, level: reversed ? inner.reverse() : inner, reversed });
    }
    for (const { edge, out, points } of group.layout.borderEdges) {
      if (out)
        exits.get(edge).unshift(...points.map(item => item.point));
      else
        entries.get(edge).push(...points.map(item => item.point));
    }
    group.children.filter(child => child.isGroup).forEach(collect);
  };
  collect(root);
  for (const route of routes)
    route.inner = [...exits.get(route.edge), ...route.level, ...entries.get(route.edge)];

  // sides: a forward edge leaves at the end side and arrives at the start side, a turned one the other way
  const sides = new Map(); // "nodeIndex:side" -> [{ route, end: 'from'|'to', toward }]
  for (const route of routes) {
    const fromSide = route.reversed ? 'start' : 'end';
    const toSide = route.reversed ? 'end' : 'start';
    route.fromSide = fromSide;
    route.toSide = toSide;
    const towardFrom = route.inner[0] ?? center(route.edge.to.box);
    const towardTo = route.inner[route.inner.length - 1] ?? center(route.edge.from.box);
    const add = (node, side, entry) => {
      const key = `${node.index}:${side}`;
      if (!sides.has(key))
        sides.set(key, []);
      sides.get(key).push(entry);
    };
    add(route.edge.from, fromSide, { route, end: 'from', toward: towardFrom });
    add(route.edge.to, toSide, { route, end: 'to', toward: towardTo });
  }
  for (const [key, entries] of sides) {
    const node = [...nodes.values()].find(n => n.index === Number(key.split(':')[0]));
    const length = (right ? node.box.h : node.box.w) * PORT_SPREAD;
    entries.sort((a, b) => (right ? a.toward.y - b.toward.y : a.toward.x - b.toward.x));
    entries.forEach((entry, i) => {
      const offset = entries.length > 1 ? -length / 2 + (length * i) / (entries.length - 1) : 0;
      entry.route[`${entry.end}Offset`] = offset;
    });
  }

  const edgeParts = [];
  const labelParts = [];
  for (const route of routes) {
    const { edge } = route;
    let start = port(edge.from.box, route.fromSide, route.fromOffset ?? 0, right);
    let end = port(edge.to.box, route.toSide, route.toOffset ?? 0, right);
    const points = [start, ...route.inner, end];
    const endDir = arrival(points, mode, right);
    const startDir = arrival([...points].reverse(), mode, right);
    if (edge.end)
      points[points.length - 1] = end = { x: end.x - endDir.x * (ARROW - 1), y: end.y - endDir.y * (ARROW - 1) };
    if (edge.start)
      points[0] = start = { x: start.x - startDir.x * (ARROW - 1), y: start.y - startDir.y * (ARROW - 1) };
    const d = edgePath(points, mode, right);
    const tip = port(edge.to.box, route.toSide, route.toOffset ?? 0, right);
    const tail = port(edge.from.box, route.fromSide, route.fromOffset ?? 0, right);
    const heads = (edge.end ? arrowHead(tip, endDir) : '') + (edge.start ? arrowHead(tail, startDir) : '');
    edgeParts.push(`<g class="dg-flow-edge dg-flow-edge--${edge.style}" data-dg-key="e${edge.index}" data-dg-of="n${edge.from.index} n${edge.to.index}">`
      + `<path class="dg-flow-hit" d="${d}"/><path class="dg-flow-line" d="${d}"/>${heads}</g>`);

    if (edge.lines.length) {
      // on the part between the groups of both ends
      const before = points[exits.get(edge).length];
      const after = points[exits.get(edge).length + 1];
      const at = route.level.length ? route.level[0] : { x: (before.x + after.x) / 2, y: (before.y + after.y) / 2 };
      labelParts.push(renderLabel(edge, at, ctx, fontSize));
    }
  }

  // edges to the node itself: a loop on the right
  for (const edge of edges) {
    if (edge.from !== edge.to)
      continue;
    const { x, y, w, h } = edge.from.box;
    const top = y + h * 0.3;
    const bottom = y + h * 0.7;
    const d = `M${px(x + w)} ${px(top)} h${SELF_LOOP} V${px(bottom)} H${px(x + w + ARROW - 1)}`;
    edgeParts.push(`<g class="dg-flow-edge dg-flow-edge--${edge.style}" data-dg-key="e${edge.index}" data-dg-of="n${edge.from.index}">`
      + `<path class="dg-flow-hit" d="${d}"/><path class="dg-flow-line" d="${d}"/>${edge.end ? arrowHead({ x: x + w, y: bottom }, { x: -1, y: 0 }) : ''}</g>`);
    if (edge.lines.length)
      labelParts.push(renderLabel(edge, { x: x + w + SELF_LOOP + 4 + Math.max(...edge.lines.map(l => measure(l))) / 2, y: (top + bottom) / 2 }, ctx, fontSize));
  }

  // groups: outer ones first
  const groupParts = groups
    .slice()
    .sort((a, b) => a.depth - b.depth)
    .map(group => {
      const { x, y, w, h } = group.box;
      const color = `dg-c${(group.index % PALETTE_SIZE) + 1}`;
      return `<g class="dg-flow-group ${color}" data-dg-key="g${group.index}">`
        + `<rect x="${px(x)}" y="${px(y)}" width="${px(w)}" height="${px(h)}" rx="6"/>`
        + `<text x="${px(x + GROUP_PADDING)}" y="${px(y + GROUP_PADDING / 2 + ctx.titleHeight / 2 + fontSize * 0.35)}">${escapeHTML(group.name)}</text></g>`;
    });

  const nodeParts = [...nodes.values()].map(node => renderNode(node, ctx));

  // bounds (self loops / labels can reach out of the layout)
  const extraRight = Math.max(0, ...edges.filter(e => e.from === e.to).map(e =>
    e.from.box.x + e.from.box.w + SELF_LOOP + 8 + (e.lines.length ? Math.max(...e.lines.map(l => measure(l))) + 8 : 0) - size.w));
  const W = Math.ceil(size.w + extraRight + 2);
  const H = Math.ceil(size.h + 2);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${W} ${H}" width="${W}" height="${H}" role="img">`
      + `${groupParts.join('')}${edgeParts.join('')}${nodeParts.join('')}${labelParts.join('')}</svg>`,
    errors,
  };
}

const center = box => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

/** Text of an edge on a background, centered on a point. */
function renderLabel(edge, at, { measure, lineHeight }, fontSize) {
  const width = Math.max(...edge.lines.map(line => measure(line))) + 8;
  const height = edge.lines.length * lineHeight + 2;
  const top = at.y - height / 2;
  const texts = edge.lines.map((line, i) =>
    `<text x="${px(at.x)}" y="${px(top + 1 + i * lineHeight + lineHeight / 2 + fontSize * 0.35)}">${escapeHTML(line)}</text>`).join('');
  return `<g class="dg-flow-label" data-dg-of="e${edge.index}"><rect x="${px(at.x - width / 2)}" y="${px(top)}" width="${px(width)}" height="${px(height)}" rx="3"/>${texts}</g>`;
}

registerDiagramType({
  id: 'flow',
  properties: [
    { name: 'direction', values: ['down', 'right'] },
    { name: 'edges', values: ['ortho', 'curved', 'straight'] },
    { name: 'spacing', values: ['16', '24', '32', '48'] },
  ],
  render: renderFlow,
});
