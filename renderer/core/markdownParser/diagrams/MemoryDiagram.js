import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote } from './DiagramCore.js';

// ─── Memory (```diagram:memory) ───────────────────────────────────────────────
// A bar of sections, one per line:  [start] (+length | ..end) [group] [text]
//   0x0000 +16  header  File header   start, length, group, text
//          +4   header  Version       no start: right after the section before
//   0x0100 ..0x0104 check CRC32       ..end: up to the end (exclusive)
//   group header color=2 Header data  name of a group in the legend (+ palette color 1-8)
// The group is one word (`-` = none), the same group always has the same color.
// Space between sections is shown as free. `#` starts a comment line.
// Properties: unit, offsets=hex|dec|none, scale=size|equal, legend=on|off, wrap=N.

/** Number of a length or an offset (regex source, no groups). */
export const MEMORY_NUMBER = '(?:0x[0-9a-f_]+|0b[01_]+|\\d[\\d_]*)';
const NUMBER = `(${MEMORY_NUMBER})`;
const SECTION_REGEX = new RegExp(`^(?:${NUMBER}\\s+)?(?:\\+${NUMBER}|\\.\\.${NUMBER})(?:\\s+(\\S+))?(?:\\s+(.*))?$`, 'i');
const GROUP_REGEX = /^group\s+(\S+)(.*)$/i;
const COLOR_TOKEN_REGEX = /(?:^|\s)color=(\d+)(?=\s|$)/i;
export const PALETTE_SIZE = 8;

const BAR_SCALE = 3.4;      // bar height / font size
const TEXT_PADDING = 6;
const TICK = 4;
const ROW_GAP = 14;
const LEGEND_GAP = 12;
const SWATCH = 12;
const LEGEND_ITEM_GAP = 18;
const SIZE_SCALE = 0.85;    // size line and offsets / font size
const LABEL_GAP = 6;        // min. space between two offset labels
const CALLOUT_LEADER = 8;   // line from a label above the bar down to it
const CALLOUT_GAP = 10;     // min. space between two labels in a lane

/** @returns {number|null} value of a number token (dec, 0x, 0b, `_` separators) */
function parseNumber(text) {
  if (text == null)
    return null;
  const clean = text.replace(/_/g, '').toLowerCase();
  const value = clean.startsWith('0x') ? parseInt(clean.slice(2), 16)
    : clean.startsWith('0b') ? parseInt(clean.slice(2), 2)
      : parseInt(clean, 10);
  return Number.isFinite(value) ? value : null;
}

/**
 * @returns {{ sections: Object[], groups: Map<string, Object>, errors: Object[] }}
 *   sections: { start, end, group, text, line } in order, gaps not included
 */
export function parseMemory(code) {
  const sections = [];
  const groups = new Map(); // name -> { name, label, color, index }
  const errors = [];

  const groupOf = name => {
    if (!name || name === '-')
      return null;
    if (!groups.has(name))
      groups.set(name, { name, label: null, color: null, index: groups.size });
    return groups.get(name);
  };

  let position = 0;
  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    const groupLine = text.match(GROUP_REGEX);
    if (groupLine && groupLine[1] !== '-' && !SECTION_REGEX.test(text)) {
      const group = groupOf(groupLine[1]);
      group.line ??= line;
      let rest = groupLine[2];
      const color = rest.match(COLOR_TOKEN_REGEX);
      if (color) {
        const n = Number(color[1]);
        if (n >= 1 && n <= PALETTE_SIZE)
          group.color = n;
        else
          errors.push({ line, key: 'memoryColor', vars: { max: PALETTE_SIZE } });
        rest = rest.replace(COLOR_TOKEN_REGEX, ' ');
      }
      group.label = unquote(rest) || null;
      return;
    }

    const match = text.match(SECTION_REGEX);
    if (!match) {
      errors.push({ line, key: 'memoryLine' });
      return;
    }
    const [, startText, lengthText, endText, groupName, label] = match;
    const start = startText != null ? parseNumber(startText) : position;
    const end = lengthText != null ? start + parseNumber(lengthText) : parseNumber(endText);
    if (!(end > start)) {
      errors.push({ line, key: 'memoryLength' });
      return;
    }
    if (start < position) {
      errors.push({ line, key: 'memoryOverlap' });
      return;
    }
    // raw: the numbers as written (diagram editor)
    sections.push({ start, end, group: groupOf(groupName), text: unquote(label ?? ''), line, raw: { start: startText ?? null, length: lengthText ?? null } });
    position = end;
  });

  return { sections, groups, errors };
}

