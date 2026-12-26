import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote, fitText } from './DiagramCore.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import { TICK_GAP, SMALL, colorClass, title, assignColors, renderLegend, svgOf, LEGEND_GAP } from './DataCore.js';
import { DATE, TIME_SCALES, parseDate, formatDay, timeAxis, placeTickLabels, todayProp, isTodayProp } from './TimeCore.js';

// ─── Timeline (```diagram:timeline) ───────────────────────────────────────────
// Events and periods on a time axis, e.g. a roadmap or a version history:
//   2026-01-15        v2.0  First version      event: date, title, after two spaces a text
//   2026-03..2026-05  Beta phase  beta         period: from..to (bar), `beta` = a declared group
//   2026-12           v3.0  Diagrams  milestone
//   group beta color=3 Beta                    group: palette color 1-8 and legend text
// Dates YYYY, YYYY-MM or YYYY-MM-DD (a date stands for its whole period). The last word may be
// `milestone` (highlighted) and before it the id of a group. `#` starts a comment line.
// Properties: scale=day|week|month|year|auto, orientation=horizontal|vertical, today, legend=on|off.

const GROUP_ID = '[\\w.-]+';
const GROUP_REGEX = new RegExp(`^group\\s+(${GROUP_ID})(?:\\s+color=(\\S*))?(?:\\s+(.*))?$`, 'i');
const ITEM_REGEX = new RegExp(`^(${DATE})(?:\\s*\\.\\.\\s*(${DATE}))?(?:\\s+(.*))?$`);
/** Something that looks like a date at the start (to name it when it isn't valid). */
const DATE_LIKE_REGEX = /^(\d{4}(?:-\d+)*)(?:\s*\.\.\s*(\d{4}(?:-\d+)*))?(?:\s|$)/;
export const TIMELINE_DATE_REGEX = new RegExp(`^${DATE}$`);
export const TIMELINE_MILESTONE = 'milestone';

const DOT_R = 5;
const DIAMOND = 7;
const BAR = 8;          // thickness of a period bar
const LANE_GAP = 4;
const LABEL_GAP = 6;
const LEADER = 10;      // room between the labels and the axis

/**
 * @returns {{ items: Object[], groups: Object[], errors: Object[] }}
 *   items: { title, text, start, end (exclusive), period, milestone, group (group or null), line,
 *     raw: { from, to } (as written, to '' = event), precision },
 *   groups: { id, color, text, index, line }
 */
export function parseTimeline(code) {
  const lines = code.split('\n');
  const groups = [];
  const byId = new Map();
  const errors = [];

  // groups first: an item may name one declared further down
  lines.forEach((raw, i) => {
    const match = raw.trim().match(GROUP_REGEX);
    if (!match)
      return;
    const line = i + 1;
    if (byId.has(match[1])) {
      errors.push({ line, key: 'scatterGroupTwice', vars: { id: match[1] }, severity: 'warning' });
      return;
    }
    const group = { id: match[1], color: null, text: unquote(match[3] ?? ''), index: groups.length, line };
    if (match[2] !== undefined) {
      const n = Number(match[2]);
      if (Number.isInteger(n) && n >= 1 && n <= PALETTE_SIZE)
        group.color = n;
      else
        errors.push({ line, key: 'memoryColor', vars: { max: PALETTE_SIZE } });
    }
    byId.set(group.id, group);
    groups.push(group);
  });

  const items = [];
  lines.forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#') || GROUP_REGEX.test(text))
      return;

    const match = text.match(ITEM_REGEX);
    const from = match && parseDate(match[1]);
    const to = match?.[2] ? parseDate(match[2]) : null;
    if (!from || (match[2] && !to)) {
      const like = text.match(DATE_LIKE_REGEX);
      const wrong = like && (!parseDate(like[1]) ? like[1] : like[2]);
      errors.push(wrong ? { line, key: 'timelineDate', vars: { value: wrong } } : { line, key: 'timelineLine' });
      return;
    }

    // the last words: group id, milestone
    const words = (match[3] ?? '').trim().split(/\s+/).filter(Boolean);
    let milestone = false;
    let group = null;
    if (words.length && words.at(-1).toLowerCase() === TIMELINE_MILESTONE) {
      milestone = true;
      words.pop();
    }
    if (words.length && byId.has(words.at(-1))) {
      group = byId.get(words.pop());
      if (!milestone && words.length && words.at(-1).toLowerCase() === TIMELINE_MILESTONE) {
        milestone = true;
        words.pop();
      }
    }
    // title, after two spaces the text
    const columns = _columns((match[3] ?? '').trim(), words.length);
    let start = from.start;
    let end = to ? to.end : from.end;
    if (to && to.end <= from.start) {
      errors.push({ line, key: 'timelineOrder', vars: { from: match[1], to: match[2] }, severity: 'warning' });
      start = to.start;
      end = from.end;
    }
    items.push({
      title: unquote(columns.title),
      text: unquote(columns.text),
      start,
      end,
      period: Boolean(to),
      milestone,
      group,
      line,
      precision: from.precision,
      raw: { from: match[1], to: match[2] ?? '' },
    });
  });
  return { items, groups, errors };
}

