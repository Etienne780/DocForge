import { parseFlow } from './FlowDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey, joinTextLines } from './DiagramCore.js';

// Model of ```diagram:flow for the diagram editor:
//   nodes:  { key, id, shape ('box'|'round'|'diamond'|'sub'|'db'), text ('' = the id), group (key or ''), comments }
//   groups: { key, name, parent (key or ''), comments }
//   edges:  { key, from, to (node keys), kind ('arrow'|'dashed'|'thick'|'line'|'both'), text, comments }
// Written as: the nodes (inside their group blocks), then one line per edge.

const SHAPES = { box: ['[', ']'], round: ['(', ')'], diamond: ['<', '>'], sub: ['[[', ']]'], db: ['[(', ')]'] };
const OPERATORS = { arrow: '->', dashed: '-->', thick: '==>', line: '--', both: '<->' };

export function readFlowEdit(code) {
  const { nodes, groups, edges, errors } = parseFlow(code);
  const groupItems = groups.map(group => ({ key: newEditKey(), name: group.name, parent: '', line: group.line, comments: [], source: group }));
  const groupKey = new Map(groupItems.map(item => [item.source, item.key]));
  groupItems.forEach(item => {
    item.parent = groupKey.get(item.source.parent) ?? '';
    delete item.source;
  });

  const nodeItems = [...nodes.values()].map(node => {
    const text = node.lines.join('\n');
    return {
      key: newEditKey(),
      id: node.id,
      shape: node.shape,
      text: text === node.id ? '' : text,
      group: groupKey.get(node.parent) ?? '',
      line: node.line,
      comments: [],
      source: node,
    };
  });
  const nodeKey = new Map(nodeItems.map(item => [item.source, item.key]));
  nodeItems.forEach(item => delete item.source);

  const edgeItems = edges.map(edge => ({
    key: newEditKey(),
    from: nodeKey.get(edge.from),
    to: nodeKey.get(edge.to),
    kind: edge.start ? 'both' : !edge.end ? 'line' : edge.style === 'thick' ? 'thick' : edge.style === 'dashed' ? 'dashed' : 'arrow',
    text: edge.lines.join('\n'),
    line: edge.line,
    comments: [],
  }));

  const comments = attachComments(code, [edgeItems, groupItems, nodeItems]);
  return { nodes: nodeItems, groups: groupItems, edges: edgeItems, comments, errors };
}

export function writeFlowEdit({ nodes, groups, edges, comments = [] }) {
  const lines = [];
  const idOf = new Map(nodes.map(node => [node.key, node.id]));

  const writeNode = (node, indent) => {
    lines.push(...node.comments.map(comment => indent + comment));
    const text = node.text.trim() ? joinTextLines(node.text) : node.id;
    const [open, close] = SHAPES[node.shape] ?? SHAPES.box;
    lines.push(node.shape === 'box' && text === node.id ? `${indent}${node.id}` : `${indent}${node.id} ${open}${text}${close}`);
  };
  const writeLevel = (parent, indent) => {
    nodes.filter(node => node.group === parent).forEach(node => writeNode(node, indent));
    for (const group of groups.filter(g => g.parent === parent)) {
      lines.push(...group.comments.map(comment => indent + comment));
      lines.push(`${indent}group ${group.name.trim()} {`);
      writeLevel(group.key, `${indent}  `);
      lines.push(`${indent}}`);
    }
  };
  // groups whose parent is gone go to the top
  const keys = new Set(groups.map(group => group.key));
  groups.forEach(group => { if (group.parent && !keys.has(group.parent)) group.parent = ''; });
  nodes.forEach(node => { if (node.group && !keys.has(node.group)) node.group = ''; });
  writeLevel('', '');

  for (const edge of edges) {
    if (!idOf.has(edge.from) || !idOf.has(edge.to))
      continue;
    lines.push(...edge.comments);
    const label = edge.text.trim() ? `: ${joinTextLines(edge.text)}` : '';
    lines.push(`${idOf.get(edge.from)} ${OPERATORS[edge.kind] ?? '->'} ${idOf.get(edge.to)}${label}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('flow', {
  read: readFlowEdit,
  write: writeFlowEdit,
  empty: () => {
    const a = { key: newEditKey(), id: 'start', shape: 'round', text: 'Start', group: '', comments: [] };
    const b = { key: newEditKey(), id: 'step', shape: 'box', text: '', group: '', comments: [] };
    return {
      nodes: [a, b],
      groups: [],
      edges: [{ key: newEditKey(), from: a.key, to: b.key, kind: 'arrow', text: '', comments: [] }],
      comments: [],
      errors: [],
    };
  },
});
