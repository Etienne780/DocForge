import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote, fitText, PALETTE_SIZE } from './DiagramCore.js';
import { DATA_VALUE, SMALL, title, formatter, svgOf, dataNumber } from './DataCore.js';

// ─── Sankey (```diagram:sankey) ───────────────────────────────────────────────
// Amounts flowing from one node to the next, e.g. a budget or energy flows:
//   Budget -> Development: 60      flow: source -> target: amount (nodes are created on first use)
//   Development -> Frontend: 35    the same flow twice: the amounts are added
// Columns by the longest path from the sources, band width by amount,
// each band in the color of its source. `#` starts a comment line.
// Properties: unit, values=on|off|percent, direction=right|down.

const FLOW_REGEX = new RegExp(`^(.+?)\\s*->\\s*(.+?)\\s*:\\s*${DATA_VALUE}$`, 'i');
export const SANKEY_VALUE_REGEX = new RegExp(`^${DATA_VALUE}$`, 'i');
export const SANKEY_ARROW = '->';

const NODE = 12;         // thickness of a node bar
const LABEL_GAP = 6;
const RELAX = 8;         // rounds that move the nodes towards their neighbours

/**
 * @returns {{ nodes: Object[], links: Object[], flows: Object[], errors: Object[] }}
 *   nodes: { name, index, in: links, out: links },
 *   links: { source, target, value, index, lines } (the same flow summed),
 *   flows: { from, to, value (as written), line } (every flow line, for the diagram editor)
 */
export function parseSankey(code) {
  const nodes = [];
  const byName = new Map();
  const links = [];
  const byPair = new Map();
  const flows = [];
  const errors = [];
  const nodeOf = name => {
    if (!byName.has(name)) {
      const node = { name, index: nodes.length, in: [], out: [] };
      byName.set(name, node);
      nodes.push(node);
    }
    return byName.get(name);
  };
  // reach: is `to` reachable from `from` over the links so far
  const reaches = (from, to) => {
    const seen = new Set();
    const stack = [from];
    while (stack.length) {
      const node = stack.pop();
      if (node === to)
        return true;
      if (seen.has(node))
        continue;
      seen.add(node);
      stack.push(...node.out.map(link => link.target));
    }
    return false;
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;
    const match = text.match(FLOW_REGEX);
    if (!match) {
      errors.push({ line, key: 'sankeyLine' });
      return;
    }
    const from = unquote(match[1].trim());
    const to = unquote(match[2].trim());
    const rawValue = text.slice(text.lastIndexOf(':') + 1).trim();
    const value = dataNumber(match[3], line, errors);
    flows.push({ from: match[1].trim(), to: match[2].trim(), value: rawValue, line });
    if (value === null)
      return;
    if (!(value > 0)) {
      errors.push({ line, key: 'sankeyValue', vars: { value: rawValue } });
      return;
    }
    if (from === to) {
      errors.push({ line, key: 'sankeySelf', vars: { name: from } });
      return;
    }
    const source = nodeOf(from);
    const target = nodeOf(to);
    const pair = `${source.index}\0${target.index}`;
    if (byPair.has(pair)) {
      const link = byPair.get(pair);
      link.value += value;
      link.lines.push(line);
      return;
    }
    if (reaches(target, source)) {
      errors.push({ line, key: 'sankeyCycle', vars: { from, to }, severity: 'warning' });
      return;
    }
    const link = { source, target, value, index: links.length, lines: [line] };
    links.push(link);
    byPair.set(pair, link);
    source.out.push(link);
    target.in.push(link);
  });
  return { nodes, links, flows, errors };
}