/** Title and text of the first `count` words of `text`: two or more spaces split them. */
function _columns(text, count) {
  // cut after the count-th word, keeping the spacing as written
  let cut = 0;
  for (let n = 0; n < count; n++) {
    const word = text.slice(cut).match(/^\s*\S+/);
    if (!word)
      break;
    cut += word[0].length;
  }
  const [head, ...tail] = text.slice(0, cut).trim().split(/\s{2,}/);
  return { title: head ?? '', text: tail.join(' ') };
}

function renderTimeline(code, props, env) {
  const { items, groups, errors } = parseTimeline(code);
  if (!items.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'timelineEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  assignColors(groups);
  const today = todayProp(props.today);
  const scale = TIME_SCALES.includes(props.scale) ? props.scale : 'auto';
  const vertical = props.orientation === 'vertical';
  const legend = props.legend !== 'off' && groups.length > 0;
  const context = { items, groups, today, scale, legend, ...env };
  // vertical: only as wide as its labels need
  const { svg, height, width = env.width } = vertical ? _renderVertical(context) : _renderHorizontal(context);
  return { svg: svgOf(width, height, svg), errors };
}

/** Shared parts: range, colors, tooltips. */
function _prepare({ items, groups, today, fontSize }) {
  const lo = Math.min(...items.map(item => item.start), today ?? Infinity);
  // an event spans its whole period (2026: the year) so the axis fits its precision
  const hi = Math.max(...items.map(item => item.end), today === null ? -Infinity : today + 1);
  const color = item => (item.group ? colorClass(item.group) : groups.length ? 'dg-plain' : 'dg-c1');
  const of = item => (item.group ? ` data-dg-of="g${item.group.index}"` : '');
  const tip = item => title([
    item.title,
    item.period ? `${formatDay(item.start, 'day')} – ${formatDay(item.end - 1, 'day')}` : formatDay(item.start, item.precision),
    item.text,
    item.group ? item.group.text || item.group.id : '',
  ]);
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);
  const labelHeight = item => lineHeight + (item.text ? Math.round(small * 1.3) : 0);
  return { lo, hi, color, of, tip, small, lineHeight, labelHeight };
}

/** Marker of an event on the axis: a dot, a diamond for a milestone. */
function _marker(item, i, x, y, base) {
  const cls = `dg-timeline-event${item.milestone ? ' dg-timeline-event--milestone' : ''} ${base.color(item)}`;
  const shape = item.milestone
    ? `<path d="M${px(x)},${px(y - DIAMOND)}L${px(x + DIAMOND)},${px(y)}L${px(x)},${px(y + DIAMOND)}L${px(x - DIAMOND)},${px(y)}Z"/>`
    : `<circle cx="${px(x)}" cy="${px(y)}" r="${DOT_R}"/>`;
  return `<g class="${cls}" data-dg-key="i${i}"${base.of(item)}>${shape}${base.tip(item)}</g>`;
}

/** Title (bold for a milestone) and text below it, `anchor` at x. */
function _label(item, i, x, top, anchor, base, maxWidth, measure) {
  const cls = `dg-timeline-label${item.milestone ? ' dg-timeline-label--milestone' : ''}`;
  const head = fitText(item.title, maxWidth, measure);
  const note = item.text ? fitText(item.text, maxWidth, measure, SMALL) : '';
  return `<g class="${cls}" data-dg-of="i${i}">`
    + `<text x="${px(x)}" y="${px(top + base.lineHeight * 0.75)}" text-anchor="${anchor}">${escapeHTML(head)}</text>`
    + (note ? `<text class="dg-timeline-note" x="${px(x)}" y="${px(top + base.lineHeight + base.small * 0.95)}" text-anchor="${anchor}" font-size="${px(base.small)}">${escapeHTML(note)}</text>` : '')
    + '</g>';
}

