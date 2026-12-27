import { parseScatter, SCATTER_VALUE_REGEX } from './ScatterDiagram.js';
import { tokenizeGroupLine, completeGroupLine } from './GroupCore.js';
import { registerDiagramSyntax, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:scatter in the doc editor (DiagramSyntax.js).

const POINT_REGEX = /^(\s*)(.+)(:)(.*)$/;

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
  const group = tokenizeGroupLine(line);
  if (group)
    return group;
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

  const group = completeGroupLine(before, 'scatterGroup');
  if (group)
    return group;

  // after the values of a point: its group
  const after = before.match(/:\s*[^,]+,\s*[^,\s]+(?:\s*,\s*[^,\s]+)?\s+([\w.-]*)$/);
  if (after && !/^\s*group\s/i.test(before))
    return { query: after[1], minQuery: 0, items: groups().map(group => ({ label: group.id, detail: group.text, insert: group.id })) };
  return null;
}

registerDiagramSyntax('scatter', { tokenize, complete });
