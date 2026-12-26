import { parseGantt } from './GanttDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:gantt for the diagram editor:
//   tasks: { key, id, text, start ('YYYY-MM-DD' or 'after a, b'), length ('5d', '2w', a date or 'milestone'),
//     progress ('' or a number), section (key or ''), comments }
//   sections: { key, name, comments }, markers: { key, date, text, comments }
// Written as: the tasks without section, then each section with its tasks (columns aligned), then the markers.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['ganttLine', 'ganttTwice', 'timelineDate']);

export function readGanttEdit(code) {
  const { tasks, sections, markers, errors } = parseGantt(code);
  const sectionItems = sections.map(section => ({ key: newEditKey(), name: section.name, line: section.line, comments: [] }));
  const taskItems = tasks.map(task => ({
    key: newEditKey(),
    id: task.id,
    text: task.text,
    start: task.raw.start,
    length: task.raw.length,
    progress: task.raw.progress,
    section: task.section ? sectionItems[task.section.index].key : '',
    line: task.line,
    comments: [],
  }));
  const markerItems = markers.map(marker => ({ key: newEditKey(), date: marker.raw, text: marker.text, line: marker.line, comments: [] }));
  const comments = attachComments(code, [taskItems, sectionItems, markerItems]);
  return { tasks: taskItems, sections: sectionItems, markers: markerItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeGanttEdit({ tasks, sections, markers, comments = [] }) {
  const lines = [];
  const width = key => Math.max(0, ...tasks.map(task => task[key].trim().length));
  const widths = { id: width('id'), text: width('text'), start: width('start'), length: width('length') };
  const taskLine = task => {
    const progress = task.progress.trim() ? `  ${task.progress.trim()}%` : '';
    return `${task.id.trim().padEnd(widths.id)}  ${task.text.trim().padEnd(widths.text)}  ${task.start.trim().padEnd(widths.start)}  `
      + `${progress ? task.length.trim().padEnd(widths.length) : task.length.trim()}${progress}`;
  };
  const known = new Set(sections.map(section => section.key));
  for (const task of tasks.filter(task => !known.has(task.section))) {
    lines.push(...task.comments);
    lines.push(taskLine(task));
  }
  for (const section of sections) {
    lines.push(...section.comments);
    lines.push(`section ${section.name.trim()}`.trimEnd());
    for (const task of tasks.filter(task => task.section === section.key)) {
      lines.push(...task.comments);
      lines.push(taskLine(task));
    }
  }
  for (const marker of markers) {
    lines.push(...marker.comments);
    lines.push(`marker ${marker.date.trim()}${marker.text.trim() ? ` "${marker.text.trim()}"` : ''}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('gantt', {
  read: readGanttEdit,
  write: writeGanttEdit,
  empty: () => ({
    tasks: [
      { key: newEditKey(), id: 'plan', text: 'Plan', start: '2027-01-04', length: '5d', progress: '', section: '', comments: [] },
      { key: newEditKey(), id: 'build', text: 'Build', start: 'after plan', length: '2w', progress: '', section: '', comments: [] },
    ],
    sections: [],
    markers: [],
    comments: [],
    errors: [],
  }),
});
