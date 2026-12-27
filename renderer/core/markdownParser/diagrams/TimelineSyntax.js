import { parseTimeline, TIMELINE_MILESTONE } from './TimelineDiagram.js';
import { DATE } from './TimeCore.js';
import { tokenizeGroupLine, completeGroupLine } from './GroupCore.js';
import { registerDiagramSyntax, otherLines, completionText as tx } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:timeline in the doc editor (DiagramSyntax.js).

const ITEM_REGEX = new RegExp(`^(\\s*)(${DATE})(?:(\\s*\\.\\.\\s*)(${DATE})?)?(\\s*)(\\S(?:.*?\\S)?)?(\\s*)$`);
const MILESTONE_REGEX = new RegExp(`^(.*?)(\\s+)(${TIMELINE_MILESTONE})$`, 'i');

function tokenize(line) {
  const group = tokenizeGroupLine(line);
  if (group)
    return group;
  const item = line.match(ITEM_REGEX);
  if (!item)
    return [[null, line]];
  const [, indent, from, range, to, gap, rest = '', end] = item;
  // title up to two spaces, the rest plain, `milestone` at the end a keyword
  const milestone = rest.match(MILESTONE_REGEX);
  const words = milestone ? milestone[1] : rest;
  const split = words.match(/^(.*?)(\s{2,}.*)?$/);
  return [
    [null, indent], ['number', from], ['operator', range ?? ''], ['number', to ?? ''], [null, gap],
    ['name', split[1]], [null, split[2] ?? ''],
    ...(milestone ? [[null, milestone[2]], ['keyword', milestone[3]]] : []),
    [null, end],
  ].filter(([, value]) => value);
}

function complete(context) {
  const { before } = context;
  const groups = () => parseTimeline(otherLines(context)).groups;

  const group = completeGroupLine(before, 'timelineGroup');
  if (group)
    return group;

  // after the title of an item: its group, milestone
  const word = before.match(new RegExp(`^\\s*${DATE}(?:\\s*\\.\\.\\s*${DATE})?\\s+\\S.*\\s([\\w.-]*)$`));
  if (word) {
    const items = [
      ...groups().map(group => ({ label: group.id, detail: group.text, insert: group.id })),
      { label: TIMELINE_MILESTONE, detail: tx('timelineMilestone'), insert: TIMELINE_MILESTONE },
    ];
    return { query: word[1], minQuery: 1, items };
  }
  return null;
}

registerDiagramSyntax('timeline', { tokenize, complete });
