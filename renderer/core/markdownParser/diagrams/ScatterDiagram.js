import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote } from './DiagramCore.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import {
  DATA_VALUE, TICK_GAP, SWATCH, LEGEND_GAP, SMALL,
  colorClass, title, isOn, numberProp, isNumberProp, formatter, niceScale, renderLegend, assignColors, svgOf,
} from './DataCore.js';

// ─── Scatter (```diagram:scatter) ─────────────────────────────────────────────
// Points with x / y, as a plain scatter plot or a matrix with 4 labeled fields (quadrants="…"):
//   Dark Mode: 0.2, 0.8                 one point per line: name: x, y
//   Sync-Server: 0.9, 0.9, 30 cloud     third value = size (bubble), a group id at the end = color + legend
//   group cloud color=2 Cloud services  group: palette color 1-8 and legend text, optional
// A unit after a value is ignored. `#` starts a comment line.
// Properties: x / y (axis titles), min-x, max-x, min-y, max-y, quadrants="top left, top right, bottom left,
// bottom right", labels=on|off, trend, grid, legend, format, height.

const GROUP_ID = '[\\w.-]+';
const GROUP_REGEX = new RegExp(`^group\\s+(${GROUP_ID})(?:\\s+color=(\\S*))?(?:\\s+(.*))?$`, 'i');
// each value twice: as written and its number
const POINT_REGEX = new RegExp(`^(.+)\\s*:\\s*(${DATA_VALUE})\\s*,\\s*(${DATA_VALUE})(?:\\s*,\\s*(${DATA_VALUE}))?(?:\\s+(${GROUP_ID}))?\\s*$`, 'i');
export const SCATTER_VALUE_REGEX = new RegExp(`^${DATA_VALUE}$`, 'i');

const POINT_R = 5;
const MAX_BUBBLE = 22;      // radius of the largest bubble
const MIN_BUBBLE = 3;
const QUADRANT_COLORS = [1, 2, 3, 4];

const number = text => Number(text.replace(/_/g, ''));

/**
 * @returns {{ points: Object[], groups: Object[], errors: Object[] }}
 *   points: { label, x, y, size (null = none), group (group or null), line, raw: { x, y, size } (as written) },
 *   groups: { id, color, text, index, explicit, line }
 */
export function parseScatter(code) {
  const points = [];
  const groups = [];
  const errors = [];
  const byId = new Map();
  const group = (id, line) => {
    if (!byId.has(id)) {
      const entry = { id, color: null, text: '', index: groups.length, explicit: false, line };
      byId.set(id, entry);
      groups.push(entry);
    }
    return byId.get(id);
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    let match = text.match(GROUP_REGEX);
    if (match) {
      const entry = group(match[1], line);
      if (entry.explicit) {
        errors.push({ line, key: 'scatterGroupTwice', vars: { id: match[1] }, severity: 'warning' });
        return;
      }
      entry.explicit = true;
      entry.line = line;
      entry.text = unquote(match[3] ?? '');
      if (match[2] !== undefined) {
        const n = Number(match[2]);
        if (Number.isInteger(n) && n >= 1 && n <= PALETTE_SIZE)
          entry.color = n;
        else
          errors.push({ line, key: 'memoryColor', vars: { max: PALETTE_SIZE } });
      }
      return;
    }

    match = text.match(POINT_REGEX);
    if (!match) {
      errors.push({ line, key: 'scatterLine' });
      return;
    }
    const [, label, rawX, x, rawY, y, rawSize, size, groupId] = match;
    let sizeValue = size === undefined ? null : number(size);
    if (sizeValue !== null && !(sizeValue > 0)) {
      errors.push({ line, key: 'scatterSize', vars: { value: size }, severity: 'warning' });
      sizeValue = null;
    }
    points.push({
      label: unquote(label.trim()),
      x: number(x),
      y: number(y),
      size: sizeValue,
      group: groupId ? group(groupId, line) : null,
      line,
      raw: { x: rawX, y: rawY, size: rawSize ?? '' },
    });
  });
  return { points, groups, errors };
}