/** Sections plus the free space between them, in order. */
function withGaps(sections) {
  const items = [];
  let position = sections[0]?.start ?? 0;
  for (const section of sections) {
    if (section.start > position)
      items.push({ start: position, end: section.start, gap: true });
    items.push(section);
    position = section.end;
  }
  return items;
}

/** @returns {(value: number) => string} */
function offsetFormatter(mode, max) {
  if (mode === 'dec')
    return value => String(value);
  const digits = Math.max(2, Math.ceil(max.toString(16).length / 2) * 2);
  return value => `0x${value.toString(16).toUpperCase().padStart(digits, '0')}`;
}

const colorClass = group => group ? `dg-c${group.color ?? group.autoColor}` : 'dg-plain';
const groupKey = group => group ? ` data-dg-key="g${group.index}"` : '';

/** Palette colors of the groups without color=: in order, the colors given with color= are skipped. */
function assignColors(groups) {
  const taken = new Set([...groups.values()].map(group => group.color).filter(Boolean));
  const free = Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1).filter(n => !taken.has(n));
  const palette = free.length ? free : Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1);
  let i = 0;
  for (const group of groups.values()) {
    if (!group.color)
      group.autoColor = palette[i++ % palette.length];
  }
}

/**
 * Lanes of the labels above the bar (sections too narrow for their label), lane 0 next to the bar.
 * A label doesn't overlap another one in its lane, its line doesn't run through a label of a lower
 * lane and it doesn't cover the line of a higher one (as far as possible).
 * @param {{ x: number, text: string }[]} callouts - sorted by x; gets lane / left / width
 * @returns {number} number of lanes
 */
function placeCallouts(callouts, W, measure) {
  const lanes = [];
  const clear = (x, label) => x < label.left - 2 || x > label.right + 2;
  for (const callout of callouts) {
    const width = measure(callout.text);
    const left = Math.max(0, Math.min(callout.x - width / 2, W - width));
    const right = left + width;
    let lane = 0;
    for (; lane < lanes.length; lane++) {
      const free = lanes[lane].every(other => right + CALLOUT_GAP <= other.left || left >= other.right + CALLOUT_GAP);
      const lineFree = lanes.slice(0, lane).every(below => below.every(other => clear(callout.x, other)));
      const coversNone = lanes.slice(lane + 1).every(above => above.every(other => clear(other.x, { left, right })));
      if (free && lineFree && coversNone)
        break;
    }
    (lanes[lane] ??= []).push({ left, right, x: callout.x });
    Object.assign(callout, { lane, left, width });
  }
  return lanes.length;
}

