import { t } from '@core/i18n/I18n.js';
import { parseScatter, SCATTER_VALUE_REGEX } from './ScatterDiagram.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:scatter in the doc editor (DiagramSyntax.js).

const GROUP_REGEX = /^(\s*)(group)(\s+)([\w.-]*)(\s*)(?:(color)(=)(\d*))?(.*)$/i;
const POINT_REGEX = /^(\s*)(.+)(:)(.*)$/;

const tx = key => t(`editorTools.completions.diagramText.${key}`);

/** `0.2, 0.8, 14 cloud`: numbers, commas and the group. */
function valueTokens(text) {
  const group = text.match(/^(.*?\d[^\s,]*)(\s+)([\w.-]+)(\s*)$/);
  const values = group ? group[1] : text;
  const tokens = [];
  values.split(/(,)/).forEach(part => {
    if (part === ',')
      tokens.push(['operator', part]);
    else if (part)
      tokens.push([SCATTER_VALUE_REGEX.test(part.trim()) ? 'number' : null, part]);
  });
  if (group)
    tokens.push([null, group[2]], ['name', group[3]], [null, group[4]]);
  return tokens.filter(([, value]) => value);
}

function tokenize(line) {
  const group = /^\s*group\s/i.test(line) && tokenizeGroups(line, GROUP_REGEX, [null, 'keyword', null, 'name', null, 'keyword', 'operator', 'number', 'text']);
  if (group)
    return group.filter(([, value]) => value);
  const point = line.match(POINT_REGEX);
  if (!point)
    return [[null, line]];
  const [, indent, label, colon, rest] = point;
  // the last ':' starts the values
  return [[null, indent], ['name', label], ['operator', colon], ...valueTokens(rest)].filter(([, value]) => value);
}

function complete(context) {
  const { before } = context;
  const groups = () => parseScatter(otherLines(context)).groups;

  const start = before.match(/^\s*(\w*)$/);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'group', detail: tx('scatterGroup'), insert: 'group ', reopen: true }] };

  const color = before.match(/^\s*group\s+[\w.-]+\s+color=(\d*)$/i);
  if (color) {
    const colors = Array.from({ length: PALETTE_SIZE }, (_, i) => String(i + 1));
    return { query: color[1], minQuery: 0, items: colors.map(n => ({ label: n, detail: t('diagramEditor.memory.colorN', { n }), insert: n })) };
  }
  const option = before.match(/^\s*group\s+[\w.-]+\s+(\w*)$/i);
  if (option)
    return { query: option[1], minQuery: 0, items: [{ label: 'color', detail: t('diagramEditor.memory.color'), insert: 'color=', reopen: true }] };

  // after the values of a point: its group
  const after = before.match(/:\s*[^,]+,\s*[^,\s]+(?:\s*,\s*[^,\s]+)?\s+([\w.-]*)$/);
  if (after && !/^\s*group\s/i.test(before))
    return { query: after[1], minQuery: 0, items: groups().map(group => ({ label: group.id, detail: group.text, insert: group.id })) };
  return null;
}

registerDiagramSyntax('scatter', { tokenize, complete });