/** Period lanes: each period in the first lane where it doesn't touch the one before (from / to in px). */
function _lanes(spans) {
  const ends = [];
  return spans.map(({ from, to }) => {
    let lane = ends.findIndex(end => end + LANE_GAP <= from);
    if (lane === -1)
      lane = ends.push(-Infinity) - 1;
    ends[lane] = to;
    return lane;
  });
}

function _legend(context, y) {
  const items = context.groups.map(g => ({ text: g.text || g.id, colorClass: colorClass(g), key: `g${g.index}` }));
  return renderLegend(items, { x: 0, y, W: context.width, fontSize: context.fontSize, measure: context.measure });
}

// ─── Horizontal: time to the right, labels above and below ────────────────────

function _renderHorizontal(context) {
  const { items, today, scale, width: W, measure } = context;
  const base = _prepare(context);
  const { small, lineHeight } = base;
  const pad = 4;
  const axis = timeAxis(base.lo, base.hi, W - 2 * pad, label => measure(label, SMALL) + 16, scale);
  const toX = day => pad + ((day - axis.from) / (axis.to - axis.from)) * (W - 2 * pad);
  const maxWidth = Math.min(W, Math.max(120, W * 0.4));

  // events: alternately above and below, each side in rows that don't overlap
  const events = items.map((item, i) => ({ item, i })).filter(({ item }) => !item.period).sort((a, b) => a.item.start - b.item.start);
  const rows = { above: [], below: [] };
  const placed = events.map(({ item, i }, n) => {
    const side = n % 2 ? 'below' : 'above';
    const x = toX(item.start);
    const w = Math.min(maxWidth, Math.max(measure(item.title), item.text ? measure(item.text, SMALL) : 0));
    const left = Math.min(Math.max(0, x - w / 2), W - w);
    let row = rows[side].findIndex(end => end + 12 <= left);
    if (row === -1)
      row = rows[side].push(-Infinity) - 1;
    rows[side][row] = left + w;
    return { item, i, side, row, x, left, w };
  });
  const rowHeight = Math.max(...events.map(({ item }) => base.labelHeight(item)), lineHeight) + LABEL_GAP;

  // periods: bars in lanes above the axis, the label inside or behind the bar
  const periods = items.map((item, i) => ({ item, i })).filter(({ item }) => item.period).sort((a, b) => a.item.start - b.item.start);
  const barHeight = Math.round(lineHeight * 1.1);
  const spans = periods.map(({ item }) => {
    const from = toX(item.start);
    const to = toX(item.end);
    const text = measure(item.title, SMALL) + 8;
    return { from, to: Math.max(to, text <= to - from ? to : Math.min(W, to + text)) };
  });
  const lanes = _lanes(spans);
  const laneCount = lanes.length ? Math.max(...lanes) + 1 : 0;

  const top = 4;
  const aboveHeight = rows.above.length * rowHeight;
  const laneTop = top + aboveHeight + (rows.above.length ? LEADER : 0);
  const axisY = laneTop + laneCount * (barHeight + LANE_GAP) + (laneCount ? LANE_GAP : 0);
  const tickY = axisY + TICK_GAP / 2 + small;
  const belowTop = tickY + small * 0.4 + LEADER;
  let H = belowTop + rows.below.length * rowHeight;
  const parts = [];

  // grid and ticks
  for (const tick of axis.ticks) {
    const x = toX(tick.day);
    if (laneCount)
      parts.push(`<line class="dg-chart-grid" x1="${px(x)}" y1="${px(laneTop)}" x2="${px(x)}" y2="${px(axisY)}"/>`);
    parts.push(`<line class="dg-timeline-tick" x1="${px(x)}" y1="${px(axisY - 3)}" x2="${px(x)}" y2="${px(axisY + 3)}"/>`);
  }
  for (const { label, x, anchor } of placeTickLabels(axis.ticks, toX, 0, W, text => measure(text, SMALL)))
    parts.push(`<text class="dg-chart-tick" x="${px(x)}" y="${px(tickY)}" text-anchor="${anchor}" font-size="${px(small)}">${escapeHTML(label)}</text>`);
  parts.push(`<line class="dg-timeline-axis" x1="${px(toX(axis.from))}" y1="${px(axisY)}" x2="${px(toX(axis.to))}" y2="${px(axisY)}"/>`);

  // periods
  periods.forEach(({ item, i }, n) => {
    const x0 = toX(item.start);
    const x1 = Math.max(x0 + 2, toX(item.end));
    const y = laneTop + lanes[n] * (barHeight + LANE_GAP);
    const inside = measure(item.title, SMALL) + 8 <= x1 - x0;
    parts.push(`<g class="dg-timeline-period ${base.color(item)}${item.milestone ? ' dg-timeline-period--milestone' : ''}" data-dg-key="i${i}"${base.of(item)}>`
      + `<rect x="${px(x0)}" y="${px(y)}" width="${px(x1 - x0)}" height="${barHeight}" rx="3"/>`
      + `<text x="${px(inside ? x0 + 4 : x1 + 4)}" y="${px(y + barHeight / 2 + small * 0.35)}" font-size="${px(small)}">${escapeHTML(fitText(item.title, inside ? x1 - x0 - 8 : W - x1 - 4, measure, SMALL))}</text>`
      + `${base.tip(item)}</g>`);
  });

  // events: leader, label, marker
  for (const { item, i, side, row, x, left, w } of placed) {
    const labelTop = side === 'above' ? top + aboveHeight - (row + 1) * rowHeight : belowTop + row * rowHeight;
    const labelEdge = side === 'above' ? labelTop + base.labelHeight(item) + 2 : labelTop - 2;
    parts.push(`<line class="dg-timeline-leader" data-dg-of="i${i}" x1="${px(x)}" y1="${px(axisY)}" x2="${px(x)}" y2="${px(labelEdge)}"/>`);
    parts.push(_label(item, i, left + w / 2, labelTop, 'middle', base, w, measure));
  }
  for (const { item, i, x } of placed)
    parts.push(_marker(item, i, x, axisY, base));

  if (today !== null) {
    const x = toX(today);
    parts.push(`<line class="dg-timeline-today" x1="${px(x)}" y1="${px(top)}" x2="${px(x)}" y2="${px(H)}">${title([formatDay(today)])}</line>`);
  }
  if (context.legend) {
    const legend = _legend(context, H + LEGEND_GAP / 2);
    parts.push(legend.svg);
    H += LEGEND_GAP / 2 + legend.height;
  }
  return { svg: parts, height: H + 4 };
}