function renderMemory(code, props, env) {
  const { sections, groups, errors } = parseMemory(code);
  if (!sections.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'memoryEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  assignColors(groups);

  const { width: W, fontSize, measure } = env;
  const unit = typeof props.unit === 'string' ? props.unit : '';
  const offsetsMode = ['hex', 'dec', 'none'].includes(props.offsets) ? props.offsets : 'hex';
  const equal = props.scale === 'equal';
  const wrap = !equal && typeof props.wrap === 'string' ? parseNumber(props.wrap) : null;
  const showLegend = props.legend !== 'off' && groups.size > 0 && [...groups.values()].some(g => sections.some(s => s.group === g));

  const items = withGaps(sections);
  const base = items[0].start;
  const total = items[items.length - 1].end;
  const formatOffset = offsetFormatter(offsetsMode, total);
  const formatSize = length => unit ? `${length} ${unit}` : String(length);
  const formatRange = item => `${formatOffset(item.start)} – ${formatOffset(item.end - 1)} (${formatSize(item.end - item.start)})`;

  const barHeight = Math.round(fontSize * BAR_SCALE);
  const smallSize = fontSize * SIZE_SCALE;
  const offsetHeight = offsetsMode === 'none' ? 0 : TICK + smallSize + 4;

  // rows: [from, to) in units and the x of a unit
  const rows = [];
  if (equal) {
    rows.push({ from: base, to: total });
  } else if (wrap > 0) {
    for (let from = base; from < total; from += wrap)
      rows.push({ from, to: from + wrap });
  } else {
    rows.push({ from: base, to: total });
  }

  const parts = [];
  let y = 0;
  rows.forEach(row => {
    // pieces of the items in this row
    const pieces = [];
    if (equal) {
      const w = W / items.length;
      items.forEach((item, i) => pieces.push({ item, x: i * w, w }));
    } else {
      const scale = W / (row.to - row.from);
      for (const item of items) {
        const from = Math.max(item.start, row.from);
        const to = Math.min(item.end, row.to);
        if (to > from)
          pieces.push({ item, x: (from - row.from) * scale, w: (to - from) * scale, from, to });
      }
    }

    // a label that doesn't fit into its section goes above the bar (on the first piece of the section)
    const inner = TEXT_PADDING * 2;
    const callouts = [];
    for (const piece of pieces) {
      const { item, x, w } = piece;
      if (item.gap)
        continue;
      piece.label = item.text || item.group?.name || '';
      piece.inside = !!piece.label && measure(piece.label) <= w - inner;
      if (piece.label && !piece.inside && (equal || piece.from === item.start)) {
        piece.callout = { x: x + w / 2, text: piece.label };
        callouts.push(piece.callout);
      }
    }
    const lineHeight = Math.round(fontSize * 1.35);
    const laneCount = placeCallouts(callouts, W, measure);
    const barTop = y + (laneCount ? CALLOUT_LEADER + laneCount * lineHeight : 0);

    for (const { item, x, w, label, inside, callout } of pieces) {
      const title = `<title>${escapeHTML([item.text, item.group?.label ?? item.group?.name, formatRange(item)].filter((v, i, all) => v && all.indexOf(v) === i).join('\n'))}</title>`;
      if (item.gap) {
        parts.push(`<g class="dg-mem-gap">${title}<rect x="${px(x)}" y="${px(barTop)}" width="${px(w)}" height="${barHeight}"/></g>`);
        continue;
      }
      const size = formatSize(item.end - item.start);
      const showSize = measure(size, SIZE_SCALE) <= w - inner;
      const cx = px(x + w / 2);
      const middle = barTop + barHeight / 2;
      let texts = '';
      if (inside && showSize) {
        const first = middle - fontSize * 0.15;
        texts = `<text class="dg-mem-label" x="${cx}" y="${px(first)}">${escapeHTML(label)}</text>`
          + `<text class="dg-mem-size" x="${cx}" y="${px(first + fontSize * 1.05)}" font-size="${px(smallSize)}">${escapeHTML(size)}</text>`;
      } else if (inside) {
        texts = `<text class="dg-mem-label" x="${cx}" y="${px(middle + fontSize * 0.35)}">${escapeHTML(label)}</text>`;
      } else if (showSize) {
        texts = `<text class="dg-mem-size" x="${cx}" y="${px(middle + smallSize * 0.35)}" font-size="${px(smallSize)}">${escapeHTML(size)}</text>`;
      }
      if (callout) {
        const bottom = barTop - CALLOUT_LEADER - callout.lane * lineHeight;
        texts += `<line class="dg-mem-leader" x1="${px(callout.x)}" y1="${px(barTop)}" x2="${px(callout.x)}" y2="${px(bottom + 2)}"/>`
          + `<text class="dg-mem-callout" x="${px(callout.left)}" y="${px(bottom - fontSize * 0.3)}">${escapeHTML(callout.text)}</text>`;
      }
      parts.push(`<g class="dg-mem-section ${colorClass(item.group)}"${groupKey(item.group)}>${title}`
        + `<rect x="${px(x)}" y="${px(barTop)}" width="${px(w)}" height="${barHeight}"/>${texts}</g>`);
    }

    if (offsetHeight)
      parts.push(renderOffsets(pieces, row, { y: barTop + barHeight, W, equal, smallSize, measure, formatOffset }));
    y = barTop + barHeight + offsetHeight + ROW_GAP;
  });
  y -= ROW_GAP;

  if (showLegend) {
    const legend = renderLegend(groups, sections, { y: y + LEGEND_GAP, W, fontSize, measure });
    parts.push(legend.svg);
    y = legend.bottom;
  }

  const H = Math.ceil(y + 1);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${parts.join('')}</svg>`,
    errors,
  };
}

/** Ticks and labels of the section borders below a row; labels that would overlap are left out. */
function renderOffsets(pieces, row, { y, W, equal, smallSize, measure, formatOffset }) {
  const marks = [];
  pieces.forEach((piece, i) => {
    marks.push({ x: piece.x, value: equal ? piece.item.start : piece.from });
    if (i === pieces.length - 1)
      marks.push({ x: piece.x + piece.w, value: equal ? piece.item.end : piece.to });
  });

  const placed = [];
  const fits = (left, right) => !placed.length || left >= placed[placed.length - 1].right + LABEL_GAP;
  marks.forEach((mark, i) => {
    const text = formatOffset(mark.value);
    const width = measure(text, SIZE_SCALE);
    const anchor = mark.x <= 0.5 ? 'start' : mark.x >= W - 0.5 ? 'end' : 'middle';
    const left = anchor === 'start' ? mark.x : anchor === 'end' ? mark.x - width : mark.x - width / 2;
    const label = { ...mark, text, anchor, left, right: left + width };
    if (i === marks.length - 1) {
      // the end of the row always gets its label
      while (placed.length > 1 && !fits(label.left))
        placed.pop();
      if (fits(label.left))
        placed.push(label);
    } else if (fits(left)) {
      placed.push(label);
    }
  });

  const ticks = marks.map(({ x }) => `<line x1="${px(x)}" y1="${px(y)}" x2="${px(x)}" y2="${px(y + TICK)}"/>`).join('');
  const labels = placed.map(({ x, text, anchor }) =>
    `<text x="${px(x)}" y="${px(y + TICK + smallSize)}" text-anchor="${anchor}">${escapeHTML(text)}</text>`).join('');
  return `<g class="dg-mem-offsets" font-size="${px(smallSize)}">${ticks}${labels}</g>`;
}

/** Color + name of the used groups, wrapped to the width. */
function renderLegend(groups, sections, { y, W, fontSize, measure }) {
  const used = [...groups.values()].filter(group => sections.some(section => section.group === group));
  const lineHeight = Math.round(fontSize * 1.6);
  const items = [];
  let x = 0;
  let top = y;
  for (const group of used) {
    const text = group.label ?? group.name;
    const width = SWATCH + 6 + measure(text);
    if (x > 0 && x + width > W) {
      x = 0;
      top += lineHeight;
    }
    const middle = top + lineHeight / 2;
    items.push(`<g class="dg-legend-item ${colorClass(group)}"${groupKey(group)}>`
      + `<rect x="${px(x)}" y="${px(middle - SWATCH / 2)}" width="${SWATCH}" height="${SWATCH}" rx="2"/>`
      + `<text x="${px(x + SWATCH + 6)}" y="${px(middle + fontSize * 0.35)}">${escapeHTML(text)}</text></g>`);
    x += width + LEGEND_ITEM_GAP;
  }
  return { svg: `<g class="dg-legend">${items.join('')}</g>`, bottom: top + lineHeight };
}

registerDiagramType({
  id: 'memory',
  properties: [
    { name: 'unit', hasValue: true, values: ['B', 'bit', 'KB', 'MB', 'word'] },
    { name: 'offsets', values: ['hex', 'dec', 'none'] },
    { name: 'scale', values: ['size', 'equal'] },
    { name: 'legend', values: ['on', 'off'] },
    { name: 'wrap', hasValue: true, values: ['8', '16', '32', '64'], valid: value => parseNumber(value) > 0, when: props => props.scale !== 'equal' },
  ],
  render: renderMemory,
});
