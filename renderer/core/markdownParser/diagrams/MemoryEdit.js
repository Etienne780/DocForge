import { parseMemory } from './MemoryDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:memory for the diagram editor:
//   sections: { key, start ('' = after the one before), length, group (key or ''), text, comments }
//   groups:   { key, name, color ('' = automatic, '1'-'8'), label, comments }

export function readMemoryEdit(code) {
  const { sections, groups, errors } = parseMemory(code);
  const groupItems = [...groups.values()].map(group => ({
    key: newEditKey(),
    name: group.name,
    color: group.color ? String(group.color) : '',
    label: group.label ?? '',
    line: group.line ?? Infinity,
    comments: [],
  }));
  const keyOf = new Map(groupItems.map(group => [group.name, group.key]));
  const sectionItems = sections.map(section => ({
    key: newEditKey(),
    start: section.raw.start ?? '',
    length: section.raw.length ?? String(section.end - section.start),
    group: section.group ? keyOf.get(section.group.name) : '',
    text: section.text,
    line: section.line,
    comments: [],
  }));
  const comments = attachComments(code, [sectionItems, groupItems]);
  return { sections: sectionItems, groups: groupItems, comments, errors };
}

export function writeMemoryEdit({ sections, groups, comments = [] }) {
  const nameOf = new Map(groups.map(group => [group.key, group.name]));
  const columns = sections.map(section => {
    const group = nameOf.get(section.group) ?? '';
    const text = section.text.trim();
    return [section.start.trim(), `+${section.length.trim()}`, group || (text ? '-' : ''), text];
  });
  // aligned columns (start, length, group)
  const widths = [0, 1, 2].map(i => Math.max(0, ...columns.map(column => column[i].length)));
  const lines = [];
  sections.forEach((section, i) => {
    lines.push(...section.comments);
    lines.push(columns[i].map((part, n) => (n < 3 && widths[n] ? part.padEnd(widths[n]) : part)).filter((part, n) => n === 3 || widths[n]).join(' ').trimEnd());
  });
  for (const group of groups) {
    lines.push(...group.comments);
    const parts = [`group ${group.name}`];
    if (group.color)
      parts.push(`color=${group.color}`);
    if (group.label.trim())
      parts.push(group.label.trim());
    if (parts.length > 1 || group.comments.length)
      lines.push(parts.join(' '));
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('memory', {
  read: readMemoryEdit,
  write: writeMemoryEdit,
  empty: () => ({
    sections: [{ key: newEditKey(), start: '', length: '4', group: '', text: '', comments: [] }],
    groups: [],
    comments: [],
    errors: [],
  }),
});
