import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { registerDiagramType, px, unquote, fitText } from './DiagramCore.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';

// ─── Chart (```diagram:chart) ─────────────────────────────────────────────────
// Numbers as bars, lines, areas, pie, radar, heatmap or funnel (type=), all from the same text:
//   series Release, Debug color=4     names of the value columns (+ palette color 1-8), optional
//   Startup: 120, 340 "note"          one category per line: values by comma, empty = missing, note = tooltip
//   Q4:                               a category without values (all missing)
// A unit after a value is ignored (12ms), unit= is shown. `#` starts a comment line.
// pie and funnel use the first value of a line, radar needs 3 categories, heatmap: lines = rows, series = columns.

export const CHART_TYPES = ['bar', 'line', 'area', 'pie', 'radar', 'heatmap', 'funnel'];

const SERIES_REGEX = /^series\s+(.*)$/i;
const ROW_REGEX = /^([^:]+?)\s*:(.*)$/;
const NOTE_REGEX = /\s*"([^"]*)"\s*$/;
const COLOR_TOKEN_REGEX = /(?:^|\s)color=(\d+)(?=\s|$)/i;
const LAYER_TOKEN_REGEX = /(?:^|\s)layer=(\S*)(?=\s|$)/i;
/** Number of a value, optionally with a unit behind it (regex source, one group: the number). */
export const CHART_VALUE = '([+-]?(?:\\d[\\d_]*(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?)[a-zµ%°]*';
const VALUE_REGEX = new RegExp(`^${CHART_VALUE}$`, 'i');

const TICK_GAP = 8;         // tick labels to the axis
const SWATCH = 12;
const LEGEND_GAP = 14;
const LEGEND_ITEM_GAP = 18;
const SMALL = 0.85;         // tick labels, notes / font size
const BAR_SHARE = 0.72;     // part of a category band covered by its bars
const MAX_BAR = 56;
const POINT_R = 3.5;
const DEFAULT_DONUT = 55;   // hole of `donut` without value, % of the radius

// ─── Parse ────────────────────────────────────────────────────────────────────

/**
 * @returns {{ series: Object[], rows: Object[], named: boolean, errors: Object[] }}
 *   series: { name, color, layer, index, line }; rows: { label, values: (number|null)[], note, line, raw }
 */
export function parseChart(code) {
  const series = [];
  const rows = [];
  const errors = [];
  let named = false;

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    const seriesLine = text.match(SERIES_REGEX);
    if (seriesLine) {
      if (named) {
        errors.push({ line, key: 'chartSeriesTwice', severity: 'warning' });
        return;
      }
      named = true;
      seriesLine[1].split(',').forEach(part => {
        let rest = part;
        let color = null;
        const token = rest.match(COLOR_TOKEN_REGEX);
        if (token) {
          const n = Number(token[1]);
          if (n >= 1 && n <= PALETTE_SIZE)
            color = n;
          else
            errors.push({ line, key: 'memoryColor', vars: { max: PALETTE_SIZE } });
          rest = rest.replace(COLOR_TOKEN_REGEX, ' ');
        }
        // layer=N: higher lies on top where series overlap, same layer in order
        let layer = 0;
        const layerToken = rest.match(LAYER_TOKEN_REGEX);
        if (layerToken) {
          if (/^-?\d+$/.test(layerToken[1]))
            layer = Number(layerToken[1]);
          else
            errors.push({ line, key: 'chartLayer', vars: { value: layerToken[1] } });
          rest = rest.replace(LAYER_TOKEN_REGEX, ' ');
        }
        series.push({ name: unquote(rest), color, layer, index: series.length, line });
      });
      return;
    }

    let body = text;
    let note = '';
    const noteMatch = body.match(NOTE_REGEX);
    if (noteMatch) {
      note = noteMatch[1];
      body = body.slice(0, noteMatch.index);
    }
    const match = body.match(ROW_REGEX);
    if (!match) {
      errors.push({ line, key: 'chartLine' });
      return;
    }
    const values = [];
    for (const part of match[2].split(',')) {
      const value = part.trim();
      if (!value) {
        values.push(null);
        continue;
      }
      const number = value.match(VALUE_REGEX);
      if (!number) {
        errors.push({ line, key: 'chartValue', vars: { value } });
        values.push(null);
        continue;
      }
      values.push(Number(number[1].replace(/_/g, '')));
    }
    // raw: the values as written (diagram editor)
    rows.push({ label: unquote(match[1]), values, note, line, raw: match[2].trim() });
  });

  if (named) {
    for (const row of rows) {
      if (row.values.length > series.length) {
        errors.push({ line: row.line, key: 'chartTooMany', vars: { count: series.length }, severity: 'warning' });
        row.values.length = series.length;
      }
    }
  } else {
    const count = Math.max(1, ...rows.map(row => row.values.length));
    for (let i = 0; i < count; i++)
      series.push({ name: String(i + 1), color: null, layer: 0, index: i, line: null });
  }
  return { series, rows, named, errors };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Series indices in drawing order: by layer=, same layer in order. */
function layerOrder(series) {
  return series.map((item, s) => s).sort((a, b) => (series[a].layer ?? 0) - (series[b].layer ?? 0) || a - b);
}

