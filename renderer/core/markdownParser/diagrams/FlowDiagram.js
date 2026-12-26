import { registerDiagramType, unquote } from './DiagramCore.js';
import { renderGraph } from './GraphLayout.js';

// ─── Flow (```diagram:flow) ───────────────────────────────────────────────────
// Boxes and arrows, laid out automatically in layers. One statement per line:
//   start (Start)              node: id + shape with text: [box] (round) <diamond> [[subprocess]] [(database)]
//   start -> check -> end      edges, also as a chain; a node can get its shape right there: a [Text] -> b
//   check -> save: yes         label of the edges of the line
//   a --> b   a -.-> b         dashed     a ==> b  thick     a -- b  no arrow     a <-> b  both ends
//   group Backend {            group around the nodes declared / first used inside, can be nested
//     api [API]
//   }
//   group Tools: lint, test    group of nodes by id (not nested)
// A node belongs to the group it first appears in. `\n` breaks a text, `#` starts a comment line.
// Properties: direction=down|right, edges=ortho|curved|straight, spacing=N (px between the nodes).
// Layout and drawing: GraphLayout.js.

const ID = '[\\w.]+';
const OPERATORS = ['<->', '-.->', '-->', '==>', '->', '--'];
/** Shapes of a node text, also used by the tree diagram. */
export const FLOW_SHAPES = [
  { shape: 'sub', regex: /^\[\[(.*)\]\]$/ },
  { shape: 'db', regex: /^\[\((.*)\)\]$/ },
  { shape: 'box', regex: /^\[(.*)\]$/ },
  { shape: 'round', regex: /^\((.*)\)$/ },
  { shape: 'diamond', regex: /^<(.*)>$/ },
];
const GROUP_OPEN_REGEX = /^group\s+(.+?)\s*\{$/i;
const GROUP_LIST_REGEX = new RegExp(`^group\\s+(.+?)\\s*:\\s*(${ID}(?:\\s*,\\s*${ID})*)$`, 'i');

export const textLines = text => (text ? unquote(text).split('\\n').map(line => line.trim()) : []);

// ─── Parse ────────────────────────────────────────────────────────────────────

/**
 * Splits a statement at the edge operators outside of shapes.
 * @returns {{ parts: string[], operators: string[], label: string|null, open: boolean,
 *   segments: { operator: boolean, start: number, end: number }[], labelAt: number|null }}
 *   open: a shape isn't closed; segments: parts and operators in the text, labelAt: the ':' of the label (editor highlighting)
 */
export function splitStatement(text) {
  const parts = [];
  const operators = [];
  const segments = [];
  const addPart = (from, to) => {
    parts.push(text.slice(from, to).trim());
    segments.push({ operator: false, start: from, end: to });
  };
  let depth = 0;
  let diamond = false;
  let start = 0;
  let label = null;
  let labelAt = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (diamond) {
      // a diamond ends at a '>' followed by the end, an operator or ':'
      if (ch === '>' && /^\s*(?:$|:|<->|-\.->|-->|==>|->|--)/.test(text.slice(i + 1)))
        diamond = false;
      continue;
    }
    if (depth === 0) {
      const operator = OPERATORS.find(op => text.startsWith(op, i));
      if (operator) {
        addPart(start, i);
        operators.push(operator);
        segments.push({ operator: true, start: i, end: i + operator.length });
        i += operator.length - 1;
        start = i + 1;
        continue;
      }
      if (ch === ':') {
        label = text.slice(i + 1).trim();
        labelAt = i;
        addPart(start, i);
        break;
      }
      if (ch === '<' && /\S/.test(text.slice(start, i))) {
        diamond = true;
        continue;
      }
    }
    if (ch === '[' || ch === '(')
      depth++;
    else if ((ch === ']' || ch === ')') && depth > 0)
      depth--;
  }
  if (labelAt === null)
    addPart(start, text.length);
  return { parts, operators, label, open: depth > 0 || diamond, segments, labelAt };
}

/** `id [shape text]` -> { id, shape, lines } (shape null without one); null if not readable. */
function parseEndpoint(text) {
  const match = text.match(new RegExp(`^(${ID})\\s*(.*)$`));
  if (!match)
    return null;
  const [, id, rest] = match;
  if (!rest)
    return { id, shape: null, lines: null };
  for (const { shape, regex } of FLOW_SHAPES) {
    const inner = rest.match(regex);
    if (inner)
      return { id, shape, lines: textLines(inner[1]) };
  }
  return null;
}

