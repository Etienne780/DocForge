import { parseTimeline, TIMELINE_MILESTONE } from './TimelineDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:timeline for the diagram editor:
//   items: { key, from, to (dates as written, to '' = event), title, text, group (key or ''), milestone ('' or 'milestone'), comments }
//   groups: { key, id, color ('' = automatic, '1'-'8'), text, comments }
// Written as: the groups, then the items (dates aligned).

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['timelineLine', 'timelineDate', 'scatterGroupTwice']);

export function readTimelineEdit(code) {
  const { items, groups, errors } = parseTimeline(code);
  const groupItems = groups.map(group => ({
    key: newEditKey(),
    id: group.id,
    color: group.color ? String(group.color) : '',
    text: group.text,
    line: group.line,
    comments: [],
  }));
  const entries = items.map(item => ({
    key: newEditKey(),
    from: item.raw.from,
    to: item.raw.to,
    title: item.title,
    text: item.text,
    group: item.group ? groupItems[item.group.index].key : '',
    milestone: item.milestone ? TIMELINE_MILESTONE : '',
    line: item.line,
    comments: [],
  }));
  const comments = attachComments(code, [entries, groupItems]);
  return { items: entries, groups: groupItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeTimelineEdit({ items, groups, comments = [] }) {
  const lines = [];
  const idOf = new Map(groups.map(group => [group.key, group.id.trim()]));
  for (const group of groups) {
    lines.push(...group.comments);
    lines.push(`group ${group.id.trim()}${group.color ? ` color=${group.color}` : ''}${group.text.trim() ? ` ${group.text.trim()}` : ''}`);
  }
  const dateOf = item => (item.to.trim() ? `${item.from.trim()}..${item.to.trim()}` : item.from.trim());
  const width = Math.max(0, ...items.map(item => dateOf(item).length));
  for (const item of items) {
    lines.push(...item.comments);
    const text = item.text.trim() ? `  ${item.text.trim()}` : '';
    const group = idOf.get(item.group) ? `  ${idOf.get(item.group)}` : '';
    const milestone = item.milestone ? `${group ? ' ' : '  '}${TIMELINE_MILESTONE}` : '';
    lines.push(`${dateOf(item).padEnd(width)}  ${item.title.trim()}${text}${group}${milestone}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('timeline', {
  read: readTimelineEdit,
  write: writeTimelineEdit,
  empty: () => ({
    items: [
      { key: newEditKey(), from: '2026-01', to: '', title: 'Start', text: '', group: '', milestone: '', comments: [] },
      { key: newEditKey(), from: '2026-06', to: '', title: 'Release', text: '', group: '', milestone: TIMELINE_MILESTONE, comments: [] },
    ],
    groups: [],
    comments: [],
    errors: [],
  }),
});
