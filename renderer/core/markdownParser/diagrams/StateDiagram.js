import { registerDiagramType, unquote } from './DiagramCore.js';
import { renderGraph } from './GraphLayout.js';

// ─── State (```diagram:state) ─────────────────────────────────────────────────
// States and transitions, laid out like flow (GraphLayout.js). One statement per line:
//   [*] -> Idle                start of the block ([*] before an arrow) / end ([*] after it)
//   Idle -> Running: start()   transition with label, also as a chain; --> dashed
//   state Idle "Waiting"       state with a text (otherwise the id is shown)
//   state Running "Runs" {     composite state: the states declared / first used inside, can be nested,
//     [*] -> Loading           has its own [*]; transitions can go to the composite itself
//   }
//   Idle                       a state alone (it appears in this block)
//   choice check               decision (diamond), fork f / join j: bar
//   note Paused: text          note next to a state
// A declaration (state / choice / fork / join) puts a state into its block, otherwise a state belongs to the
// block it first appears in. `\n` breaks a text, `#` starts a comment line.
// Properties like flow: direction=down|right, edges=ortho|curved|straight, spacing=N.

const ID = '[\\w.]+';
const STATE_REGEX = new RegExp(`^state\\s+(${ID})(?:\\s+"([^"]*)")?\\s*(\\{)?$`, 'i');
const PSEUDO_REGEX = new RegExp(`^(choice|fork|join)\\s+(${ID})$`, 'i');
const NOTE_REGEX = new RegExp(`^note\\s+(${ID})\\s*:\\s*(.*)$`, 'i');
const ENDPOINT_REGEX = new RegExp(`^(\\[\\*\\]|${ID})$`);
export const STATE_KINDS = ['state', 'composite', 'choice', 'fork', 'join'];
const SHAPE_OF = { state: 'state', choice: 'choice', fork: 'bar', join: 'bar' };

const textLines = text => (text ? unquote(text).split('\\n').map(line => line.trim()) : []);

/**
 * Splits a transition at its arrows (-> and -->) and the label behind the first ':'.
 * @returns {{ parts: string[], operators: string[], label: string|null, labelAt: number|null }}
 */
export function splitTransition(text) {
  const labelAt = text.indexOf(':');
  const head = labelAt < 0 ? text : text.slice(0, labelAt);
  const pieces = head.split(/(-->|->)/);
  return {
    parts: pieces.filter((_, i) => i % 2 === 0).map(part => part.trim()),
    operators: pieces.filter((_, i) => i % 2 === 1),
    label: labelAt < 0 ? null : text.slice(labelAt + 1).trim(),
    labelAt: labelAt < 0 ? null : labelAt,
  };
}

/**
 * @returns {{ root: Object, nodes: Map<string, Object>, groups: Object[], edges: Object[], errors: Object[],
 *   states: Object[], transitions: Object[], notes: Object[] }}
 *   graph model for GraphLayout.js, plus for the diagram editor:
 *   states: { id, kind, text, parent (id of the composite or null), line } (the [*] not included),
 *   transitions: { from, to (id or '[*]'), dashed, text, line }, notes: { state, text, line }
 */
