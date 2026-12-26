import { t } from '@core/i18n/I18n.js';
import { parseTimeline, TIMELINE_MILESTONE } from './TimelineDiagram.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import { DATE } from './TimeCore.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:timeline in the doc editor (DiagramSyntax.js).

const GROUP_REGEX = /^(\s*)(group)(\s+)([\w.-]*)(\s*)(?:(color)(=)(\d*))?(.*)$/i;
const ITEM_REGEX = new RegExp(`^(\\s*)(${DATE})(?:(\\s*\\.\\.\\s*)(${DATE})?)?(\\s*)(\\S(?:.*?\\S)?)?(\\s*)$`);
const MILESTONE_REGEX = new RegExp(`^(.*?)(\\s+)(${TIMELINE_MILESTONE})$`, 'i');

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const group = /^\s*group\s/i.test(line) && tokenizeGroups(line, GROUP_REGEX, [null, 'keyword', null, 'name', null, 'keyword', 'operator', 'number', 'text']);
  if (group)
    return group.filter(([, value]) => value);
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

  const start = before.match(/^\s*([a-z]*)$/i);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'group', detail: tx('timelineGroup'), insert: 'group ', reopen: true }] };

  const color = before.match(/^\s*group\s+[\w.-]+\s+color=(\d*)$/i);
  if (color) {
    const colors = Array.from({ length: PALETTE_SIZE }, (_, i) => String(i + 1));
    return { query: color[1], minQuery: 0, items: colors.map(n => ({ label: n, detail: t('diagramEditor.memory.colorN', { n }), insert: n })) };
  }
  const option = before.match(/^\s*group\s+[\w.-]+\s+(\w*)$/i);
  if (option)
    return { query: option[1], minQuery: 0, items: [{ label: 'color', detail: t('diagramEditor.memory.color'), insert: 'color=', reopen: true }] };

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
