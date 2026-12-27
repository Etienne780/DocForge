import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, paletteClass } from './DiagramCore.js';
import { TICK_GAP, SMALL, LEGEND_GAP, formatter, niceScale, renderLegend, svgOf } from './DataCore.js';
import { parseFormula, evaluateFormula, constantValue, rangeValue, formulaLineError } from './FormulaCore.js';
import { sampleCurve, clipLines, linesPath, hoverColumns, spreadLabels, curveLabel } from './CurveCore.js';

// ─── Complexity (```diagram:complexity) ───────────────────────────────────────
// Growth of running time or memory in O notation, one curve per line:
//   Binary search: log n          name: formula with the variable n (FormulaCore.js, log = base 2)
//   Mergesort:     O(n log n)     O(…) around it is allowed
// `#` starts a comment line.
// Properties: n=from..to, y=linear|log, max=N, marker=N, labels=end|legend, unit.

const LINE_REGEX = /^([^:]+?)\s*:\s*(.*)$/;
const O_REGEX = /^O\s*\((.*)\)\s*$/;
const DEFAULT_RANGE = { from: 1, to: 32 };
const MARKER_R = 3;

/**
 * @returns {{ curves: { name, formula (without O()), text (as written), tree (null: not readable), line, index }[], errors: Object[] }}
 */
export function parseComplexity(code) {
  const curves = [];
  const errors = [];
  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;
    const match = text.match(LINE_REGEX);
    if (!match) {
      errors.push({ line, key: 'complexityLine' });
      return;
    }
    let formula = match[2];
    let offset = raw.indexOf(match[2], raw.indexOf(':'));
    const inner = formula.match(O_REGEX);
    if (inner) {
      offset += formula.indexOf('(') + 1;
      formula = inner[1];
    }
    const { tree, error } = parseFormula(formula, { variable: 'n' });
    if (error)
      errors.push(formulaLineError(error, line, offset));
    curves.push({ name: match[1].trim(), formula: formula.trim(), text: match[2].trim(), tree, line, index: curves.length });
  });
  return { curves, errors };
}

/** Short numbers: 1.5k, 2M, very large ones as 1.8e19. */
function shortNumber(format) {
  return v => (Math.abs(v) >= 1e15 ? v.toExponential(1).replace('.0e', 'e').replace('e+', 'e') : format.number(v));
}