export function parseState(code) {
  const root = { name: null, parent: null, children: [], isGroup: true, depth: -1 };
  const nodes = new Map();
  const groups = [];
  const errors = [];
  const stack = [root];
  const records = new Map(); // id -> { id, kind, text, node | group, explicit, line }
  const pseudo = new Map();  // block -> { start, end } ids of its [*]
  const transitions = [];    // { from, to (record ids), operator, lines, line, raw: [from, to] }
  const notes = [];
  let pseudoCount = 0;

  const current = () => stack[stack.length - 1];
  const addNode = (id, parent, line, shape = 'state', lines = [id]) => {
    const node = { id, shape, lines, parent, index: nodes.size, line };
    nodes.set(id, node);
    parent.children.push(node);
    return node;
  };
  const record = (id, line) => {
    let entry = records.get(id);
    if (!entry) {
      entry = { id, kind: 'state', text: '', node: addNode(id, current(), line), explicit: false, line };
      records.set(id, entry);
    }
    return entry;
  };
  // [*] of the current block: start (before an arrow) or end (after it)
  const pseudoId = which => {
    const block = current();
    if (!pseudo.has(block))
      pseudo.set(block, {});
    const ids = pseudo.get(block);
    if (!ids[which]) {
      ids[which] = `[*]${pseudoCount++}`;
      const node = addNode(ids[which], block, 0, which, []);
      node.title = '';
      records.set(ids[which], { id: ids[which], kind: which, node, explicit: true, hidden: true });
    }
    return ids[which];
  };

  const declare = (id, kind, text, line, opensBlock) => {
    let entry = records.get(id);
    if (entry?.explicit) {
      errors.push({ line, key: 'stateTwice', vars: { id } });
      if (opensBlock)
        stack.push(entry.group ?? current());
      return;
    }
    if (!entry) {
      entry = record(id, line);
    } else if (entry.node.parent !== current()) {
      // a declaration moves the state into its block
      const old = entry.node.parent.children;
      old.splice(old.indexOf(entry.node), 1);
      entry.node.parent = current();
      current().children.push(entry.node);
    }
    Object.assign(entry, { kind: opensBlock ? 'composite' : kind, text: text ?? '', explicit: true, line });
    const node = entry.node;
    node.shape = SHAPE_OF[kind];
    node.lines = text ? textLines(text) : kind === 'state' ? [id] : [];
    if (kind !== 'state')
      node.title = id;
    if (!opensBlock)
      return;
    // composite: the node becomes a group in its place
    const parent = node.parent;
    const group = { name: text ? unquote(text).replace(/\\n/g, ' ') : id, id, parent, children: [], isGroup: true, index: groups.length, depth: stack.length - 1, line };
    parent.children.splice(parent.children.indexOf(node), 1, group);
    nodes.delete(id);
    groups.push(group);
    entry.node = null;
    entry.group = group;
    stack.push(group);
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
        errors.push({ line, key: 'stateBlockEnd' });
      return;
    }

    let match = text.match(STATE_REGEX);
    if (match) {
      declare(match[1], 'state', match[2], line, !!match[3]);
      return;
    }
    match = text.match(PSEUDO_REGEX);
    if (match) {
      declare(match[2], match[1].toLowerCase(), null, line, false);
      return;
    }
    match = text.match(NOTE_REGEX);
    if (match) {
      record(match[1], line);
      notes.push({ state: match[1], text: match[2].trim(), line });
      return;
    }

    // a bare id: the state appears in this block
    if (new RegExp(`^${ID}$`).test(text)) {
      record(text, line);
      return;
    }

    const { parts, operators, label } = splitTransition(text);
    const last = parts.length - 1;
    // [*] only at the start or the end of a chain
    if (!operators.length || parts.some((part, n) => !ENDPOINT_REGEX.test(part) || (part === '[*]' && n > 0 && n < last))) {
      errors.push({ line, key: 'stateLine' });
      return;
    }
    const ids = parts.map((part, n) => (part === '[*]' ? pseudoId(n === 0 ? 'start' : 'end') : record(part, line).id));
    operators.forEach((operator, n) => {
      transitions.push({ from: ids[n], to: ids[n + 1], operator, lines: textLines(label), text: label ?? '', line, raw: [parts[n], parts[n + 1]] });
    });
  });

  if (stack.length > 1) {
    const open = stack[stack.length - 1];
    errors.push({ line: open.line, key: 'stateBlockOpen', vars: { name: open.id }, severity: 'warning' });
  }

  const resolve = id => records.get(id).group ?? records.get(id).node;
  const inside = (item, group) => {
    for (let p = item.parent; p; p = p.parent) {
      if (p === group)
        return true;
    }
    return false;
  };
  const edges = [];
  for (const t of transitions) {
    const from = resolve(t.from);
    const to = resolve(t.to);
    // between a composite and its own content: no line to draw (the content lies inside the box)
    if ((from.isGroup && inside(to, from)) || (to.isGroup && inside(from, to))) {
      errors.push({ line: t.line, key: 'stateInside', severity: 'warning' });
      continue;
    }
    edges.push({ from, to, style: t.operator === '-->' ? 'dashed' : 'solid', start: false, end: true, lines: t.lines, index: edges.length, line: t.line });
  }
  // notes: next to their state, joined by a dotted line
  notes.forEach((note, n) => {
    const target = resolve(note.state);
    const node = addNode(`note${n}`, target.parent ?? root, note.line, 'note', textLines(note.text).length ? textLines(note.text) : ['']);
    node.title = '';
    edges.push({ from: target, to: node, style: 'note', start: false, end: false, lines: [], index: edges.length, line: note.line });
  });
  [...nodes.values()].forEach((node, i) => { node.index = i; });

  const parentId = item => item.parent?.id ?? null;
  const states = [...records.values()].filter(entry => !entry.hidden).map(entry => ({
    id: entry.id,
    kind: entry.kind,
    text: entry.text,
    parent: parentId(entry.group ?? entry.node),
    explicit: entry.explicit,
    line: entry.line,
  }));
  // scope: the block of a [*] (null: top level or no [*])
  const scopeOf = t => {
    const id = t.raw[0] === '[*]' ? t.from : t.raw[1] === '[*]' ? t.to : null;
    return id ? parentId(resolve(id)) : null;
  };
  const editTransitions = transitions.map(t => ({ from: t.raw[0], to: t.raw[1], dashed: t.operator === '-->', text: t.text, line: t.line, scope: scopeOf(t) }));
  return { root, nodes, groups, edges, errors, states, transitions: editTransitions, notes };
}

function renderState(code, props, env) {
  const model = parseState(code);
  if (!model.nodes.size && !model.groups.length) {
    if (!model.errors.length)
      model.errors.push({ line: 0, key: 'stateEmpty', severity: 'warning' });
    return { svg: null, errors: model.errors };
  }
  return { svg: renderGraph(model, props, env), errors: model.errors };
}

registerDiagramType({
  id: 'state',
  properties: [
    { name: 'direction', values: ['down', 'right'] },
    { name: 'edges', values: ['ortho', 'curved', 'straight'] },
    { name: 'spacing', hasValue: true, values: ['16', '24', '32', '48'], valid: value => /^\d+$/.test(value) },
  ],
  render: renderState,
});
