import { parseTree } from './TreeDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:tree for the diagram editor:
//   items: { key, level ('0' = no indentation), text (with shape, as written), value ('' or a number), comments }
// Written as: one line per item, two spaces of indentation per level (at most one level deeper than the line above).

export function readTreeEdit(code) {
  const { nodes } = parseTree(code);
  const items = nodes.map(node => ({
    key: newEditKey(),
    level: String(node.level),
    text: node.raw.text,
    value: node.raw.value,
    line: node.line,
    comments: [],
  }));
  const comments = attachComments(code, [items]);
  return { items, comments, errors: [] };
}

export function writeTreeEdit({ items, comments = [] }) {
  const lines = [];
  let last = -1;
  for (const item of items) {
    const level = Math.min(Number(item.level) || 0, last + 1);
    last = level;
    lines.push(...item.comments);
    lines.push(`${'  '.repeat(level)}${item.text.trim()}${item.value.trim() ? `: ${item.value.trim()}` : ''}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('tree', {
  read: readTreeEdit,
  write: writeTreeEdit,
  empty: () => ({
    items: [
      { key: newEditKey(), level: '0', text: 'Root', value: '', comments: [] },
      { key: newEditKey(), level: '1', text: 'A', value: '', comments: [] },
      { key: newEditKey(), level: '1', text: 'B', value: '', comments: [] },
    ],
    comments: [],
    errors: [],
  }),
});
