import { parseComplexity } from './ComplexityDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:complexity for the diagram editor:
//   curves: { key, name, formula (as written, also with O(…)), comments }
// Written as: one curve per line, the formulas aligned.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['complexityLine']);

export function readComplexityEdit(code) {
  const { curves, errors } = parseComplexity(code);
  const items = curves.map(curve => ({ key: newEditKey(), name: curve.name, formula: curve.text, line: curve.line, comments: [] }));
  const comments = attachComments(code, [items]);
  return { curves: items, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeComplexityEdit({ curves, comments = [] }) {
  const lines = [];
  const width = Math.max(0, ...curves.map(curve => curve.name.trim().length + 1));
  for (const curve of curves) {
    lines.push(...curve.comments);
    lines.push(`${`${curve.name.trim()}:`.padEnd(width)}  ${curve.formula.trim()}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('complexity', {
  read: readComplexityEdit,
  write: writeComplexityEdit,
  empty: () => ({
    curves: [
      { key: newEditKey(), name: 'Linear', formula: 'n', comments: [] },
      { key: newEditKey(), name: 'Quadratic', formula: 'n^2', comments: [] },
    ],
    comments: [],
    errors: [],
  }),
});
