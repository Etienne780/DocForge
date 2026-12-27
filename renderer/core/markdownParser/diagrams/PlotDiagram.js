import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, paletteClass } from './DiagramCore.js';
import { TICK_GAP, SMALL, LEGEND_GAP, title, formatter, niceScale, renderLegend, svgOf } from './DataCore.js';
import { parseFormula, evaluateFormula, formulaCalls, constantValue, rangeValue, formulaLineError, FORMULA_FUNCTIONS, FORMULA_CONSTANTS } from './FormulaCore.js';
import { sampleCurve, clipLines, linesPath, hoverColumns } from './CurveCore.js';

// ─── Plot (```diagram:plot) ───────────────────────────────────────────────────
// Graphs of functions from formulas (FormulaCore.js, log = base 10):
//   f(x) = x^2                       function: name(x) = formula ["label"]
//   g(x) = 2(x - 1) + 1  "Tangent"
//   point 1, 1  "Touch point"        point: x, y (numbers or formulas like pi/2) ["text"]
// A formula may call the other functions of the block with any value: t(x) = s(2x) + 1 (order free, no circles).
// Poles (1/x) and gaps (sqrt(-1)) break the line. `#` starts a comment line.
// Properties: x=from..to, y=from..to|auto, axes=cross|box, grid=on|off, aspect=auto|equal, legend=on|off.

const ID = '[A-Za-z_]\\w*';
const FUNCTION_REGEX = new RegExp(`^(${ID})\\s*\\(\\s*x\\s*\\)\\s*=\\s*(.*?)(?:\\s+"([^"]*)")?\\s*$`);
const POINT_REGEX = /^point\s+([^,"]+?)\s*,\s*([^"]+?)(?:\s+"([^"]*)")?\s*$/i;
export const PLOT_NAME_REGEX = new RegExp(`^${ID}$`);
const DEFAULT_X = { from: -10, to: 10 };
const POINT_R = 4;
const FAR_VALUE = 1e100;
/** Names other formulas can't call: built-in functions, constants, the variable. */
const RESERVED = new Set([...FORMULA_FUNCTIONS, ...Object.keys(FORMULA_CONSTANTS), 'x']);
const MIN_HEIGHT = 140;
const MAX_HEIGHT = 560;

/**
 * @returns {{ functions: { name, formula, label, tree (null: not readable or not computable), line, index }[], points: { x, y (numbers), raw: { x, y }, text, line }[], errors }}
 */
export function parsePlot(code) {
  const functions = [];
  const points = [];
  const errors = [];
  const names = new Set();
  // own functions callable from every formula of the block
  const callable = code.split('\n').map(raw => raw.trim().match(FUNCTION_REGEX)?.[1]).filter(name => name && !RESERVED.has(name));
  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;
    const point = text.match(POINT_REGEX);
    if (point) {
      const x = constantValue(point[1]);
      const y = constantValue(point[2]);
      if (x === null || y === null) {
        errors.push({ line, key: 'plotPoint', vars: { value: x === null ? point[1] : point[2] } });
        return;
      }
      points.push({ x, y, raw: { x: point[1], y: point[2] }, text: point[3] ?? '', line });
      return;
    }
    const fn = text.match(FUNCTION_REGEX);
    if (!fn) {
      errors.push({ line, key: 'plotLine' });
      return;
    }
    const offset = raw.indexOf(fn[2], raw.indexOf('='));
    const { tree, error } = parseFormula(fn[2], { variable: 'x', functions: callable });
    if (error)
      errors.push(formulaLineError(error, line, offset));
    if (names.has(fn[1]))
      errors.push({ line, key: 'plotTwice', vars: { name: fn[1] }, severity: 'warning' });
    if (RESERVED.has(fn[1]))
      errors.push({ line, key: 'plotReserved', vars: { name: fn[1] }, severity: 'warning' });
    names.add(fn[1]);
    functions.push({ name: fn[1], formula: fn[2].trim(), label: fn[3] ?? '', tree, line, index: functions.length });
  });
  checkCalls(functions, errors);
  return { functions, points, errors };
}