// ─── Vertical: time downwards, labels left and right ──────────────────────────

function _renderVertical(context) {
  const { items, today, scale, width: W, measure } = context;
  const base = _prepare(context);
  const { small, lineHeight } = base;

  const events = items.map((item, i) => ({ item, i })).filter(({ item }) => !item.period).sort((a, b) => a.item.start - b.item.start);
  const periods = items.map((item, i) => ({ item, i })).filter(({ item }) => item.period).sort((a, b) => a.item.start - b.item.start);
  // length: enough room for the labels of the busier side
  const labels = [...events, ...periods];
  const length = Math.max(240, Math.ceil(labels.reduce((sum, { item }) => sum + base.labelHeight(item) + LABEL_GAP, 0) * 0.75));
  const axis = timeAxis(base.lo, base.hi, length, () => small * 2.2, scale);
  const top = Math.ceil(small) + 4;
  const toY = day => top + ((day - axis.from) / (axis.to - axis.from)) * length;

  const tickWidth = Math.max(...axis.ticks.map(tick => measure(tick.label, SMALL)));
  const lanes = _lanes(periods.map(({ item }) => ({ from: toY(item.start), to: toY(item.end) })));
  const laneWidth = lanes.length ? (Math.max(...lanes) + 1) * (BAR + LANE_GAP) : 0;

  // labels alternately right / left, periods right; the svg is only as wide as they need (left aligned)
  const sides = { left: [], right: [] };
  events.forEach((entry, n) => sides[n % 2 ? 'left' : 'right'].push({ ...entry, y: toY(entry.item.start) }));
  periods.forEach(entry => sides.right.push({ ...entry, y: toY(entry.item.start) }));
  const need = list => Math.max(0, ...list.map(({ item }) => Math.max(measure(item.title), item.text ? measure(item.text, SMALL) : 0))) + 4;
  const leftEdge = sides.left.length ? Math.min(need(sides.left), Math.max(60, (W - tickWidth - laneWidth - 4 * LEADER) / 2)) : 0;
  const axisX = leftEdge + (sides.left.length ? LEADER : 0) + tickWidth + TICK_GAP;
  const rightEdge = axisX + LANE_GAP + laneWidth + LEADER;
  const width = Math.min(W, Math.ceil(rightEdge + (sides.right.length ? need(sides.right) : 0) + 4));
  const parts = [];

  // labels on each side pushed down so they don't overlap
  // room for the last tick label
  let bottom = top + length + Math.ceil(small * 0.5);
  for (const list of Object.values(sides)) {
    list.sort((a, b) => a.y - b.y);
    let next = -Infinity;
    for (const entry of list) {
      entry.top = Math.max(entry.y - lineHeight * 0.55, next);
      next = entry.top + base.labelHeight(entry.item) + LABEL_GAP;
      bottom = Math.max(bottom, next);
    }
  }

  for (const tick of axis.ticks) {
    const y = toY(tick.day);
    parts.push(`<line class="dg-timeline-tick" x1="${px(axisX - 3)}" y1="${px(y)}" x2="${px(axisX + 3)}" y2="${px(y)}"/>`);
    if (tick.label)
      parts.push(`<text class="dg-chart-tick" x="${px(axisX - TICK_GAP)}" y="${px(y + small * 0.35)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(tick.label)}</text>`);
  }
  parts.push(`<line class="dg-timeline-axis" x1="${px(axisX)}" y1="${px(toY(axis.from))}" x2="${px(axisX)}" y2="${px(toY(axis.to))}"/>`);

  periods.forEach(({ item, i }, n) => {
    const x = axisX + LANE_GAP + lanes[n] * (BAR + LANE_GAP);
    const y0 = toY(item.start);
    const y1 = Math.max(y0 + 2, toY(item.end));
    parts.push(`<g class="dg-timeline-period ${base.color(item)}${item.milestone ? ' dg-timeline-period--milestone' : ''}" data-dg-key="i${i}"${base.of(item)}>`
      + `<rect x="${px(x)}" y="${px(y0)}" width="${BAR}" height="${px(y1 - y0)}" rx="3"/>${base.tip(item)}</g>`);
  });

  for (const [side, list] of Object.entries(sides)) {
    for (const { item, i, y, top: labelTop } of list) {
      const middle = labelTop + lineHeight * 0.55;
      const edge = side === 'left' ? leftEdge : rightEdge;
      const from = item.period ? axisX + LANE_GAP + BAR : axisX;
      parts.push(`<path class="dg-timeline-leader" data-dg-of="i${i}" d="M${px(from)},${px(y)}H${px((from + edge) / 2)}V${px(middle)}H${px(edge + (side === 'left' ? 2 : -2))}"/>`);
      parts.push(_label(item, i, side === 'left' ? edge - 2 : edge + 2, labelTop, side === 'left' ? 'end' : 'start', base, side === 'left' ? edge - 4 : width - edge - 4, measure));
    }
  }
  for (const { item, i } of events)
    parts.push(_marker(item, i, axisX, toY(item.start), base));

  if (today !== null) {
    const y = toY(today);
    parts.push(`<line class="dg-timeline-today" x1="0" y1="${px(y)}" x2="${px(width)}" y2="${px(y)}">${title([formatDay(today)])}</line>`);
  }
  let H = bottom + 4;
  if (context.legend) {
    const legend = _legend({ ...context, width }, H + LEGEND_GAP / 2);
    parts.push(legend.svg);
    H += LEGEND_GAP / 2 + legend.height;
  }
  return { svg: parts, height: H, width };
}

registerDiagramType({
  id: 'timeline',
  properties: [
    { name: 'scale', values: ['auto', ...TIME_SCALES] },
    { name: 'orientation', values: ['horizontal', 'vertical'] },
    { name: 'today', flag: true, hasValue: true, values: ['on'], valid: isTodayProp },
    { name: 'legend', values: ['on', 'off'] },
  ],
  render: renderTimeline,
});
