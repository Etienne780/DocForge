import { parsePlot } from './PlotDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:plot for the diagram editor:
//   functions: { key, name, formula, label, comments }
//   points: { key, x, y (as written), text, comments }
// Written as: the functions, then the points.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['plotLine', 'plotPoint']);

export function readPlotEdit(code) {
  const { functions, points, errors } = parsePlot(code);
  const functionItems = functions.map(fn => ({ key: newEditKey(), name: fn.name, formula: fn.formula, label: fn.label, line: fn.line, comments: [] }));
  const pointItems = points.map(point => ({ key: newEditKey(), x: point.raw.x, y: point.raw.y, text: point.text, line: point.line, comments: [] }));
  const comments = attachComments(code, [functionItems, pointItems]);
  return { functions: functionItems, points: pointItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writePlotEdit({ functions, points, comments = [] }) {
  const lines = [];
  const heads = functions.map(fn => `${fn.name.trim()}(x) = ${fn.formula.trim()}`);
  // labels aligned behind the longest function that has one
  const width = Math.max(0, ...heads.filter((head, i) => functions[i].label.trim()).map(head => head.length));
  functions.forEach((fn, i) => {
    lines.push(...fn.comments);
    lines.push(fn.label.trim() ? `${heads[i].padEnd(width)}  "${fn.label.trim()}"` : heads[i]);
  });
  for (const point of points) {
    lines.push(...point.comments);
    lines.push(`point ${point.x.trim()}, ${point.y.trim()}${point.text.trim() ? `  "${point.text.trim()}"` : ''}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('plot', {
  read: readPlotEdit,
  write: writePlotEdit,
  empty: () => ({
    functions: [{ key: newEditKey(), name: 'f', formula: 'x^2', label: '', comments: [] }],
    points: [],
    comments: [],
    errors: [],
  }),
});
