import { parseScatter } from './ScatterDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:scatter for the diagram editor:
//   points: { key, label, x, y, size (values as written, size '' = none), group (key or ''), comments }
//   groups: { key, id, color ('' = automatic, '1'-'8'), text, comments }
// Written as: the groups that have a color or text, then the points (aligned).

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['scatterLine', 'scatterGroupTwice']);

export function readScatterEdit(code) {
  const { points, groups, errors } = parseScatter(code);
  const groupItems = groups.map(group => ({
    key: newEditKey(),
    id: group.id,
    color: group.color ? String(group.color) : '',
    text: group.text,
    line: group.explicit ? group.line : null,
    comments: [],
  }));
  const pointItems = points.map(point => ({
    key: newEditKey(),
    label: point.label,
    x: point.raw.x,
    y: point.raw.y,
    size: point.raw.size,
    group: point.group ? groupItems[point.group.index].key : '',
    line: point.line,
    comments: [],
  }));
  const comments = attachComments(code, [pointItems, groupItems]);
  return { points: pointItems, groups: groupItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeScatterEdit({ points, groups, comments = [] }) {
  const lines = [];
  const idOf = new Map(groups.map(group => [group.key, group.id.trim()]));
  for (const group of groups) {
    if (!group.color && !group.text.trim()) {
      lines.push(...group.comments);
      continue;
    }
    lines.push(...group.comments);
    lines.push(`group ${group.id.trim()}${group.color ? ` color=${group.color}` : ''}${group.text.trim() ? ` ${group.text.trim()}` : ''}`);
  }
  const width = Math.max(0, ...points.map(point => point.label.trim().length + 1));
  for (const point of points) {
    lines.push(...point.comments);
    const size = point.size.trim() ? `, ${point.size.trim()}` : '';
    const group = idOf.get(point.group) ? ` ${idOf.get(point.group)}` : '';
    lines.push(`${`${point.label.trim()}:`.padEnd(width)} ${point.x.trim()}, ${point.y.trim()}${size}${group}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('scatter', {
  read: readScatterEdit,
  write: writeScatterEdit,
  empty: () => ({
    points: [
      { key: newEditKey(), label: 'A', x: '1', y: '2', size: '', group: '', comments: [] },
      { key: newEditKey(), label: 'B', x: '3', y: '5', size: '', group: '', comments: [] },
    ],
    groups: [],
    comments: [],
    errors: [],
  }),
});
