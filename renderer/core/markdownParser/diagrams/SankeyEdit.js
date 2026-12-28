import { parseSankey } from './SankeyDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:sankey for the diagram editor:
//   flows: { key, from, to, value (as written), comments }
// Written as: one flow per line, the arrows aligned.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['sankeyLine']);

export function readSankeyEdit(code) {
  const { flows, errors } = parseSankey(code);
  const items = flows.map(flow => ({ key: newEditKey(), from: flow.from, to: flow.to, value: flow.value, line: flow.line, comments: [] }));
  const comments = attachComments(code, [items]);
  return { flows: items, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeSankeyEdit({ flows, comments = [] }) {
  const lines = [];
  const width = Math.max(0, ...flows.map(flow => flow.from.trim().length));
  for (const flow of flows) {
    lines.push(...flow.comments);
    lines.push(`${flow.from.trim().padEnd(width)} -> ${flow.to.trim()}: ${flow.value.trim()}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('sankey', {
  read: readSankeyEdit,
  write: writeSankeyEdit,
  empty: () => ({
    flows: [
      { key: newEditKey(), from: 'A', to: 'B', value: '60', comments: [] },
      { key: newEditKey(), from: 'A', to: 'C', value: '40', comments: [] },
    ],
    comments: [],
    errors: [],
  }),
});