const EDGE_STYLES = {
  '->':   { style: 'solid',  start: false, end: true },
  '-->':  { style: 'dashed', start: false, end: true },
  '-.->': { style: 'dashed', start: false, end: true },
  '==>':  { style: 'thick',  start: false, end: true },
  '--':   { style: 'solid',  start: false, end: false },
  '<->':  { style: 'solid',  start: true,  end: true },
};

/**
 * @returns {{ root: Object, nodes: Map<string, Object>, groups: Object[], edges: Object[], errors: Object[] }}
 *   root / groups: { name, parent, children: (node|group)[] }, nodes: { id, shape, lines, parent, explicit }
 */
export function parseFlow(code) {
  const root = { name: null, parent: null, children: [], isGroup: true, depth: -1 };
  const nodes = new Map();
  const groups = [];
  const edges = [];
  const errors = [];
  const stack = [root];
  const lists = []; // { group, ids, line }

  const current = () => stack[stack.length - 1];
  const node = (endpoint, line) => {
    let entry = nodes.get(endpoint.id);
    if (!entry) {
      entry = { id: endpoint.id, shape: 'box', lines: [endpoint.id], parent: current(), explicit: false, index: nodes.size, line };
      nodes.set(endpoint.id, entry);
      current().children.push(entry);
    }
    if (endpoint.shape) {
      if (entry.explicit)
        errors.push({ line, key: 'flowNodeTwice', vars: { id: endpoint.id } });
      else
        Object.assign(entry, { shape: endpoint.shape, lines: endpoint.lines.length ? endpoint.lines : [''], explicit: true });
    }
    return entry;
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    if (text === '}') {
      if (stack.length > 1)
        stack.pop();
      else
        errors.push({ line, key: 'flowGroupEnd' });
      return;
    }

    let match = text.match(GROUP_OPEN_REGEX);
    if (match) {
      const group = { name: unquote(match[1]), parent: current(), children: [], isGroup: true, index: groups.length, depth: stack.length - 1, line };
      groups.push(group);
      current().children.push(group);
      stack.push(group);
      return;
    }

    match = text.match(GROUP_LIST_REGEX);
    if (match) {
      const group = { name: unquote(match[1]), parent: current(), children: [], isGroup: true, index: groups.length, depth: stack.length - 1, line };
      groups.push(group);
      current().children.push(group);
      lists.push({ group, ids: match[2].split(',').map(id => id.trim()), line });
      return;
    }

    const statement = splitStatement(text);
    const endpoints = statement.parts.map(parseEndpoint);
    if (statement.open || endpoints.some(e => !e) || (statement.label !== null && !statement.operators.length)) {
      errors.push({ line, key: 'flowLine' });
      return;
    }
    const entries = endpoints.map(endpoint => node(endpoint, line));
    const label = textLines(statement.label);
    statement.operators.forEach((operator, n) => {
      edges.push({ from: entries[n], to: entries[n + 1], ...EDGE_STYLES[operator], lines: label, index: edges.length, line });
    });
  });

  if (stack.length > 1)
    errors.push({ line: stack[stack.length - 1].line, key: 'flowGroupOpen', vars: { name: stack[stack.length - 1].name }, severity: 'warning' });

  // group Name: a, b -> the nodes move into the group (only from the group around it)
  for (const { group, ids, line } of lists) {
    for (const id of ids) {
      const entry = nodes.get(id) ?? node({ id, shape: null }, line);
      if (entry.parent !== group.parent) {
        errors.push({ line, key: 'flowNodeGroup', vars: { id } });
        continue;
      }
      entry.parent.children.splice(entry.parent.children.indexOf(entry), 1);
      entry.parent = group;
      group.children.push(entry);
    }
  }

  return { root, nodes, groups, edges, errors };
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderFlow(code, props, env) {
  const model = parseFlow(code);
  if (!model.nodes.size) {
    if (!model.errors.length)
      model.errors.push({ line: 0, key: 'flowEmpty', severity: 'warning' });
    return { svg: null, errors: model.errors };
  }
  return { svg: renderGraph(model, props, env), errors: model.errors };
}

registerDiagramType({
  id: 'flow',
  properties: [
    { name: 'direction', values: ['down', 'right'] },
    { name: 'edges', values: ['ortho', 'curved', 'straight'] },
    { name: 'spacing', hasValue: true, values: ['16', '24', '32', '48'], valid: value => /^\d+$/.test(value) },
  ],
  render: renderFlow,
});