/** The first function of each name (a name defined twice: calls go to the first). */
const functionsByName = functions => {
  const byName = new Map();
  for (const fn of functions) {
    if (!byName.has(fn.name))
      byName.set(fn.name, fn);
  }
  return byName;
};

/** Functions in a circle of calls or calling one that can't be computed get no tree (not drawn). */
function checkCalls(functions, errors) {
  const byName = functionsByName(functions);
  const calls = new Map(functions.map(fn => [fn, fn.tree ? [...formulaCalls(fn.tree)].map(name => byName.get(name)).filter(Boolean) : []]));
  const reaches = (from, target, seen = new Set()) => calls.get(from).some(fn => fn === target || (!seen.has(fn) && seen.add(fn) && reaches(fn, target, seen)));
  const broken = new Set(functions.filter(fn => !fn.tree));
  for (const fn of functions) {
    if (fn.tree && reaches(fn, fn)) {
      errors.push({ line: fn.line, key: 'plotCycle', vars: { name: fn.name } });
      broken.add(fn);
    }
  }
  // calling a broken function breaks the caller too, until nothing changes
  for (let changed = true; changed;) {
    changed = false;
    for (const fn of functions) {
      const bad = !broken.has(fn) && calls.get(fn).find(other => broken.has(other));
      if (bad) {
        errors.push({ line: fn.line, key: 'plotCalls', vars: { name: bad.name } });
        broken.add(fn);
        changed = true;
      }
    }
  }
  for (const fn of broken)
    fn.tree = null;
}