/** Palette colors of the items without color=: in order, the colors given with color= are skipped. */
function assignColors(items) {
  const taken = new Set(items.map(item => item.color).filter(Boolean));
  const free = Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1).filter(n => !taken.has(n));
  const palette = free.length ? free : Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1);
  let i = 0;
  for (const item of items)
    item.autoColor = item.color ?? palette[i++ % palette.length];
}

const colorClass = item => `dg-c${item.autoColor}`;
const title = lines => `<title>${escapeHTML(lines.filter(Boolean).join('\n'))}</title>`;
const isOn = value => value === true || value === 'on';

/** @returns {number|null} */
function numberProp(value) {
  const number = typeof value === 'string' ? Number(value.replace(/_/g, '')) : NaN;
  return Number.isFinite(number) ? number : null;
}

/** @returns {{ number: (v: number) => string, value: (v: number) => string, percent: (v: number) => string }} */
function formatter(props) {
  const short = props.format === 'short';
  const unit = typeof props.unit === 'string' ? props.unit : '';
  const round = v => String(Math.round(v * 100) / 100);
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
function niceScale(lo, hi, count, fixedMin = null, fixedMax = null) {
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
 * @returns {{ svg: string, width: number, height: number }}
 */
function renderLegend(items, { x, y, W, fontSize, measure, vertical }) {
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
    parts.push(`<g class="dg-legend-item dg-legend-item--solid ${item.colorClass}"${item.key ? ` data-dg-key="${item.key}"` : ''}>`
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

/** Smooth path through the points (Catmull-Rom as cubic Béziers). */
function smoothPath(points) {
  if (points.length < 3)
    return `M${points.map(([x, y]) => `${px(x)},${px(y)}`).join('L')}`;
  let d = `M${px(points[0][0])},${px(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${px(c1[0])},${px(c1[1])} ${px(c2[0])},${px(c2[1])} ${px(p2[0])},${px(p2[1])}`;
  }
  return d;
}

const linePath = (points, smooth) => (smooth ? smoothPath(points) : `M${points.map(([x, y]) => `${px(x)},${px(y)}`).join('L')}`);

/** Runs of points without a missing value. */
function segments(points) {
  const result = [];
  let current = [];
  for (const point of points) {
    if (point) {
      current.push(point);
    } else if (current.length) {
      result.push(current);
      current = [];
    }
  }
  if (current.length)
    result.push(current);
  return result;
}

function svgOf(W, H, parts) {
  const height = Math.ceil(H);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img">${parts.join('')}</svg>`;
}

// ─── Bars, lines, areas ───────────────────────────────────────────────────────

function renderCartesian(type, model, props, env) {
  const { series, rows, named } = model;
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const horizontal = type === 'bar' && props.orientation === 'horizontal';
  const percent = props.stacked === 'percent';
  const stacked = percent || isOn(props.stacked);
  const valuesMode = ['on', 'off', 'percent'].includes(props.values) ? props.values : 'off';
  const grid = props.grid !== 'off';
  const smooth = props.curve === 'smooth';
  const points = props.points ? props.points === 'on' : type === 'line' && rows.length <= 40;
  const lineHeight = Math.round(fontSize * 1.35);
  const small = fontSize * SMALL;

  // values to draw: stacked ones as [from, to] per series and row
  const totals = rows.map(row => row.values.reduce((sum, v) => sum + Math.abs(v ?? 0), 0));
  const spans = rows.map((row, r) => {
    let up = 0;
    let down = 0;
    return series.map((_, s) => {
      let v = row.values[s] ?? null;
      if (v === null)
        return stacked ? [up, up, null] : null;
      if (percent)
        v = totals[r] ? (v / totals[r]) * 100 : 0;
      if (!stacked)
        return [0, v, v];
      if (v >= 0) {
        up += v;
        return [up - v, up, v];
      }
      down += v;
      return [down - v, down, v];
    });
  });
  const all = spans.flat().filter(Boolean).flatMap(([a, b, v]) => (v === null ? [] : [a, b]));
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (type !== 'line') {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }

  // legend (named series only)
  const legendPosition = props.legend === 'off' || !named ? null : props.legend === 'right' ? 'right' : 'bottom';
  const legendItems = series.map(item => ({ text: item.name || '…', colorClass: colorClass(item), key: `s${item.index}` }));
  const legendRightWidth = legendPosition === 'right'
    ? Math.min(W * 0.35, SWATCH + 6 + Math.max(...legendItems.map(item => measure(item.text))))
    : 0;
  const plotRight = W - (legendRightWidth ? legendRightWidth + LEGEND_GAP : 0);

  const heightProp = numberProp(props.height);
  const unitText = typeof props.unit === 'string' && props.unit ? props.unit : '';
  const top = (unitText && !horizontal ? lineHeight + 4 : 0) + Math.ceil(small / 2) + (valuesMode !== 'off' ? lineHeight : 0);

  const tickText = v => (percent ? format.percent(v) : format.number(v));
  // category axis: labels below (vertical) or left (horizontal)
  const labelWidth = Math.max(...rows.map(row => measure(row.label)));
  let H;
  let plot;
  let scale;
  if (horizontal) {
    const left = Math.min(W * 0.35, labelWidth) + TICK_GAP;
    // bars of a category side by side need room for all of them
    const thickness = stacked ? fontSize * 1.4 : Math.max(fontSize * 1.4, series.length * fontSize);
    const plotHeight = heightProp ?? (rows.length * thickness) / BAR_SHARE;
    plot = { x0: left, x1: plotRight - (valuesMode !== 'off' ? measure(format.value(hi)) + 6 : 4), y0: top, y1: top + Math.max(plotHeight, rows.length * fontSize * 1.6) };
    scale = niceScale(lo, hi, Math.max(2, Math.floor((plot.x1 - plot.x0) / 90)), numberProp(props.min), numberProp(props.max));
    H = plot.y1 + TICK_GAP / 2 + small + (unitText ? lineHeight : 0);
  } else {
    const plotHeight = heightProp ?? Math.max(160, Math.min(340, Math.round(W * 0.42)));
    const ticks0 = niceScale(lo, hi, Math.max(2, Math.floor(plotHeight / 48)), numberProp(props.min), numberProp(props.max));
    const tickWidth = Math.max(...ticks0.ticks.map(v => measure(tickText(v), SMALL)), unitText ? measure(unitText, SMALL) : 0);
    plot = { x0: tickWidth + TICK_GAP, x1: plotRight - 4, y0: top, y1: top + plotHeight };
    scale = ticks0;
    H = plot.y1 + TICK_GAP / 2 + lineHeight;
  }

  const valueToPos = horizontal
    ? v => plot.x0 + ((v - scale.min) / (scale.max - scale.min)) * (plot.x1 - plot.x0)
    : v => plot.y1 - ((v - scale.min) / (scale.max - scale.min)) * (plot.y1 - plot.y0);
  const clampPos = v => valueToPos(Math.min(scale.max, Math.max(scale.min, v)));
  const bandSize = ((horizontal ? plot.y1 - plot.y0 : plot.x1 - plot.x0)) / rows.length;
  const bandStart = r => (horizontal ? plot.y0 : plot.x0) + r * bandSize;
  // lines and areas span the whole width: the first and last point only leave room for their labels
  const spread = type !== 'bar' && rows.length > 1;
  const inset = spread ? Math.min(bandSize / 2, Math.max(4, measure(rows[0].label) / 2, measure(rows.at(-1).label) / 2)) : 0;
  const step = spread ? (plot.x1 - plot.x0 - 2 * inset) / (rows.length - 1) : bandSize;
  const centerOf = r => (spread ? plot.x0 + inset + r * step : bandStart(r) + bandSize / 2);
  const zero = clampPos(0);

  const parts = [];

  // grid and value axis
  for (const v of scale.ticks) {
    const pos = valueToPos(v);
    if (horizontal) {
      if (grid)
        parts.push(`<line class="dg-chart-grid" x1="${px(pos)}" y1="${px(plot.y0)}" x2="${px(pos)}" y2="${px(plot.y1)}"/>`);
      parts.push(`<text class="dg-chart-tick" x="${px(pos)}" y="${px(plot.y1 + TICK_GAP / 2 + small)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(tickText(v))}</text>`);
    } else {
      if (grid)
        parts.push(`<line class="dg-chart-grid" x1="${px(plot.x0)}" y1="${px(pos)}" x2="${px(plot.x1)}" y2="${px(pos)}"/>`);
      parts.push(`<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(pos + small * 0.35)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(tickText(v))}</text>`);
    }
  }
  if (unitText && !percent) {
    parts.push(horizontal
      ? `<text class="dg-chart-tick" x="${px(plot.x1)}" y="${px(H - small * 0.3)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(unitText)}</text>`
      : `<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(small)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(unitText)}</text>`);
  }
  parts.push(horizontal
    ? `<line class="dg-chart-axis" x1="${px(zero)}" y1="${px(plot.y0)}" x2="${px(zero)}" y2="${px(plot.y1)}"/>`
    : `<line class="dg-chart-axis" x1="${px(plot.x0)}" y1="${px(zero)}" x2="${px(plot.x1)}" y2="${px(zero)}"/>`);

  // category labels
  rows.forEach((row, r) => {
    const center = centerOf(r);
    if (horizontal) {
      const text = fitText(row.label, plot.x0 - TICK_GAP, measure);
      parts.push(`<text x="${px(plot.x0 - TICK_GAP)}" y="${px(center + fontSize * 0.35)}" text-anchor="end">${escapeHTML(text)}</text>`);
    } else {
      const text = fitText(row.label, step - 4, measure);
      parts.push(`<text x="${px(center)}" y="${px(plot.y1 + TICK_GAP / 2 + fontSize)}" text-anchor="middle">${escapeHTML(text)}</text>`);
    }
  });

  const tooltip = (row, item, value, r) => title([
    row.label + (named ? ` · ${item.name}` : ''),
    value === null ? null : format.value(value) + (percent || valuesMode === 'percent' ? ` (${format.percent(totals[r] ? (Math.abs(value) / totals[r]) * 100 : 0)})` : ''),
    row.note,
  ]);
  const valueLabel = (value, r) => (valuesMode === 'percent' ? format.percent(totals[r] ? (Math.abs(value) / totals[r]) * 100 : 0) : format.value(value));

  if (type === 'bar') {
    const inner = Math.min(bandSize * BAR_SHARE, stacked ? MAX_BAR : MAX_BAR * series.length);
    const barSize = stacked ? inner : inner / series.length;
    series.forEach((item, s) => {
      const bars = [];
      rows.forEach((row, r) => {
        const span = spans[r][s];
        if (!span || span[2] === null)
          return;
        const [from, to, value] = span;
        const a = clampPos(from);
        const b = clampPos(to);
        const offset = bandStart(r) + (bandSize - inner) / 2 + (stacked ? 0 : s * barSize);
        const rect = horizontal
          ? { x: Math.min(a, b), y: offset, w: Math.abs(b - a), h: barSize }
          : { x: offset, y: Math.min(a, b), w: barSize, h: Math.abs(b - a) };
        const gap = !stacked && series.length > 1 ? Math.min(2, barSize * 0.1) : 0;
        bars.push(`<rect class="dg-chart-bar" x="${px(rect.x + (horizontal ? 0 : gap / 2))}" y="${px(rect.y + (horizontal ? gap / 2 : 0))}" width="${px(Math.max(0, rect.w - (horizontal ? 0 : gap)))}" height="${px(Math.max(0, rect.h - (horizontal ? gap : 0)))}">${tooltip(row, item, value, r)}</rect>`);
        if (valuesMode !== 'off') {
          const text = valueLabel(value, r);
          const textWidth = measure(text, SMALL);
          if (stacked) {
            // in the middle of its piece, if it fits
            const fits = horizontal ? textWidth + 4 <= rect.w && small + 2 <= rect.h : small + 2 <= rect.h && textWidth + 2 <= rect.w;
            if (fits)
              bars.push(`<text class="dg-chart-value" x="${px(rect.x + rect.w / 2)}" y="${px(rect.y + rect.h / 2 + small * 0.35)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(text)}</text>`);
          } else if (horizontal) {
            const x = value >= 0 ? rect.x + rect.w + 4 : rect.x - 4;
            bars.push(`<text class="dg-chart-value" x="${px(x)}" y="${px(rect.y + rect.h / 2 + small * 0.35)}" text-anchor="${value >= 0 ? 'start' : 'end'}" font-size="${px(small)}">${escapeHTML(text)}</text>`);
          } else {
            const y = value >= 0 ? rect.y - 4 : rect.y + rect.h + small;
            bars.push(`<text class="dg-chart-value" x="${px(rect.x + rect.w / 2)}" y="${px(y)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(text)}</text>`);
          }
        }
      });
      parts.push(`<g class="dg-chart-series ${colorClass(item)}" data-dg-key="s${s}">${bars.join('')}</g>`);
    });
  } else {
    // line / area in three layers: all areas (layer=, then later series on top), then all lines, then all points
    const fills = [];
    const strokes = [];
    const dots = [];
    const group = (item, s, content) => `<g class="dg-chart-series ${colorClass(item)}" data-dg-key="s${s}">${content}</g>`;
    series.forEach((item, s) => {
      const tops = rows.map((row, r) => {
        const span = spans[r][s];
        if (!span || (!stacked && span[2] === null))
          return null;
        return [centerOf(r), clampPos(span[1]), r, span];
      });
      if (type === 'area') {
        const areas = [];
        if (stacked) {
          const bottom = rows.map((_, r) => [centerOf(r), clampPos(spans[r][s][0])]);
          areas.push(`<path class="dg-chart-area" d="${linePath(tops, smooth)}L${linePath([...bottom].reverse(), smooth).slice(1)}Z"/>`);
        } else {
          for (const run of segments(tops))
            areas.push(`<path class="dg-chart-area" d="${linePath(run, smooth)}L${px(run.at(-1)[0])},${px(zero)}L${px(run[0][0])},${px(zero)}Z"/>`);
        }
        fills.push(group(item, s, areas.join('')));
      }
      strokes.push(group(item, s, segments(tops).map(run => `<path class="dg-chart-line" d="${linePath(run, smooth)}"/>`).join('')));
      const pieces = [];
      tops.forEach(point => {
        if (!point)
          return;
        const [x, y, r, span] = point;
        const value = span[2];
        if (value === null)
          return;
        // invisible larger circle: tooltip also without visible points
        pieces.push(`<circle class="${points ? 'dg-chart-point' : 'dg-chart-hit'}" cx="${px(x)}" cy="${px(y)}" r="${points ? POINT_R : POINT_R * 2}">${tooltip(rows[r], item, value, r)}</circle>`);
        if (valuesMode !== 'off')
          pieces.push(`<text class="dg-chart-value" x="${px(x)}" y="${px(y - POINT_R - 4)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(valueLabel(value, r))}</text>`);
      });
      dots.push(group(item, s, pieces.join('')));
    });
    const order = layerOrder(series);
    const inOrder = list => (list.length ? order.map(s => list[s]) : []);
    parts.push(...inOrder(fills), ...inOrder(strokes), ...inOrder(dots));
  }

  let height = H;
  if (legendPosition === 'bottom') {
    const legend = renderLegend(legendItems, { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(legend.svg);
    height = H + LEGEND_GAP / 2 + legend.height;
  } else if (legendPosition === 'right') {
    const legend = renderLegend(legendItems, { x: W - legendRightWidth, y: plot.y0, W: legendRightWidth, fontSize, measure, vertical: true });
    parts.push(legend.svg);
    height = Math.max(H, plot.y0 + legend.height);
  }
  return svgOf(W, height, parts);
}

// ─── Pie ──────────────────────────────────────────────────────────────────────

/** Ring piece (ri = 0: pie piece) from angle a0 to a1, clockwise from 12 o'clock. */
function arcPath(cx, cy, ro, ri, a0, a1) {
  const at = (a, r) => `${px(cx + r * Math.sin(a))},${px(cy - r * Math.cos(a))}`;
  // the whole circle: one shape without a seam (a ring: the hole cut out by fill-rule evenodd)
  if (a1 - a0 >= Math.PI * 2 - 1e-6) {
    const circle = r => `M${at(0, r)}A${px(r)},${px(r)} 0 1 1 ${at(Math.PI, r)}A${px(r)},${px(r)} 0 1 1 ${at(0, r)}Z`;
    return circle(ro) + (ri > 0 ? circle(ri) : '');
  }
  const large = a1 - a0 > Math.PI ? 1 : 0;
  if (ri <= 0)
    return `M${px(cx)},${px(cy)}L${at(a0, ro)}A${px(ro)},${px(ro)} 0 ${large} 1 ${at(a1, ro)}Z`;
  return `M${at(a0, ro)}A${px(ro)},${px(ro)} 0 ${large} 1 ${at(a1, ro)}L${at(a1, ri)}A${px(ri)},${px(ri)} 0 ${large} 0 ${at(a0, ri)}Z`;
}

/** First value of every line, without missing and negative ones (they go into the errors). */
function firstValues(model, errors) {
  const items = [];
  for (const row of model.rows) {
    const value = row.values[0];
    if (value === null || value === undefined)
      continue;
    if (value < 0) {
      errors.push({ line: row.line, key: 'chartNegative', severity: 'warning' });
      continue;
    }
    items.push({ label: row.label, value, note: row.note, color: null, line: row.line });
  }
  return items;
}

function renderPie(model, props, env, errors) {
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  let items = firstValues(model, errors).filter(item => item.value > 0);
  if (!items.length)
    return null;
  if (props.sort === 'desc')
    items.sort((a, b) => b.value - a.value);
  const total = items.reduce((sum, item) => sum + item.value, 0);

  // `others=5`: pieces below 5 % become one piece at the end
  const others = numberProp(props.others);
  if (others > 0) {
    const small = items.filter(item => (item.value / total) * 100 < others);
    if (small.length > 1) {
      items = items.filter(item => !small.includes(item));
      items.push({ label: t('diagrams.chartOthers'), value: small.reduce((sum, item) => sum + item.value, 0), note: small.map(item => item.label).join(', '), color: null });
    }
  }
  items.forEach((item, i) => { item.index = i; });
  assignColors(items);

  const valuesMode = ['on', 'off', 'percent'].includes(props.values) ? props.values : 'percent';
  const labelOf = item => (valuesMode === 'on' ? format.value(item.value) : format.percent((item.value / total) * 100));
  const donut = props.donut === true || props.donut === 'on' ? DEFAULT_DONUT : Math.min(90, Math.max(0, numberProp(props.donut) ?? 0));
  const showTotal = donut > 0 && isOn(props.total);
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);

  const legendPosition = props.legend === 'off' ? null : props.legend === 'bottom' ? 'bottom' : 'right';
  const legendItems = items.map(item => ({ text: item.label, colorClass: colorClass(item), key: `p${item.index}` }));
  const legendWidth = legendPosition === 'right' ? Math.min(W * 0.4, SWATCH + 6 + Math.max(...legendItems.map(item => measure(item.text)))) : 0;
  const areaWidth = W - (legendWidth ? legendWidth + LEGEND_GAP * 2 : 0);
  const H = numberProp(props.height) ?? Math.max(200, Math.min(300, Math.round(W * 0.38)));

  // pieces too small for their label get it outside, next to a short line
  let angle = 0;
  const slices = items.map(item => {
    const a0 = angle;
    angle += (item.value / total) * Math.PI * 2;
    return { item, a0, a1: angle, mid: (a0 + angle) / 2, text: valuesMode === 'off' ? '' : labelOf(item) };
  });
  let radius = Math.min(areaWidth / 2, H / 2) - 6;
  const inner = r => (r * donut) / 100;
  const insideFits = (slice, r) => {
    if (!slice.text)
      return true;
    const labelRadius = (r + inner(r)) / 2;
    return (slice.a1 - slice.a0) * labelRadius >= measure(slice.text, SMALL) + 6 && r - inner(r) >= small + 4;
  };
  const outsideWidth = Math.max(0, ...slices.filter(s => !insideFits(s, radius)).map(s => measure(s.text, SMALL)));
  if (outsideWidth)
    radius = Math.max(40, Math.min(radius, areaWidth / 2 - outsideWidth - 24, H / 2 - lineHeight));
  // pie (with its outside labels) and legend side by side, together in the middle
  const pieWidth = 2 * (radius + (outsideWidth ? outsideWidth + 24 : 6));
  const shift = legendWidth ? Math.max(0, (W - pieWidth - LEGEND_GAP * 2 - legendWidth) / 2) : 0;
  const cx = legendWidth ? shift + pieWidth / 2 : areaWidth / 2;
  const cy = H / 2;
  const ri = inner(radius);

  const parts = [];
  const outside = [];
  for (const slice of slices) {
    const { item, a0, a1, mid, text } = slice;
    let label = '';
    if (text && insideFits(slice, radius)) {
      // the whole pie without a hole: the label in the middle
      const r = a1 - a0 >= Math.PI * 2 - 1e-6 && !ri ? 0 : (radius + ri) / 2;
      label = `<text class="dg-chart-value" x="${px(cx + r * Math.sin(mid))}" y="${px(cy - r * Math.cos(mid) + small * 0.35)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(text)}</text>`;
    } else if (text) {
      outside.push(slice);
    }
    parts.push(`<g class="dg-chart-series ${colorClass(item)}" data-dg-key="p${item.index}"><path class="dg-chart-slice" fill-rule="evenodd" d="${arcPath(cx, cy, radius, ri, a0, a1)}">`
      + `${title([item.label, `${format.value(item.value)} (${format.percent((item.value / total) * 100)})`, item.note])}</path>${label}</g>`);
  }

  // outside labels: per side top to bottom, pushed apart
  for (const right of [true, false]) {
    const side = outside.filter(slice => (Math.sin(slice.mid) >= 0) === right)
      .map(slice => ({ slice, y: cy - (radius + 14) * Math.cos(slice.mid) }))
      .sort((a, b) => a.y - b.y);
    let last = -Infinity;
    for (const entry of side) {
      entry.y = Math.max(entry.y, last + small * 1.3);
      last = entry.y;
    }
    for (const { slice, y } of side) {
      const sx = cx + (radius + 2) * Math.sin(slice.mid);
      const sy = cy - (radius + 2) * Math.cos(slice.mid);
      const ex = cx + (radius + 12) * Math.sin(slice.mid);
      const tx = ex + (right ? 8 : -8);
      parts.push(`<g class="${colorClass(slice.item)}" data-dg-of="p${slice.item.index}"><path class="dg-chart-leader" d="M${px(sx)},${px(sy)}L${px(ex)},${px(y)}L${px(tx)},${px(y)}"/>`
        + `<text class="dg-chart-value" x="${px(tx + (right ? 3 : -3))}" y="${px(y + small * 0.35)}" text-anchor="${right ? 'start' : 'end'}" font-size="${px(small)}">${escapeHTML(slice.text)}</text></g>`);
    }
  }

  if (showTotal) {
    parts.push(`<text class="dg-chart-total" x="${px(cx)}" y="${px(cy + fontSize * 0.2)}" text-anchor="middle" font-size="${px(fontSize * 1.5)}">${escapeHTML(format.number(total))}</text>`);
    if (typeof props.unit === 'string' && props.unit)
      parts.push(`<text class="dg-chart-tick" x="${px(cx)}" y="${px(cy + fontSize * 1.4)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(props.unit)}</text>`);
  }

  let height = H;
  if (legendPosition === 'right') {
    const legend = renderLegend(legendItems, { x: shift + pieWidth + LEGEND_GAP * 2, y: 0, W: legendWidth, fontSize, measure, vertical: true });
    parts.push(legend.svg.replace('<g class="dg-legend">', `<g class="dg-legend" transform="translate(0 ${px(Math.max(0, (H - legend.height) / 2))})">`));
    height = Math.max(H, legend.height);
  } else if (legendPosition === 'bottom') {
    const legend = renderLegend(legendItems, { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(legend.svg);
    height = H + LEGEND_GAP / 2 + legend.height;
  }
  return svgOf(W, height, parts);
}

// ─── Radar ────────────────────────────────────────────────────────────────────

function renderRadar(model, props, env, errors) {
  const { series, rows, named } = model;
  if (rows.length < 3) {
    errors.push({ line: 0, key: 'chartRadarAxes', severity: 'warning' });
    return null;
  }
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const small = fontSize * SMALL;
  const values = rows.flatMap(row => row.values.filter(v => v !== null));
  const scale = niceScale(Math.min(0, ...values), Math.max(...values), 4, numberProp(props.min), numberProp(props.max));
  const labels = rows.map(row => fitText(row.label, W * 0.22, measure));
  const labelWidth = Math.max(...labels.map(text => measure(text)));
  const heightProp = numberProp(props.height);
  const radius = Math.max(40, Math.min(W / 2 - labelWidth - 14, (heightProp ?? 360) / 2 - fontSize * 1.6));
  const H = heightProp ?? Math.ceil(2 * radius + fontSize * 3.2);
  const cx = W / 2;
  const cy = H / 2;
  const angleOf = i => (i / rows.length) * Math.PI * 2;
  const at = (i, v) => {
    const r = ((Math.min(scale.max, Math.max(scale.min, v)) - scale.min) / (scale.max - scale.min)) * radius;
    return [cx + r * Math.sin(angleOf(i)), cy - r * Math.cos(angleOf(i))];
  };
  const polygon = list => list.map(([x, y]) => `${px(x)},${px(y)}`).join(' ');

  const parts = [];
  if (props.grid !== 'off') {
    for (const tick of scale.ticks.filter(v => v > scale.min))
      parts.push(`<polygon class="dg-chart-grid" points="${polygon(rows.map((_, i) => at(i, tick)))}"/>`);
  }
  rows.forEach((row, i) => {
    const [x, y] = at(i, scale.max);
    parts.push(`<line class="dg-chart-grid" x1="${px(cx)}" y1="${px(cy)}" x2="${px(x)}" y2="${px(y)}"/>`);
    const sin = Math.sin(angleOf(i));
    const cos = Math.cos(angleOf(i));
    const lx = cx + (radius + 8) * sin;
    const ly = cy - (radius + 8) * cos + fontSize * 0.35 - cos * fontSize * 0.45;
    const anchor = Math.abs(sin) < 0.15 ? 'middle' : sin > 0 ? 'start' : 'end';
    parts.push(`<text x="${px(lx)}" y="${px(ly)}" text-anchor="${anchor}">${escapeHTML(labels[i])}${title([row.label, row.note])}</text>`);
  });
  for (const tick of scale.ticks.filter(v => v > scale.min)) {
    const [x, y] = at(0, tick);
    parts.push(`<text class="dg-chart-tick" x="${px(x + 4)}" y="${px(y + small * 0.35)}" font-size="${px(small)}">${escapeHTML(format.number(tick))}</text>`);
  }
  // layer=, then later series on top; the points above all areas
  const shapes = layerOrder(series).map(s => ({ item: series[s], s, list: rows.map((row, i) => at(i, row.values[s] ?? scale.min)) }));
  const group = ({ item, s }, content) => `<g class="dg-chart-series ${colorClass(item)}" data-dg-key="s${s}">${content}</g>`;
  for (const shape of shapes)
    parts.push(group(shape, `<polygon class="dg-chart-radar" points="${polygon(shape.list)}">${title([named ? shape.item.name : null])}</polygon>`));
  for (const shape of shapes) {
    const { item, s, list } = shape;
    const dots = rows.map((row, i) => (row.values[s] === null || row.values[s] === undefined ? ''
      : `<circle class="dg-chart-point" cx="${px(list[i][0])}" cy="${px(list[i][1])}" r="${POINT_R}">${title([row.label + (named ? ` · ${item.name}` : ''), format.value(row.values[s])])}</circle>`)).join('');
    parts.push(group(shape, dots));
  }

  let height = H;
  if (named && props.legend !== 'off') {
    const legend = renderLegend(series.map(item => ({ text: item.name || '…', colorClass: colorClass(item), key: `s${item.index}` })),
      { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(legend.svg);
    height = H + LEGEND_GAP / 2 + legend.height;
  }
  return svgOf(W, height, parts);
}

// ─── Heatmap ──────────────────────────────────────────────────────────────────

function renderHeatmap(model, props, env) {
  const { series, rows } = model;
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const small = fontSize * SMALL;
  const values = rows.flatMap(row => row.values.filter(v => v !== null && v !== undefined));
  const min = numberProp(props.min) ?? Math.min(0, ...values);
  const max = numberProp(props.max) ?? Math.max(...values);
  const valuesMode = ['on', 'off', 'percent'].includes(props.values) ? props.values : 'on';

  const labelWidth = Math.min(W * 0.3, Math.max(...rows.map(row => measure(row.label)))) + TICK_GAP;
  const cellWidth = (W - labelWidth) / series.length;
  const cellHeight = Math.round(fontSize * 2.4);
  const head = Math.round(fontSize * 1.8);
  const gap = 3;
  const color = `dg-c${series.find(item => item.color)?.color ?? 1}`;

  const parts = [];
  series.forEach((item, s) => {
    const text = fitText(item.name, cellWidth - 4, measure, SMALL);
    parts.push(`<text class="dg-chart-tick" x="${px(labelWidth + s * cellWidth + cellWidth / 2)}" y="${px(head - small * 0.6)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(text)}</text>`);
  });
  rows.forEach((row, r) => {
    const y = head + r * cellHeight;
    parts.push(`<text x="${px(labelWidth - TICK_GAP)}" y="${px(y + cellHeight / 2 + fontSize * 0.35)}" text-anchor="end">${escapeHTML(fitText(row.label, labelWidth - TICK_GAP, measure))}</text>`);
    series.forEach((item, s) => {
      const value = row.values[s];
      const x = labelWidth + s * cellWidth;
      const box = `x="${px(x + gap / 2)}" y="${px(y + gap / 2)}" width="${px(cellWidth - gap)}" height="${px(cellHeight - gap)}" rx="3"`;
      if (value === null || value === undefined) {
        parts.push(`<rect class="dg-chart-cell dg-chart-cell--empty" ${box}/>`);
        return;
      }
      const share = max > min ? (Math.min(max, Math.max(min, value)) - min) / (max - min) : 1;
      const text = valuesMode === 'percent' ? format.percent(max ? (value / max) * 100 : 0) : format.value(value);
      parts.push(`<g class="dg-chart-heat ${color}"><rect class="dg-chart-cell" ${box} fill-opacity="${px(0.08 + share * 0.84)}">`
        + `${title([`${row.label} · ${item.name}`, format.value(value), row.note])}</rect>`
        + (valuesMode !== 'off' && measure(text, SMALL) <= cellWidth - 6
          ? `<text class="dg-chart-value" x="${px(x + cellWidth / 2)}" y="${px(y + cellHeight / 2 + small * 0.35)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(text)}</text>` : '')
        + '</g>');
    });
  });
  return svgOf(W, head + rows.length * cellHeight, parts);
}

// ─── Funnel ───────────────────────────────────────────────────────────────────

function renderFunnel(model, props, env, errors) {
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const steps = firstValues(model, errors);
  if (!steps.length)
    return null;
  steps.forEach((step, i) => { step.index = i; });
  assignColors(steps);
  const small = fontSize * SMALL;
  const valuesMode = ['on', 'off', 'percent'].includes(props.values) ? props.values : 'on';
  const max = Math.max(...steps.map(step => step.value)) || 1;
  const labelWidth = Math.min(W * 0.4, Math.max(...steps.map(step => measure(step.label))));
  const funnelWidth = Math.min(W - labelWidth - 20, W * 0.6);
  const cx = funnelWidth / 2;
  const stepHeight = Math.round(fontSize * 2.9);
  const widthOf = value => Math.max(funnelWidth * 0.08, (value / max) * funnelWidth);

  const parts = [];
  steps.forEach((step, i) => {
    const top = i * stepHeight;
    const w0 = widthOf(step.value);
    const w1 = i + 1 < steps.length ? widthOf(steps[i + 1].value) : w0 * 0.85;
    const share = i ? (steps[i - 1].value ? (step.value / steps[i - 1].value) * 100 : 0) : null;
    const value = valuesMode === 'percent' ? format.percent((step.value / max) * 100) : format.value(step.value);
    const d = `M${px(cx - w0 / 2)},${px(top + 1)}L${px(cx + w0 / 2)},${px(top + 1)}L${px(cx + w1 / 2)},${px(top + stepHeight - 1)}L${px(cx - w1 / 2)},${px(top + stepHeight - 1)}Z`;
    const middle = top + stepHeight / 2;
    const tx = funnelWidth + 20;
    parts.push(`<g class="dg-chart-series ${colorClass(step)}" data-dg-key="f${i}"><path class="dg-chart-step" d="${d}">`
      + `${title([step.label, format.value(step.value), share === null ? null : t('diagrams.chartOfPrevious', { percent: Math.round(share) }), step.note])}</path>`
      + (valuesMode !== 'off' && measure(value, SMALL) <= Math.min(w0, w1) - 6
        ? `<text class="dg-chart-value" x="${px(cx)}" y="${px(middle + small * 0.35)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(value)}</text>` : '')
      + `<text x="${px(tx)}" y="${px(share === null ? middle + fontSize * 0.35 : middle - fontSize * 0.15)}">${escapeHTML(fitText(step.label, labelWidth, measure))}</text>`
      + (share === null ? '' : `<text class="dg-chart-tick" x="${px(tx)}" y="${px(middle + small * 1.05)}" font-size="${px(small)}">${escapeHTML(t('diagrams.chartOfPrevious', { percent: Math.round(share) }))}</text>`)
      + '</g>');
  });
  return svgOf(W, steps.length * stepHeight, parts);
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderChart(code, props, env) {
  const model = parseChart(code);
  const { rows, errors } = model;
  const type = CHART_TYPES.includes(props.type) ? props.type : 'bar';
  const hasValue = rows.some(row => row.values.some(v => v !== null));
  if (!hasValue) {
    if (!errors.length)
      errors.push({ line: 0, key: 'chartEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  assignColors(model.series);

  let svg;
  if (type === 'pie')
    svg = renderPie(model, props, env, errors);
  else if (type === 'radar')
    svg = renderRadar(model, props, env, errors);
  else if (type === 'heatmap')
    svg = renderHeatmap(model, props, env);
  else if (type === 'funnel')
    svg = renderFunnel(model, props, env, errors);
  else
    svg = renderCartesian(type, model, props, env);

  if (!svg && !errors.length)
    errors.push({ line: 0, key: 'chartEmpty', severity: 'warning' });
  return { svg, errors };
}

registerDiagramType({
  id: 'chart',
  properties: [
    { name: 'type', values: CHART_TYPES },
    { name: 'orientation', values: ['vertical', 'horizontal'] },
    { name: 'stacked', values: ['on', 'percent'] },
    { name: 'values', values: ['on', 'off', 'percent'] },
    { name: 'unit', values: ['ms', 's', 'MB', '%', '€'] },
    { name: 'min', hasValue: true },
    { name: 'max', hasValue: true },
    { name: 'format', values: ['full', 'short'] },
    { name: 'grid', values: ['on', 'off'] },
    { name: 'legend', values: ['bottom', 'right', 'off'] },
    { name: 'height', values: ['200', '300', '400'] },
    { name: 'points', values: ['on', 'off'] },
    { name: 'curve', values: ['straight', 'smooth'] },
    { name: 'donut', values: ['40', '55', '70'] },
    { name: 'total' },
    { name: 'sort', values: ['none', 'desc'] },
    { name: 'others', values: ['2', '5', '10'] },
  ],
  render: renderChart,
});