function renderSankey(code, props, env) {
  const { nodes, links, errors } = parseSankey(code);
  if (!links.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'sankeyEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const used = nodes.filter(node => node.in.length || node.out.length);
  const down = props.direction === 'down';
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const mode = ['off', 'percent'].includes(props.values) ? props.values : 'on';
  const sum = list => list.reduce((total, link) => total + link.value, 0);
  for (const node of used) {
    node.value = Math.max(sum(node.in), sum(node.out));
    node.color = (node.index % PALETTE_SIZE) + 1;
  }
  const total = sum(used.filter(node => !node.in.length).flatMap(node => node.out));
  const valueText = node => (mode === 'percent' ? format.percent((node.value / total) * 100) : format.value(node.value));
  const label = node => (mode === 'off' ? node.name : `${node.name} ${valueText(node)}`);

  // columns: longest path from the sources
  const layerOf = new Map();
  const depth = node => {
    if (!layerOf.has(node))
      layerOf.set(node, node.in.length ? Math.max(...node.in.map(link => depth(link.source) + 1)) : 0);
    return layerOf.get(node);
  };
  used.forEach(depth);
  const last = Math.max(...layerOf.values());
  for (const node of used)
    node.layer = layerOf.get(node);
  const columns = Array.from({ length: last + 1 }, () => []);
  for (const node of used)
    columns[node.layer].push(node);

  // along: the direction of the flow; across: the stacking of a column
  const small = fontSize * SMALL;
  const gap = Math.round(fontSize * (down ? 1.2 : 0.9));
  const labelHeight = Math.round(fontSize * 1.4);
  const alongLength = down ? Math.max(200, last * labelHeight * 5) : W;
  // across: by the fullest column, so a few flows don't become huge bands
  const fullest = Math.max(...columns.map(column => column.length));
  const acrossLength = Math.round(Math.min(down ? W : 480, Math.max(120, fullest * fontSize * 4)));
  const scale = Math.min(...columns.map(column => (acrossLength - (column.length - 1) * gap) / sum(column.map(node => ({ value: node.value })))));
  for (const node of used) {
    node.size = Math.max(2, node.value * scale);
    node.along = last ? (node.layer / last) * (alongLength - NODE - (down ? labelHeight : 0)) : 0;
  }

  // order in the columns: by the middle of the neighbours (both ways), then pushed apart
  const middle = node => node.pos + node.size / 2;
  const stack = column => {
    let at = 0;
    for (const node of column) {
      node.pos = at;
      at += node.size + gap;
    }
    const shift = (acrossLength - (at - gap)) / 2;
    column.forEach(node => { node.pos += shift; });
  };
  columns.forEach(stack);
  const weighted = (node, links, other) => {
    const weight = sum(links);
    return weight ? links.reduce((s, link) => s + middle(link[other]) * link.value, 0) / weight : middle(node);
  };
  const resolve = column => {
    column.sort((a, b) => a.pos - b.pos);
    let at = 0;
    for (const node of column) {
      node.pos = Math.max(node.pos, at);
      at = node.pos + node.size + gap;
    }
    let end = acrossLength;
    for (const node of [...column].reverse()) {
      node.pos = Math.min(node.pos, end - node.size);
      end = node.pos - gap;
    }
  };
  for (let round = 0; round < RELAX; round++) {
    const forward = round % 2 === 0;
    const order = forward ? columns.slice(1) : columns.slice(0, -1).reverse();
    for (const column of order) {
      for (const node of column)
        node.pos = weighted(node, forward ? node.in : node.out, forward ? 'source' : 'target') - node.size / 2;
      resolve(column);
    }
  }

  // bands: stacked at their nodes in the order of the other ends
  for (const node of used) {
    node.out.sort((a, b) => a.target.pos - b.target.pos);
    node.in.sort((a, b) => a.source.pos - b.source.pos);
    let at = node.pos;
    for (const link of node.out) {
      link.width = link.value * scale;
      link.from = at;
      at += link.width;
    }
    at = node.pos;
    for (const link of node.in) {
      link.to = at;
      at += link.value * scale;
    }
  }

  const point = (along, across) => (down ? `${px(across)},${px(along)}` : `${px(along)},${px(across)}`);
  const parts = [];
  for (const link of links) {
    const a0 = link.source.along + NODE;
    const a1 = link.target.along;
    const mid = (a0 + a1) / 2;
    const d = `M${point(a0, link.from)}C${point(mid, link.from)} ${point(mid, link.to)} ${point(a1, link.to)}`
      + `L${point(a1, link.to + link.width)}C${point(mid, link.to + link.width)} ${point(mid, link.from + link.width)} ${point(a0, link.from + link.width)}Z`;
    parts.push(`<path class="dg-sankey-link dg-c${link.source.color}" data-dg-key="l${link.index}" data-dg-of="n${link.source.index} n${link.target.index}" d="${d}">`
      + `${title([`${link.source.name} → ${link.target.name}`, format.value(link.value)])}</path>`);
  }
  for (const node of used) {
    const box = down
      ? { x: node.pos, y: node.along, w: node.size, h: NODE }
      : { x: node.along, y: node.pos, w: NODE, h: node.size };
    const text = label(node);
    let labelSvg;
    if (down) {
      const fitted = fitText(text, Math.min(acrossLength, Math.max(node.size + gap, 40)), measure);
      // inside the svg at the edges
      const half = measure(fitted) / 2;
      const x = Math.min(acrossLength - half, Math.max(half, box.x + box.w / 2));
      labelSvg = `<text x="${px(x)}" y="${px(box.y + NODE + LABEL_GAP + fontSize * 0.8)}" text-anchor="middle">${escapeHTML(fitted)}</text>`;
    } else {
      const end = node.layer === last && last > 0;
      const x = end ? box.x - LABEL_GAP : box.x + NODE + LABEL_GAP;
      const room = last ? W / (last + 1) - NODE - LABEL_GAP * 2 : W - NODE - LABEL_GAP;
      labelSvg = `<text x="${px(x)}" y="${px(box.y + box.h / 2 + fontSize * 0.35)}"${end ? ' text-anchor="end"' : ''}>${escapeHTML(fitText(text, room, measure))}</text>`;
    }
    parts.push(`<g class="dg-sankey-node dg-c${node.color}" data-dg-key="n${node.index}">${title([node.name, valueText(node)])}`
      + `<rect x="${px(box.x)}" y="${px(box.y)}" width="${px(box.w)}" height="${px(box.h)}" rx="2"/>${labelSvg}</g>`);
  }
  const H = down ? alongLength + Math.ceil(small) : acrossLength;
  return { svg: svgOf(down ? acrossLength : W, H, parts), errors };
}

registerDiagramType({
  id: 'sankey',
  properties: [
    { name: 'unit', hasValue: true, values: ['€', '$', 'kWh', '%'] },
    { name: 'values', values: ['on', 'off', 'percent'] },
    { name: 'direction', values: ['right', 'down'] },
  ],
  render: renderSankey,
});