/** Part of the line a-b inside the rect (Liang-Barsky), null if outside. */
function clipLine(a, b, rect) {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - rect.x0], [dx, rect.x1 - a.x], [-dy, a.y - rect.y0], [dy, rect.y1 - a.y]]) {
    if (p === 0) {
      if (q < 0)
        return null;
      continue;
    }
    const r = q / p;
    if (p < 0)
      t0 = Math.max(t0, r);
    else
      t1 = Math.min(t1, r);
    if (t0 > t1)
      return null;
  }
  return [{ x: a.x + t0 * dx, y: a.y + t0 * dy }, { x: a.x + t1 * dx, y: a.y + t1 * dy }];
}

/** Least squares line y = m x + c, null with fewer than 2 different x. */
function regression(list) {
  const n = list.length;
  if (n < 2)
    return null;
  const mx = list.reduce((sum, p) => sum + p.x, 0) / n;
  const my = list.reduce((sum, p) => sum + p.y, 0) / n;
  const sxx = list.reduce((sum, p) => sum + (p.x - mx) ** 2, 0);
  if (!sxx)
    return null;
  const m = list.reduce((sum, p) => sum + (p.x - mx) * (p.y - my), 0) / sxx;
  return { m, c: my - m * mx, from: Math.min(...list.map(p => p.x)), to: Math.max(...list.map(p => p.x)) };
}

