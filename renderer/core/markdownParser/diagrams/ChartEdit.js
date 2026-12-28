import { parseChart } from './ChartDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:chart for the diagram editor:
//   series: { key, name, color ('' = automatic, '1'-'8'), layer ('' = 0), comments }   empty: no series line
//   rows:   { key, label, values (text as written, e.g. "120, 340"), note, comments }

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['chartLine', 'chartSeriesTwice']);

export function readChartEdit(code) {
  const { series, rows, named, errors } = parseChart(code);
  const seriesItems = named ? series.map(item => ({
    key: newEditKey(),
    name: item.name,
    color: item.color ? String(item.color) : '',
    layer: item.layer ? String(item.layer) : '',
    line: item.line,
    comments: [],
  })) : [];
  const rowItems = rows.map(row => ({
    key: newEditKey(),
    label: row.label,
    values: row.raw,
    note: row.note,
    line: row.line,
    comments: [],
  }));
  const comments = attachComments(code, [rowItems, seriesItems]);
  return { series: seriesItems, rows: rowItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeChartEdit({ series, rows, comments = [] }) {
  const lines = [];
  if (series.length) {
    series.forEach(item => lines.push(...item.comments));
    const layer = item => (item.layer?.trim() && Number(item.layer) !== 0 ? ` layer=${item.layer.trim()}` : '');
    lines.push(`series ${series.map(item => `${item.name.trim()}${item.color ? ` color=${item.color}` : ''}${layer(item)}`).join(', ')}`);
  }
  // aligned values
  const width = Math.max(0, ...rows.map(row => row.label.trim().length + 1));
  for (const row of rows) {
    lines.push(...row.comments);
    const note = row.note.trim() ? ` "${row.note.trim().replace(/"/g, "'")}"` : '';
    lines.push(`${`${row.label.trim()}:`.padEnd(width)} ${row.values.trim()}${note}`.trimEnd());
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('chart', {
  read: readChartEdit,
  write: writeChartEdit,
  empty: () => ({
    series: [],
    rows: [
      { key: newEditKey(), label: 'A', values: '10', note: '', comments: [] },
      { key: newEditKey(), label: 'B', values: '20', note: '', comments: [] },
    ],
    comments: [],
    errors: [],
  }),
});
