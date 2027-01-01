import { escapeRegex } from '@common/StringUtils.js';
import { registerDiagramType } from './DiagramCore.js';
import { renderGraph } from './GraphLayout.js';

// ─── Class (```diagram:class) ─────────────────────────────────────────────────
// Classes with fields and methods and their relations, laid out like flow (GraphLayout.js):
//   interface Shape {              class / abstract class / interface / enum, `: Base, Other` = inherits /
//     + area(): number             implements; members with visibility + - # ~ (a `(` makes a method),
//   }                              `static` / `abstract` in front: underlined / italic; enum: one value per line
//   class Circle : Shape {
//     - radius: number
//   }
//   Canvas "1" *-- "*" Shape: has  relation, cardinalities in quotes at the ends, label behind ':'
// Relations: <|-- inheritance, <|.. implementation, *-- composition, o-- aggregation, --> dependency,
// ..> dashed, -- association, .. dashed line (also the other way round: --|>, ..|>, --*, --o, <--, <..).
// A class used only in a relation is drawn empty. `#` starts a comment line, inside a class only when it doesn't look
// like a protected member (`# name: type`, `# name(`).
// Properties: direction=down|right, members=all|public|none.

const ID = '[A-Za-z_][\\w]*';
export const CLASS_KINDS = ['class', 'abstract', 'interface', 'enum'];
export const CLASS_VISIBILITY = ['+', '-', '#', '~'];
const HEADER_REGEX = new RegExp(`^(?:(abstract)\\s+)?(class|interface|enum)\\s+(${ID})(?:\\s*:\\s*(${ID}(?:\\s*,\\s*${ID})*))?\\s*(\\{)?$`, 'i');
const CARD = '"[^"]*"';
/** Operators, the longer ones first: the end with the mark (start / end) and its kind, dashed lines, name (texts). */
const OPERATORS = {
  '<|--': { start: 'triangle', name: 'inherit' }, '--|>': { end: 'triangle', name: 'inherit' },
  '<|..': { start: 'triangle', dashed: true, name: 'implement' }, '..|>': { end: 'triangle', dashed: true, name: 'implement' },
  '*--': { start: 'diamond', name: 'compose' }, '--*': { end: 'diamond', name: 'compose' },
  'o--': { start: 'diamondOpen', name: 'aggregate' }, '--o': { end: 'diamondOpen', name: 'aggregate' },
  '-->': { end: 'open', name: 'depend' }, '<--': { start: 'open', name: 'depend' },
  '..>': { end: 'open', dashed: true, name: 'use' }, '<..': { start: 'open', dashed: true, name: 'use' },
  '--': { name: 'associate' }, '..': { dashed: true, name: 'link' },
};
/** Text name of an operator (diagramText.classOp.<name>). */
export const classOperatorName = op => OPERATORS[op]?.name ?? 'associate';
export const CLASS_OPERATORS = Object.keys(OPERATORS);
const OPERATOR = CLASS_OPERATORS.map(escapeRegex).join('|');
const RELATION_REGEX = new RegExp(`^(${ID})(?:\\s+(${CARD}))?\\s*(${OPERATOR})\\s*(?:(${CARD})\\s*)?(${ID})(?:\\s*:\\s*(.*))?$`);
export const CLASS_ID_REGEX = new RegExp(`^${ID}$`);
const MEMBER_REGEX = /^([+\-#~])?\s*(?:(static|abstract)\s+)?(.+)$/;
/** A protected member, not a comment: `# name: type`, `# name(…)`. */
export const CLASS_PROTECTED_REGEX = /^\s*#\s*(?:(?:static|abstract)\s+)?[A-Za-z_]\w*\s*[:(]/;

/**
 * @returns {{ classes: Object[], relations: Object[], errors: Object[] }}
 *   classes: { name, kind (CLASS_KINDS), bases: string[], members: { visibility, modifier, text, method }[], line, declared },
 *   relations: { from, to (classes), operator, fromCard, toCard (without quotes), label, line }
 */
export function parseClass(code) {
  const classes = [];
  const byName = new Map();
  const relations = [];
  const errors = [];
  let open = null;
  const classOf = (name, line) => {
    if (!byName.has(name)) {
      const item = { name, kind: 'class', bases: [], members: [], line, declared: false, index: classes.length };
      byName.set(name, item);
      classes.push(item);
    }
    return byName.get(name);
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || (text.startsWith('#') && !(open && CLASS_PROTECTED_REGEX.test(text))))
      return;
    if (open) {
      if (text === '}') {
        open = null;
        return;
      }
      const member = text.match(MEMBER_REGEX);
      open.members.push({
        visibility: member[1] ?? '', modifier: member[2] ?? '', text: member[3].trim(),
        method: open.kind !== 'enum' && member[3].includes('('), line,
      });
      return;
    }
    const header = text.match(HEADER_REGEX);
    if (header) {
      const existing = byName.get(header[3]);
      if (existing?.declared)
        errors.push({ line, key: 'classTwice', vars: { name: header[3] }, severity: 'warning' });
      const item = classOf(header[3], line);
      item.declared = true;
      item.line = line;
      item.kind = header[1] ? 'abstract' : header[2].toLowerCase();
      item.bases = header[4] ? header[4].split(',').map(base => base.trim()) : [];
      item.basesLine = line;
      if (header[5])
        open = item;
      return;
    }
    const relation = text.match(RELATION_REGEX);
    if (relation) {
      const card = value => (value ? value.slice(1, -1) : '');
      relations.push({
        from: relation[1], fromCard: card(relation[2]), operator: relation[3], toCard: card(relation[4]),
        to: relation[5], label: (relation[6] ?? '').trim(), line,
      });
      return;
    }
    errors.push({ line, key: 'classLine' });
  });
  if (open)
    errors.push({ line: open.line, key: 'classOpen', vars: { name: open.name }, severity: 'warning' });

  for (const relation of relations) {
    relation.from = classOf(relation.from, relation.line);
    relation.to = classOf(relation.to, relation.line);
    if (relation.from === relation.to)
      errors.push({ line: relation.line, key: 'classSelf', vars: { name: relation.from.name }, severity: 'warning' });
  }
  for (const item of [...classes]) {
    for (const base of item.bases) {
      if (base === item.name)
        errors.push({ line: item.basesLine, key: 'classSelf', vars: { name: base }, severity: 'warning' });
      else
        classOf(base, item.basesLine);
    }
  }
  return { classes, relations, errors };
}