function renderPlot(code, props, env) {
  const parsed = parsePlot(code);
  const { points, errors } = parsed;
  const functions = parsed.functions.filter(fn => fn.tree);
  const byName = functionsByName(parsed.functions);
  const calls = Object.fromEntries([...byName].map(([name, fn]) => [name, x => fn.tree ? evaluateFormula(fn.tree, x, 10, calls) : NaN]));
  if (!functions.length && !points.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'plotEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const { width: W, fontSize, measure } = env;
  const format = formatter(props);
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);
  const box = props.axes === 'box';
  const grid = props.grid !== 'off';
  const equal = props.aspect === 'equal';
  const color = fn => paletteClass(fn.index);
  const value = (fn, x) => evaluateFormula(fn.tree, x, 10, calls);
  const legendText = fn => fn.label || `${fn.name}(x) = ${fn.formula}`;
  const showLegend = props.legend !== 'off' && functions.length > 0;
  const legendItems = functions.map(fn => ({ text: legendText(fn), colorClass: color(fn), key: `f${fn.index}` }));

  let xRange = rangeValue(props.x) ?? DEFAULT_X;
  // y: given, or from the values (the outer 2 % left out, so poles don't flatten the rest)
  let yRange = rangeValue(props.y);
  if (!yRange) {
    const values = [];
    for (const fn of functions) {
      for (let i = 0; i <= 400; i++) {
        const v = value(fn, xRange.from + ((xRange.to - xRange.from) * i) / 400);
        // beyond FAR_VALUE the axis would overflow, such values are drawn as off the plot
        if (Math.abs(v) <= FAR_VALUE)
          values.push(v);
      }
    }
    values.push(...points.map(p => p.y));
    values.sort((a, b) => a - b);
    const at = q => values[Math.min(values.length - 1, Math.max(0, Math.round(q * (values.length - 1))))];
    let lo = values.length ? at(0.02) : -1;
    let hi = values.length ? at(0.98) : 1;
    if (values.length && values.length < 20) {
      lo = values[0];
      hi = values[values.length - 1];
    }
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.5 || 1;
    yRange = { from: lo - pad, to: hi + pad };
  }

  // plot area (box: tick labels left of it); equal aspect: one unit as long on both axes (the shorter range grows)
  const tickRoom = range => {
    const ticks = niceScale(range.from, range.to, 6, range.from, range.to).ticks;
    return Math.max(...ticks.map(v => measure(format.number(v), SMALL))) + TICK_GAP;
  };
  const x0 = box ? tickRoom(yRange) : 4;
  const plotWidth = W - 4 - x0;
  let plotHeight = Math.max(200, Math.min(380, Math.round(W * 0.55)));
  if (equal) {
    const ratio = (yRange.to - yRange.from) / (xRange.to - xRange.from);
    plotHeight = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, plotWidth * ratio));
    const unitsY = (xRange.to - xRange.from) * (plotHeight / plotWidth);
    if (unitsY > yRange.to - yRange.from) {
      const middle = (yRange.from + yRange.to) / 2;
      yRange = { from: middle - unitsY / 2, to: middle + unitsY / 2 };
    } else {
      const unitsX = (yRange.to - yRange.from) * (plotWidth / plotHeight);
      const middle = (xRange.from + xRange.to) / 2;
      xRange = { from: middle - unitsX / 2, to: middle + unitsX / 2 };
    }
  }
  const yScale = niceScale(yRange.from, yRange.to, Math.max(2, Math.floor(plotHeight / 44)), yRange.from, yRange.to);
  const top = Math.ceil(small / 2) + 2;
  // box: room for the real tick labels (equal aspect may be off by a few px)
  const plot = { x0: box ? Math.max(x0, Math.max(...yScale.ticks.map(v => measure(format.number(v), SMALL))) + TICK_GAP) : x0, x1: W - 4, y0: top, y1: top + plotHeight };
  const xScale = niceScale(xRange.from, xRange.to, Math.max(2, Math.floor((plot.x1 - plot.x0) / 70)), xRange.from, xRange.to);
  const toX = x => plot.x0 + ((x - xRange.from) / (xRange.to - xRange.from)) * (plot.x1 - plot.x0);
  const toY = y => plot.y1 - ((y - yRange.from) / (yRange.to - yRange.from)) * (plot.y1 - plot.y0);
  let H = plot.y1 + (box ? TICK_GAP / 2 + small : 0) + 4;
  const parts = [];

  // grid and axes: through 0 (cross, at the edge when 0 is outside) or as a frame with ticks (box)
  const zeroX = Math.min(plot.x1, Math.max(plot.x0, toX(0)));
  const zeroY = Math.min(plot.y1, Math.max(plot.y0, toY(0)));
  for (const v of yScale.ticks) {
    const y = toY(v);
    if (grid)
      parts.push(`<line class="dg-chart-grid" x1="${px(plot.x0)}" y1="${px(y)}" x2="${px(plot.x1)}" y2="${px(y)}"/>`);
    if (box)
      parts.push(`<text class="dg-chart-tick" x="${px(plot.x0 - TICK_GAP)}" y="${px(y + small * 0.35)}" text-anchor="end" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
    else if (Math.abs(v) > 1e-12)
      parts.push(`<line class="dg-chart-axis" x1="${px(zeroX - 3)}" y1="${px(y)}" x2="${px(zeroX + 3)}" y2="${px(y)}"/>`
        + `<text class="dg-chart-tick" x="${px(zeroX + 5)}" y="${px(y + small * 0.35)}" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
  }
  for (const v of xScale.ticks) {
    const x = toX(v);
    if (grid)
      parts.push(`<line class="dg-chart-grid" x1="${px(x)}" y1="${px(plot.y0)}" x2="${px(x)}" y2="${px(plot.y1)}"/>`);
    if (box)
      parts.push(`<text class="dg-chart-tick" x="${px(x)}" y="${px(plot.y1 + TICK_GAP / 2 + small)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
    else if (Math.abs(v) > 1e-12) {
      const below = zeroY + small + 4 <= plot.y1;
      // inside the svg at the edges
      const half = measure(format.number(v), SMALL) / 2;
      const tx = Math.min(W - half, Math.max(half, x));
      parts.push(`<line class="dg-chart-axis" x1="${px(x)}" y1="${px(zeroY - 3)}" x2="${px(x)}" y2="${px(zeroY + 3)}"/>`
        + `<text class="dg-chart-tick" x="${px(tx)}" y="${px(below ? zeroY + small + 3 : zeroY - 5)}" text-anchor="middle" font-size="${px(small)}">${escapeHTML(format.number(v))}</text>`);
    }
  }
  if (box)
    parts.push(`<rect class="dg-plot-frame" x="${px(plot.x0)}" y="${px(plot.y0)}" width="${px(plot.x1 - plot.x0)}" height="${px(plot.y1 - plot.y0)}"/>`);
  else
    parts.push(`<path class="dg-chart-axis dg-curve-frame" d="M${px(plot.x0)},${px(zeroY)}H${px(plot.x1)}M${px(zeroX)},${px(plot.y0)}V${px(plot.y1)}"/>`);

  // hover columns go here: under curves and points, which keep their own hover
  const hoverAt = parts.length;
  for (const fn of functions) {
    const lines = clipLines(sampleCurve(x => value(fn, x), xRange.from, xRange.to, { toX, toY: y => toY(y), pole: plotHeight * 2 }), plot.y0, plot.y1);
    if (lines.length)
      parts.push(`<path class="dg-plot-curve ${color(fn)}" data-dg-key="f${fn.index}" d="${linesPath(lines)}">${title([legendText(fn), fn.label ? `${fn.name}(x) = ${fn.formula}` : ''])}</path>`);
  }
  for (const point of points) {
    const x = toX(point.x);
    const y = toY(point.y);
    if (x < plot.x0 - 1 || x > plot.x1 + 1 || y < plot.y0 - 1 || y > plot.y1 + 1)
      continue;
    parts.push(`<circle class="dg-plot-point" cx="${px(x)}" cy="${px(y)}" r="${POINT_R}">${title([point.text, `(${format.number(point.x)}, ${format.number(point.y)})`])}</circle>`);
    if (point.text) {
      const right = x + POINT_R + 4 + measure(point.text, SMALL) <= plot.x1;
      parts.push(`<text class="dg-plot-label" x="${px(right ? x + POINT_R + 4 : x - POINT_R - 4)}" y="${px(y - POINT_R - 2)}"${right ? '' : ' text-anchor="end"'} font-size="${px(small)}">${escapeHTML(point.text)}</text>`);
    }
  }

  // hover: x and the values of all functions
  if (functions.length) {
    const count = Math.max(20, Math.min(120, Math.round((plot.x1 - plot.x0) / 8)));
    const columns = Array.from({ length: count }, (_, i) => {
      const x = xRange.from + ((xRange.to - xRange.from) * i) / (count - 1);
      return {
        x: toX(x),
        lines: [`x = ${format.number(x)}`, ...functions.map(fn => {
          const v = value(fn, x);
          return `${fn.name}(x) = ${Number.isFinite(v) ? format.number(v) : '–'}`;
        })],
      };
    });
    parts.splice(hoverAt, 0, hoverColumns(columns, plot));
  }

  if (showLegend) {
    const legend = renderLegend(legendItems, { x: 0, y: H + LEGEND_GAP / 2, W, fontSize, measure });
    parts.push(legend.svg);
    H += LEGEND_GAP / 2 + legend.height;
  }
  return { svg: svgOf(W, Math.max(H, lineHeight), parts), errors };
}

const isRange = value => rangeValue(value) !== null;

registerDiagramType({
  id: 'plot',
  properties: [
    { name: 'x', hasValue: true, values: ['-10..10', '-pi..pi', '0..1'], valid: isRange },
    { name: 'y', hasValue: true, values: ['auto', '-1..1', '0..10'], valid: value => value === 'auto' || isRange(value) },
    { name: 'axes', values: ['cross', 'box'] },
    { name: 'grid', values: ['on', 'off'] },
    { name: 'aspect', values: ['auto', 'equal'] },
    { name: 'legend', values: ['on', 'off'] },
  ],
  render: renderPlot,
});
