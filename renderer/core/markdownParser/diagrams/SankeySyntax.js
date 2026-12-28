import { parseSankey } from './SankeyDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:sankey in the doc editor (DiagramSyntax.js).

const FLOW_REGEX = /^(\s*)(.*?)(\s*->\s*|$)(.*?)(\s*:\s*|$)(\S*)(.*)$/;

function tokenize(line) {
  return tokenizeGroups(line, FLOW_REGEX, [null, 'name', 'operator', 'name', 'operator', 'number', null]).filter(([, value]) => value);
}

function complete(context) {
  const { before } = context;
  // a node name at the start or behind the arrow
  const name = before.match(/->\s*([^:]*)$/) ?? before.match(/^\s*([^:]*)$/);
  if (!name || before.includes(':'))
    return null;
  const typed = name[1];
  const names = parseSankey(otherLines(context)).nodes.map(node => node.name);
  return { query: typed, minQuery: 1, items: names.map(n => ({ label: n, insert: n })) };
}

registerDiagramSyntax('sankey', { tokenize, complete });