const KICKER = { interface: '«interface»', abstract: '«abstract»', enum: '«enum»' };

function renderClass(code, props, env) {
  const { classes, relations, errors } = parseClass(code);
  if (!classes.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'classEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const members = ['public', 'none'].includes(props.members) ? props.members : 'all';
  const byName = new Map(classes.map(item => [item.name, item]));

  const root = { name: null, parent: null, children: [], isGroup: true, depth: -1 };
  const nodes = new Map();
  for (const item of classes) {
    const shown = members === 'none' ? [] : item.members.filter(m => members === 'all' || m.visibility === '' || m.visibility === '+');
    const row = m => ({
      cells: [
        { text: m.visibility, cls: 'dg-table-type' },
        { text: m.text, cls: m.modifier === 'static' ? 'dg-table-static' : m.modifier === 'abstract' ? 'dg-table-abstract' : '' },
      ],
    });
    const fields = shown.filter(m => !m.method).map(row);
    const methods = shown.filter(m => m.method).map(row);
    const sections = [fields, methods].filter(rows => rows.length);
    const node = {
      id: item.name, shape: 'table', lines: [item.name], parent: root, index: item.index,
      table: { kicker: KICKER[item.kind] ?? '', title: item.name, titleClass: item.kind === 'abstract' ? 'dg-table-abstract' : '', sections },
    };
    nodes.set(`c${item.index}`, node);
    root.children.push(node);
    item.node = node;
  }

  const edges = [];
  // `: Base` in the header: the base on top, the triangle at it (dashed to an interface)
  for (const item of classes) {
    for (const name of item.bases) {
      const base = byName.get(name);
      if (base === item)
        continue;
      const dashed = base.kind === 'interface' && item.kind !== 'interface';
      edges.push({ from: base.node, to: item.node, style: dashed ? 'dashed' : 'solid', start: 'triangle', end: false, lines: [], index: edges.length });
    }
  }
  // the end with a triangle or diamond first: base / whole above the part
  for (const relation of relations) {
    const op = OPERATORS[relation.operator];
    const turn = !!op.end && op.end !== 'open';
    const [a, b] = turn ? [relation.to, relation.from] : [relation.from, relation.to];
    const [aCard, bCard] = turn ? [relation.toCard, relation.fromCard] : [relation.fromCard, relation.toCard];
    const [start, end] = turn ? [op.end, op.start] : [op.start, op.end];
    edges.push({
      from: a.node, to: b.node, style: op.dashed ? 'dashed' : 'solid', start: start ?? false, end: end ?? false,
      startText: aCard, endText: bCard, lines: relation.label ? [relation.label] : [], index: edges.length,
    });
  }
  const model = { root, nodes, groups: [], edges, endRoom: true };
  return { svg: renderGraph(model, props, env), errors };
}

registerDiagramType({
  id: 'class',
  properties: [
    { name: 'direction', values: ['down', 'right'] },
    { name: 'members', values: ['all', 'public', 'none'] },
  ],
  render: renderClass,
});