function renderScatter(code, props, env) {
  const { points, groups, errors } = parseScatter(code);
  if (!points.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'scatterEmpty', severity: 'warning' });
    return { svg: null, errors };
  }

  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);
  const quadrants = typeof props.quadrants === 'string'
    ? props.quadrants.split(',').map(part => part.trim()).slice(0, 4)
    : null;
  const grid = props.grid ? props.grid !== 'off' : !quadrants;
  const labels = props.labels !== 'off';
  const xTitle = typeof props.x === 'string' ? props.x : '';
  const yTitle = typeof props.y === 'string' ? props.y : '';
  assignColors(groups);
  const pointColor = point => (point.group ? colorClass(point.group) : groups.length ? 'dg-plain' : 'dg-c1');

  // legend (groups only)
  const legendPosition = props.legend === 'off' || !groups.length ? null : props.legend === 'right' ? 'right' : 'bottom';
  const legendItems = groups.map(g => ({ text: g.text || g.id, colorClass: colorClass(g), key: `g${g.index}` }));
  const legendRightWidth = legendPosition === 'right'
    ? Math.min(W * 0.35, SWATCH + 6 + Math.max(...legendItems.map(item => measure(item.text))))
    : 0;
  const plotRight = W - (legendRightWidth ? legendRightWidth + LEGEND_GAP : 0) - 4;

  // ranges: a little room around the points; a matrix starts at 0 (its middle splits the fields)
  const range = (values, fixedMin, fixedMax) => {
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    const pad = (hi - lo) * 0.05 || Math.abs(hi) * 0.1 || 1;
    if (quadrants && lo >= 0)
      lo = 0;
    else
      lo -= pad;
    hi += pad;
    if (lo < 0 && Math.min(...values) >= 0 && !quadrants)
      lo = 0;
    return [lo, hi, fixedMin, fixedMax];
  };
  const heightProp = numberProp(props.height);
  const plotHeight = heightProp ?? Math.max(200, Math.min(380, Math.round(W * 0.5)));
  const [ylo, yhi, yMin, yMax] = range(points.map(p => p.y), numberProp(props['min-y']), numberProp(props['max-y']));
  const yScale = niceScale(ylo, yhi, Math.max(2, Math.floor(plotHeight / 48)), yMin, yMax);
  const showTicks = !quadrants;
  const tickWidth = showTicks ? Math.max(...yScale.ticks.map(v => measure(format.number(v), SMALL))) : 0;
  const titleRoom = lineHeight + 4;
  const top = Math.ceil(small / 2) + 2;
  const plot = {
    x0: (yTitle ? titleRoom : 0) + (showTicks ? tickWidth + TICK_GAP : 2),
    x1: plotRight,
    y0: top,
    y1: top + plotHeight,
  };
  const [xlo, xhi, xMin, xMax] = range(points.map(p => p.x), numberProp(props['min-x']), numberProp(props['max-x']));
  const xScale = niceScale(xlo, xhi, Math.max(2, Math.floor((plot.x1 - plot.x0) / 90)), xMin, xMax);
  const toX = v => plot.x0 + ((v - xScale.min) / (xScale.max - xScale.min)) * (plot.x1 - plot.x0);
  const toY = v => plot.y1 - ((v - yScale.min) / (yScale.max - yScale.min)) * (plot.y1 - plot.y0);
  let H = plot.y1 + (showTicks ? TICK_GAP / 2 + small : 0) + (xTitle ? titleRoom : 0) + 4;

  const parts = [];

  // matrix fields
  if (quadrants) {
    const midX = toX((xScale.min + xScale.max) / 2);
    const midY = toY((yScale.min + yScale.max) / 2);
    const fields = [
      { x: plot.x0, y: plot.y0, w: midX - plot.x0, h: midY - plot.y0, tx: plot.x0 + 8, ty: plot.y0 + fontSize + 4, anchor: 'start' },
      { x: midX, y: plot.y0, w: plot.x1 - midX, h: midY - plot.y0, tx: plot.x1 - 8, ty: plot.y0 + fontSize + 4, anchor: 'end' },
      { x: plot.x0, y: midY, w: midX - plot.x0, h: plot.y1 - midY, tx: plot.x0 + 8, ty: plot.y1 - 8, anchor: 'start' },
      { x: midX, y: midY, w: plot.x1 - midX, h: plot.y1 - midY, tx: plot.x1 - 8, ty: plot.y1 - 8, anchor: 'end' },
    ];
    fields.forEach((field, i) => {
      const name = quadrants[i] ?? '';
      parts.push(`<g class="dg-scatter-field dg-c${QUADRANT_COLORS[i]}" data-dg-key="q${i}">`
        + `<rect x="${px(field.x)}" y="${px(field.y)}" width="${px(field.w)}" height="${px(field.h)}"/>`
        + (name ? `<text x="${px(field.tx)}" y="${px(field.ty)}" text-anchor="${field.anchor}">${escapeHTML(name)}</text>` : '')
        + '</g>');
    });
    parts.push(`<line class="dg-chart-axis" x1="${px(midX)}" y1="${px(plot.y0)}" x2="${px(midX)}" y2="${px(plot.y1)}"/>`
      + `<line class="dg-chart-axis" x1="${px(plot.x0)}" y1="${px(midY)}" x2="${px(plot.x1)}" y2="${px(midY)}"/>`);
  }

  // grid, ticks and axes
  for (const v of yScale.ticks) {
    const y = toY(v);
    if (grid)
      parts.push(`<line class="dg-chart-grid" x1="${px(plot.x0)}" y1="${px(y)}" x2="${px(plot.x1)}" y2="${px(y)}"/>`);
    if (showTicks)
      parts.push(`<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(y + small * 0.35)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
  }
  for (const v of xScale.ticks) {
    const x = toX(v);
    if (grid)
      parts.push(`<line class="dg-chart-grid" x1="${px(x)}" y1="${px(plot.y0)}" x2="${px(x)}" y2="${px(plot.y1)}"/>`);
    if (showTicks)
      parts.push(`<text class="dg-chart-tick" x="${px(x)}" y="${px(plot.y1 + TICK_GAP / 2 + small)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
  }
  parts.push(`<path class="dg-chart-axis dg-scatter-frame" d="M${px(plot.x0)},${px(plot.y0)}V${px(plot.y1)}H${px(plot.x1)}"/>`);
  if (xTitle)
    parts.push(`<text class="dg-scatter-title" x="${px((plot.x0 + plot.x1) / 2)}" y="${px(H - 4 - lineHeight * 0.3)}" text-anchor="middle">${escapeHTML(xTitle)}</text>`);
  if (yTitle) {
    const cy = (plot.y0 + plot.y1) / 2;
    const tx = lineHeight * 0.75;
    parts.push(`<text class="dg-scatter-title" x="${px(tx)}" y="${px(cy)}" transform="rotate(-90 ${px(tx)} ${px(cy)})" text-anchor="middle">${escapeHTML(yTitle)}</text>`);
  }

  // trend lines: per group, or one over all points
  if (isOn(props.trend)) {
    const sets = groups.length
      ? groups.map(g => ({ list: points.filter(p => p.group === g), cls: colorClass(g), of: ` data-dg-of="g${g.index}"` }))
      : [{ list: points, cls: 'dg-c1', of: '' }];
    for (const { list, cls, of } of sets) {
      const fit = regression(list);
      if (!fit)
        continue;
      const a = { x: toX(fit.from), y: toY(fit.m * fit.from + fit.c) };
      const b = { x: toX(fit.to), y: toY(fit.m * fit.to + fit.c) };
      const clipped = clipLine(a, b, plot);
      if (clipped)
        parts.push(`<line class="dg-scatter-trend ${cls}"${of} x1="${px(clipped[0].x)}" y1="${px(clipped[0].y)}" x2="${px(clipped[1].x)}" y2="${px(clipped[1].y)}"/>`);
    }
  }

  // points: the largest first, so a smaller one lies on top and can be hovered
  const maxSize = Math.max(0, ...points.map(p => p.size ?? 0));
  const radius = point => (point.size === null || !maxSize ? POINT_R : Math.max(MIN_BUBBLE, Math.sqrt(point.size / maxSize) * MAX_BUBBLE));
  const order = points.map((point, i) => i).sort((a, b) => radius(points[b]) - radius(points[a]) || a - b);
  const dots = [];
  const texts = [];
  for (const i of order) {
    const point = points[i];
    const cx = Math.min(plot.x1, Math.max(plot.x0, toX(point.x)));
    const cy = Math.min(plot.y1, Math.max(plot.y0, toY(point.y)));
    const r = radius(point);
    const of = point.group ? ` data-dg-of="g${point.group.index}"` : '';
    const tip = title([
      point.label,
      `${xTitle || 'x'}: ${format.value(point.x)}, ${yTitle || 'y'}: ${format.value(point.y)}`,
      point.size !== null ? format.number(point.size) : '',
      point.group ? point.group.text || point.group.id : '',
    ]);
    dots.push(`<circle class="dg-scatter-point ${pointColor(point)}" data-dg-key="p${i}"${of} cx="${px(cx)}" cy="${px(cy)}" r="${px(r)}">${tip}</circle>`);
    if (labels && point.label) {
      const width = measure(point.label, SMALL);
      const right = cx + r + 4 + width <= W;
      texts.push(`<text class="dg-scatter-label" data-dg-of="p${i}" x="${px(right ? cx + r + 4 : cx - r - 4)}" y="${px(cy + small * 0.35)}" text-anchor="${right ? 'start' : 'end'}" font-size="${px(small)}">${escapeHTML(point.label)}</text>`);
    }
  }
  parts.push(...dots, ...texts);

  if (legendPosition === 'bottom') {
    const legend = renderLegend(legendItems, { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(legend.svg);
    H += LEGEND_GAP / 2 + legend.height;
  } else if (legendPosition === 'right') {
    parts.push(renderLegend(legendItems, { x: W - legendRightWidth, y: plot.y0, W: legendRightWidth, fontSize, measure, vertical: true }).svg);
  }
  return { svg: svgOf(W, H, parts), errors };
}

registerDiagramType({
  id: 'scatter',
  properties: [
    { name: 'x', hasValue: true, form: { grow: true } },
    { name: 'y', hasValue: true, form: { grow: true } },
    { name: 'quadrants', hasValue: true, form: { grow: true } },
    { name: 'min-x', hasValue: true, valid: isNumberProp, form: { range: 'x' } },
    { name: 'max-x', hasValue: true, valid: isNumberProp, form: { range: 'x' } },
    { name: 'min-y', hasValue: true, valid: isNumberProp, form: { range: 'y' } },
    { name: 'max-y', hasValue: true, valid: isNumberProp, form: { range: 'y' } },
    { name: 'labels', values: ['on', 'off'] },
    { name: 'trend' },
    { name: 'grid', values: ['on', 'off'] },
    { name: 'legend', values: ['bottom', 'right', 'off'] },
    { name: 'format', values: ['full', 'short'] },
    { name: 'height', hasValue: true, values: ['200', '300', '400'], valid: value => numberProp(value) > 0 },
  ],
  render: renderScatter,
});
