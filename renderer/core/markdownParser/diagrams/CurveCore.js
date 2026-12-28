import { escapeHTML } from '@common/Common.js';
import { px } from './DiagramCore.js';
import { title } from './DataCore.js';

// ─── Shared parts of the curve diagrams (complexity, plot) ────────────────────

const START_SAMPLES = 96;
const MAX_DEPTH = 8;
const FLAT = 0.4;           // px: a part is straight enough when its middle is this close to the line
const FAR = 1e5;            // px values are cut to this before clipping

/**
 * Points of a curve in px, sampled adaptively (more points where it bends), split at gaps (NaN / ±Infinity)
 * and poles (a jump of more than `pole` px that doesn't get smaller).
 * @param {(v: number) => number} f - value at v (already through the y scale)
 * @param {number} from
 * @param {number} to
 * @param {{ toX: (v) => number, toY: (y) => number, pole: number }} scale
 * @returns {{ x: number, y: number }[][]}
 */
export function sampleCurve(f, from, to, { toX, toY, pole }) {
  const point = v => {
    const y = toY(f(v));
    return { v, x: toX(v), y: Number.isFinite(y) ? Math.max(-FAR, Math.min(FAR, y)) : NaN };
  };
  const out = [];
  const refine = (a, b, depth) => {
    if (depth >= MAX_DEPTH || (Number.isNaN(a.y) && Number.isNaN(b.y)))
      return;
    const m = point((a.v + b.v) / 2);
    const bends = Number.isNaN(a.y) !== Number.isNaN(b.y) || Number.isNaN(m.y) || Math.abs(m.y - (a.y + b.y) / 2) > FLAT;
    if (!bends)
      return;
    refine(a, m, depth + 1);
    out.push(m);
    refine(m, b, depth + 1);
  };
  let last = point(from);
  out.push(last);
  for (let i = 1; i <= START_SAMPLES; i++) {
    const next = point(from + ((to - from) * i) / START_SAMPLES);
    refine(last, next, 0);
    out.push(next);
    last = next;
  }
  const lines = [];
  let current = [];
  for (const p of out) {
    const previous = current[current.length - 1];
    if (Number.isNaN(p.y) || (previous && Math.abs(p.y - previous.y) > pole)) {
      if (current.length > 1)
        lines.push(current);
      current = Number.isNaN(p.y) ? [] : [p];
      continue;
    }
    current.push(p);
  }
  if (current.length > 1)
    lines.push(current);
  return lines;
}

/** Polylines cut to top..bottom (the parts outside are left out). */
export function clipLines(lines, top, bottom) {
  const result = [];
  for (const line of lines) {
    let current = [];
    for (let i = 0; i < line.length; i++) {
      const p = line[i];
      const inside = p.y >= top && p.y <= bottom;
      const previous = line[i - 1];
      if (previous) {
        const prevInside = previous.y >= top && previous.y <= bottom;
        // crossings of the edges between the two points
        const cross = edge => {
          const t = (edge - previous.y) / (p.y - previous.y);
          return { x: previous.x + (p.x - previous.x) * t, y: edge };
        };
        if (prevInside && !inside) {
          current.push(cross(p.y < top ? top : bottom));
          result.push(current);
          current = [];
        } else if (!prevInside && inside) {
          current = [cross(previous.y < top ? top : bottom)];
        } else if (!prevInside && !inside && (previous.y < top) !== (p.y < top)) {
          result.push([cross(previous.y < top ? top : bottom), cross(p.y < top ? top : bottom)]);
        }
      }
      if (inside)
        current.push(p);
    }
    if (current.length > 1)
      result.push(current);
  }
  return result.filter(line => line.length > 1);
}

export const linesPath = lines => lines.map(line => `M${line.map(p => `${px(p.x)},${px(p.y)}`).join('L')}`).join('');

/**
 * Invisible columns over the plot, each with a tooltip of the values at its position.
 * @param {{ x: number, lines: string[] }[]} columns - sorted by x
 * @param {{ x0, x1, y0, y1 }} plot
 */
export function hoverColumns(columns, plot) {
  return columns.map((column, i) => {
    const left = i ? (columns[i - 1].x + column.x) / 2 : plot.x0;
    const right = i < columns.length - 1 ? (column.x + columns[i + 1].x) / 2 : plot.x1;
    return `<rect class="dg-curve-hover" x="${px(left)}" y="${px(plot.y0)}" width="${px(Math.max(0, right - left))}" height="${px(plot.y1 - plot.y0)}">${title(column.lines)}</rect>`;
  }).join('');
}

/** Pushes labels apart vertically ({ y (middle), height }), kept between min and max. */
export function spreadLabels(labels, min, max) {
  const sorted = [...labels].sort((a, b) => a.y - b.y);
  let at = min;
  for (const label of sorted) {
    label.y = Math.max(label.y, at + label.height / 2);
    at = label.y + label.height / 2;
  }
  let end = max;
  for (const label of sorted.reverse()) {
    label.y = Math.min(label.y, end - label.height / 2);
    end = label.y - label.height / 2;
  }
  return labels;
}

/** A label in the color of its curve. */
export const curveLabel = (text, x, y, { cls, key, anchor = 'start', fontSize }) =>
  `<text class="dg-curve-label ${cls}" data-dg-of="${key}" x="${px(x)}" y="${px(y + fontSize * 0.35)}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}>${escapeHTML(text)}</text>`;
