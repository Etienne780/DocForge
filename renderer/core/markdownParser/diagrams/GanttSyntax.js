import { t } from '@core/i18n/I18n.js';
import { parseGantt, GANTT_MILESTONE } from './GanttDiagram.js';
import { DATE } from './TimeCore.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:gantt in the doc editor (DiagramSyntax.js).

const SECTION_REGEX = /^(\s*)(section)(\s*)(.*)$/i;
const MARKER_REGEX = new RegExp(`^(\\s*)(marker)(\\s+)(${DATE})?(.*)$`, 'i');
const TASK_REGEX = new RegExp(`^(\\s*)([\\w.-]+)(\\s+)(.+?)(\\s+)(${DATE}|after\\s+[\\w.-]+(?:\\s*,\\s*[\\w.-]+)*)(\\s+)(\\d+\\s*[dw]|${DATE}|${GANTT_MILESTONE})(?:(\\s+)(\\d+(?:\\.\\d+)?\\s*%))?(\\s*)$`, 'i');

const tx = key => t(`editorTools.completions.diagramText.${key}`);

/** `after a, b`: keyword, ids and commas. */
function startTokens(start) {
  const after = start.match(/^(after)(\s+)(.*)$/i);
  if (!after)
    return [['number', start]];
  return [['keyword', after[1]], [null, after[2]], ...after[3].split(/(\s*,\s*)/).map((part, i) => [i % 2 ? 'operator' : 'name', part])];
}

function tokenize(line) {
  if (/^\s*section\b/i.test(line))
    return tokenizeGroups(line, SECTION_REGEX, [null, 'keyword', null, 'text']).filter(([, value]) => value);
  if (/^\s*marker\b/i.test(line))
    return tokenizeGroups(line, MARKER_REGEX, [null, 'keyword', null, 'number', 'text']).filter(([, value]) => value);
  const task = line.match(TASK_REGEX);
  if (!task)
    return [[null, line]];
  const [, indent, id, gap1, text, gap2, start, gap3, length, gap4, progress, end] = task;
  return [
    [null, indent], ['name', id], [null, gap1], [null, text], [null, gap2], ...startTokens(start), [null, gap3],
    [length.toLowerCase() === GANTT_MILESTONE ? 'keyword' : 'number', length], [null, gap4 ?? ''], ['number', progress ?? ''], [null, end],
  ].filter(([, value]) => value);
}

function complete(context) {
  const { before } = context;
  const ids = () => parseGantt(otherLines(context)).tasks.map(task => ({ label: task.id, detail: task.text, insert: task.id }));

  const start = before.match(/^\s*([a-z]*)$/i);
  if (start) {
    return {
      query: start[1],
      minQuery: 1,
      items: [
        { label: 'section', detail: tx('ganttSection'), insert: 'section ' },
        { label: 'marker', detail: tx('ganttMarker'), insert: 'marker ', reopen: true },
      ],
    };
  }
  // after a, b|
  const after = before.match(/\safter\s+(?:[\w.-]+\s*,\s*)*([\w.-]*)$/i);
  if (after && !/^\s*(section|marker)\b/i.test(before))
    return { query: after[1], minQuery: 0, items: ids() };
  // a word after the text of a task: after, milestone
  const word = before.match(/^\s*[\w.-]+\s+\S.*\s([a-z]*)$/i);
  if (word && !/^\s*(section|marker)\b/i.test(before)) {
    return {
      query: word[1],
      minQuery: 1,
      items: [
        { label: 'after', detail: tx('ganttAfter'), insert: 'after ', reopen: true },
        { label: GANTT_MILESTONE, detail: tx('ganttMilestone'), insert: GANTT_MILESTONE },
      ],
    };
  }
  return null;
}

registerDiagramSyntax('gantt', { tokenize, complete });