function renderComplexity(code, props, env) {
  const parsed = parseComplexity(code);
  const { errors } = parsed;
  const curves = parsed.curves.filter(curve => curve.tree);
  if (!curves.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'complexityEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const { width: W, fontSize, measure } = env;
  const format = formatter({ ...props, format: 'short' });
  const short = shortNumber(format);
  const unit = typeof props.unit === 'string' ? props.unit : '';
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);
  const log = props.y === 'log';
  const range = rangeValue(props.n) ?? DEFAULT_RANGE;
  const marker = constantValue(props.marker ?? '');
  const userMax = constantValue(props.max ?? '');
  const legend = props.labels === 'legend';
  const color = curve => paletteClass(curve.index);
  const value = (curve, n) => evaluateFormula(curve.tree, n, 2);

  // y range from the values in the range; linear: steep curves are cut at 4× the second steepest
  const maxima = curves.map(curve => {
    let max = -Infinity;
    let min = Infinity;
    for (let i = 0; i <= 200; i++) {
      const v = value(curve, range.from + ((range.to - range.from) * i) / 200);
      if (Number.isFinite(v)) {
        max = Math.max(max, v);
        if (v > 0)
          min = Math.min(min, v);
      }
    }
    return { max, min };
  });
  const tops = maxima.map(m => m.max).filter(Number.isFinite).sort((a, b) => b - a);
  const plotHeight = Math.max(200, Math.min(380, Math.round(W * 0.5)));
  let toYValue;
  let ticks;
  if (log) {
    const lo = Math.min(...maxima.map(m => m.min).filter(Number.isFinite), userMax ?? Infinity, 1);
    const hi = userMax ?? Math.max(10, tops[0] ?? 10);
    const lo10 = Math.floor(Math.log10(Math.max(lo, 1e-12)));
    const hi10 = Math.max(lo10 + 1, Math.ceil(Math.log10(hi)));
    const step = Math.max(1, Math.ceil((hi10 - lo10) / Math.max(2, Math.floor(plotHeight / 36))));
    ticks = [];
    for (let k = lo10; k <= hi10; k += step)
      ticks.push(10 ** k);
    toYValue = v => (v > 0 ? (Math.log10(v) - lo10) / (hi10 - lo10) : NaN);
  } else {
    const hi = userMax ?? (tops.length > 1 ? Math.min(tops[0], tops[1] * 4) : tops[0] ?? 1);
    const lo = Math.min(0, ...maxima.map(m => m.min).filter(v => Number.isFinite(v) && v < 0));
    const scale = niceScale(lo, hi > lo ? hi : lo + 1, Math.max(2, Math.floor(plotHeight / 48)), lo, userMax);
    ticks = scale.ticks;
    toYValue = v => (v - scale.min) / (scale.max - scale.min);
  }

  // layout: tick labels left, curve names right (labels=end) or a legend below
  const tickWidth = Math.max(...ticks.map(v => measure(short(v), SMALL)));
  const labelWidth = legend ? 0 : Math.min(W * 0.3, Math.max(...curves.map(curve => measure(curve.name))) + 8);
  const markerShown = marker !== null && marker >= range.from && marker <= range.to;
  const top = Math.ceil(small / 2) + 2 + (unit || markerShown ? lineHeight : 0);
  const plot = { x0: tickWidth + TICK_GAP, x1: W - labelWidth - 4, y0: top, y1: top + plotHeight };
  const xScale = niceScale(range.from, range.to, Math.max(2, Math.floor((plot.x1 - plot.x0) / 80)), range.from, range.to);
  const toX = n => plot.x0 + ((n - range.from) / (range.to - range.from)) * (plot.x1 - plot.x0);
  const toY = v => plot.y1 - toYValue(v) * (plot.y1 - plot.y0);
  let H = plot.y1 + TICK_GAP / 2 + small + 4;
  const parts = [];

  for (const v of ticks) {
    const y = toY(v);
    parts.push(`<line class="dg-chart-grid" x1="${px(plot.x0)}" y1="${px(y)}" x2="${px(plot.x1)}" y2="${px(y)}"/>`);
    parts.push(`<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(y + small * 0.35)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(short(v))}</text>`);
  }
  for (const v of xScale.ticks) {
    parts.push(`<text class="dg-chart-tick" x="${px(toX(v))}" y="${px(plot.y1 + TICK_GAP / 2 + small)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
  }
  parts.push(`<path class="dg-chart-axis dg-curve-frame" d="M${px(plot.x0)},${px(plot.y0)}V${px(plot.y1)}H${px(plot.x1)}"/>`);
  parts.push(`<text class="dg-chart-tick" x="${px(plot.x1)}" y="${px(plot.y1 - 4)}" text-anchor="end" font-size="${px(small)}">n</text>`);
  if (unit)
    parts.push(`<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(top - small - 2)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(unit)}</text>`);

  // hover columns go here: under the curves, which keep their own hover
  const hoverAt = parts.length;

  // curves, their names at the last visible point
  const labels = [];
  curves.forEach(curve => {
    const lines = clipLines(sampleCurve(n => value(curve, n), range.from, range.to, { toX, toY, pole: plotHeight * 4 }), plot.y0, plot.y1);
    if (!lines.length)
      return;
    const key = `c${curve.index}`;
    parts.push(`<path class="dg-complexity-curve ${color(curve)}" data-dg-key="${key}" d="${linesPath(lines)}"><title>${escapeHTML(`${curve.name}: O(${curve.formula})`)}</title></path>`);
    const end = lines[lines.length - 1][lines[lines.length - 1].length - 1];
    labels.push({ curve, key, y: end.y, height: lineHeight });
  });
  if (!legend) {
    spreadLabels(labels, plot.y0 - small / 2, plot.y1 + small / 2);
    for (const { curve, key, y } of labels)
      parts.push(curveLabel(curve.name, plot.x1 + 6, y, { cls: color(curve), key, fontSize }));
  }

  // marker: a line at n with the values
  if (markerShown) {
    const x = toX(marker);
    parts.push(`<line class="dg-curve-marker" x1="${px(x)}" y1="${px(plot.y0)}" x2="${px(x)}" y2="${px(plot.y1)}"/>`);
    const values = [];
    for (const curve of curves) {
      const v = value(curve, marker);
      const y = toY(v);
      if (!Number.isFinite(y) || y < plot.y0 || y > plot.y1)
        continue;
      parts.push(`<circle class="dg-curve-dot ${color(curve)}" data-dg-of="c${curve.index}" cx="${px(x)}" cy="${px(y)}" r="${MARKER_R}"/>`);
      values.push({ curve, text: short(v), y, height: small * 1.25 });
    }
    spreadLabels(values, plot.y0, plot.y1);
    const right = x + 6 + Math.max(0, ...values.map(item => measure(item.text, SMALL))) <= plot.x1;
    for (const item of values)
      parts.push(`<text class="dg-curve-value ${color(item.curve)}" data-dg-of="c${item.curve.index}" x="${px(right ? x + 6 : x - 6)}" y="${px(item.y + small * 0.35)}"${right ? '' : ' text-anchor="end"'} font-size="${px(small)}">${escapeHTML(item.text)}</text>`);
    parts.push(`<text class="dg-chart-tick" x="${px(x)}" y="${px(plot.y0 - small * 0.6)}" text-anchor="middle" font-size="${px(small)}">n = ${escapeHTML(format.number(marker))}</text>`);
  }

  // hover: the values of all curves at a column
  const whole = range.to - range.from <= 100 && Number.isInteger(range.from);
  const count = whole ? Math.round(range.to - range.from) + 1 : 60;
  const columns = Array.from({ length: count }, (_, i) => {
    const n = whole ? range.from + i : range.from + ((range.to - range.from) * i) / (count - 1);
    return {
      x: toX(n),
      lines: [`n = ${format.number(n)}`, ...curves.map(curve => {
        const v = value(curve, n);
        return `${curve.name}: ${Number.isFinite(v) ? `${short(v)}${unit ? ` ${unit}` : ''}` : '–'}`;
      })],
    };
  });
  parts.splice(hoverAt, 0, hoverColumns(columns, plot));

  if (legend) {
    const items = curves.map(curve => ({ text: curve.name, colorClass: color(curve), key: `c${curve.index}` }));
    const box = renderLegend(items, { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(box.svg);
    H += LEGEND_GAP / 2 + box.height;
  }
  return { svg: svgOf(W, H, parts), errors };
}

const isConstant = value => constantValue(value) !== null;

registerDiagramType({
  id: 'complexity',
  properties: [
    { name: 'n', hasValue: true, values: ['1..32', '1..64', '1..1000'], valid: value => rangeValue(value) !== null },
    { name: 'y', values: ['linear', 'log'] },
    { name: 'max', hasValue: true, values: ['100', '1000'], valid: isConstant },
    { name: 'marker', hasValue: true, values: ['16', '32'], valid: isConstant },
    { name: 'labels', values: ['end', 'legend'] },
    { name: 'unit', hasValue: true, values: ['ops', 'B', 'ms'] },
  ],
  render: renderComplexity,
});
