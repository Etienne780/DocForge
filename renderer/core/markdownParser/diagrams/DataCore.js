import { escapeHTML } from '@common/Common.js';
import { px, PALETTE_SIZE } from './DiagramCore.js';

// ─── Shared parts of the data diagrams (chart, scatter, timeline, memory …) ───

/** Number of a value, optionally with a unit behind it (regex source, one group: the number). */
export const DATA_VALUE = '([+-]?(?:\\d[\\d_]*(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?)[a-zµ%°]*';
export const TICK_GAP = 8;         // tick labels to the axis
export const SWATCH = 12;
export const LEGEND_GAP = 14;
const LEGEND_ITEM_GAP = 18;
export const SMALL = 0.85;         // tick labels, notes / font size
/** Largest amount of a value; larger ones would overflow sums and axes. */
export const MAX_DATA_VALUE = 1e15;

/**
 * Number of a value as matched by DATA_VALUE (without unit), null and an error if it is larger than MAX_DATA_VALUE.
 * @returns {number|null}
 */
export function dataNumber(text, line, errors) {
  const number = Number(text.replace(/_/g, ''));
  if (Number.isFinite(number) && Math.abs(number) <= MAX_DATA_VALUE)
    return number;
  errors.push({ line, key: 'valueTooLarge', vars: { value: text } });
  return null;
}

/** Palette colors of the items without color=: in order, the colors given with color= are skipped. */
export function assignColors(items) {
  const taken = new Set(items.map(item => item.color).filter(Boolean));
  const free = Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1).filter(n => !taken.has(n));
  const palette = free.length ? free : Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1);
  let i = 0;
  for (const item of items)
    item.autoColor = item.color ?? palette[i++ % palette.length];
}

export const colorClass = item => `dg-c${item.autoColor}`;
export const title = lines => `<title>${escapeHTML(lines.filter(Boolean).join('\n'))}</title>`;
export const isOn = value => value === true || value === 'on';

/** @returns {number|null} */
export function numberProp(value) {
  const number = typeof value === 'string' ? Number(value.replace(/_/g, '')) : NaN;
  return Number.isFinite(number) ? number : null;
}

/** Valid value of a number property (PropertyDef.valid). */
export const isNumberProp = value => numberProp(value) !== null;

/** @returns {{ number: (v: number) => string, value: (v: number) => string, percent: (v: number) => string }} */
export function formatter(props) {
  const short = props.format === 'short';
  const unit = typeof props.unit === 'string' ? props.unit : '';
  // very large ones in exponent notation (v * 100 would overflow)
  const round = v => (Math.abs(v) >= MAX_DATA_VALUE ? v.toPrecision(3) : String(Math.round(v * 100) / 100));
  const number = v => {
    if (short) {
      const abs = Math.abs(v);
      for (const [size, suffix] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k']]) {
        if (abs >= size)
          return round(v / size) + suffix;
      }
    }
    return round(v);
  };
  return {
    number,
    value: v => (unit ? `${number(v)}${unit === '%' ? '' : ' '}${unit}` : number(v)),
    percent: v => `${Math.round(v)} %`,
  };
}

/**
 * Axis range with "nice" steps (1, 2, 2.5, 5 × 10^n).
 * @returns {{ min: number, max: number, ticks: number[] }}
 */
export function niceScale(lo, hi, count, fixedMin = null, fixedMax = null) {
  if (fixedMin !== null)
    lo = fixedMin;
  if (fixedMax !== null)
    hi = fixedMax;
  if (!(hi > lo)) {
    const pad = Math.abs(lo) * 0.5 || 1;
    hi = lo + pad;
    if (lo > 0 && fixedMin === null)
      lo = 0;
  }
  const raw = (hi - lo) / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(f => f * magnitude).find(s => s >= raw * 0.999);
  const min = fixedMin ?? Math.floor(lo / step + 1e-9) * step;
  const max = fixedMax ?? Math.ceil(hi / step - 1e-9) * step;
  const ticks = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step)
    ticks.push(Number(v.toPrecision(12)));
  return { min, max, ticks };
}

/**
 * Legend: color + name per item, wrapped to the width (bottom) or one per line (right).
 * solid: filled swatches like bars, else tinted like the memory sections.
 * @returns {{ svg: string, width: number, height: number }}
 */
export function renderLegend(items, { x, y, W, fontSize, measure, vertical, solid = true }) {
  const lineHeight = Math.round(fontSize * 1.6);
  const parts = [];
  let cx = 0;
  let top = 0;
  let width = 0;
  for (const item of items) {
    const itemWidth = SWATCH + 6 + measure(item.text);
    if (!vertical && cx > 0 && cx + itemWidth > W) {
      cx = 0;
      top += lineHeight;
    }
    const middle = y + top + lineHeight / 2;
    parts.push(`<g class="dg-legend-item${solid ? ' dg-legend-item--solid' : ''} ${item.colorClass}"${item.key ? ` data-dg-key="${item.key}"` : ''}>`
      + `<rect x="${px(x + cx)}" y="${px(middle - SWATCH / 2)}" width="${SWATCH}" height="${SWATCH}" rx="2"/>`
      + `<text x="${px(x + cx + SWATCH + 6)}" y="${px(middle + fontSize * 0.35)}">${escapeHTML(item.text)}</text></g>`);
    width = Math.max(width, cx + itemWidth);
    if (vertical)
      top += lineHeight;
    else
      cx += itemWidth + LEGEND_ITEM_GAP;
  }
  return { svg: `<g class="dg-legend">${parts.join('')}</g>`, width, height: vertical ? top : top + lineHeight };
}

export function svgOf(W, H, parts) {
  const height = Math.ceil(H);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img">${parts.join('')}</svg>`;
}
