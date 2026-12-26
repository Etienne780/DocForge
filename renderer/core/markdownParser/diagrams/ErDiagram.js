import { registerDiagramType } from './DiagramCore.js';
import { renderGraph } from './GraphLayout.js';

// ─── ER (```diagram:er) ───────────────────────────────────────────────────────
// Tables of a database and their relations, laid out like flow (GraphLayout.js):
//   User {                       table: name, then one field per line
//     id     int   PK            field: name [type] [PK] [FK] [UK] ["note"]
//     email  text  UK
//   }
//   User 1--* Post: writes       relation: cardinalities 1, 0..1, *, 0..*, 1..* at both ends, label behind ':'
//   User.id 1--* Post.userId     the line docks at these fields (without: at a field like userId / user_id if found)
// `#` starts a comment line.
// Properties: direction=right|down, fields=all|keys|none, types=on|off, notation=crow|uml.

const ID = '[A-Za-z_][\\w]*';
export const ER_CARDS = ['1', '0..1', '*', '0..*', '1..*'];
const CARD = '0\\.\\.1|1\\.\\.\\*|0\\.\\.\\*|1|\\*';
export const ER_KEYS = ['PK', 'FK', 'UK'];
const TABLE_REGEX = new RegExp(`^(${ID})\\s*\\{$`);
const FIELD_REGEX = /^([^\s"]+)((?:\s+[^\s"]+)*?)(?:\s+"([^"]*)")?$/;
const RELATION_REGEX = new RegExp(`^(${ID})(?:\\.(${ID}))?\\s+(${CARD})\\s*--\\s*(${CARD})\\s+(${ID})(?:\\.(${ID}))?(?:\\s*:\\s*(.*))?$`);
export const ER_ID_REGEX = new RegExp(`^${ID}$`);
const CROW = { '1': 'one', '0..1': 'zeroOne', '*': 'zeroMany', '0..*': 'zeroMany', '1..*': 'oneMany' };
/** Names of the cardinalities (texts). */
export const ER_CARD_NAMES = { '1': 'one', '0..1': 'zeroOne', '*': 'many', '0..*': 'zeroMany', '1..*': 'oneMany' };

/**
 * @returns {{ tables: Object[], relations: Object[], errors: Object[] }}
 *   tables: { name, fields: { name, type, keys: string[], note, line }[], line, declared },
 *   relations: { from, to (tables), fromField, toField (names or ''), fromCard, toCard, label, line }
 */
export function parseEr(code) {
  const tables = [];
  const byName = new Map();
  const relations = [];
  const errors = [];
  let open = null;
  const tableOf = (name, line, declared) => {
    if (!byName.has(name)) {
      const table = { name, fields: [], line, declared, index: tables.length };
      byName.set(name, table);
      tables.push(table);
    }
    return byName.get(name);
  };

  const lines = code.split('\n');
  lines.forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;
    if (open) {
      if (text === '}') {
        open = null;
        return;
      }
      const field = text.match(FIELD_REGEX);
      if (!field) {
        errors.push({ line, key: 'erField' });
        return;
      }
      // the words after the name: a type and the keys (in any order)
      const words = field[2].trim() ? field[2].trim().split(/\s+/) : [];
      const keys = words.filter(word => ER_KEYS.includes(word.toUpperCase())).map(word => word.toUpperCase());
      const rest = words.filter(word => !ER_KEYS.includes(word.toUpperCase()));
      if (rest.length > 1) {
        errors.push({ line, key: 'erField' });
        return;
      }
      if (open.fields.some(other => other.name === field[1]))
        errors.push({ line, key: 'erFieldTwice', vars: { name: field[1], table: open.name }, severity: 'warning' });
      open.fields.push({ name: field[1], type: rest[0] ?? '', keys, note: field[3] ?? '', line });
      return;
    }
    const table = text.match(TABLE_REGEX);
    if (table) {
      const existing = byName.get(table[1]);
      if (existing?.declared)
        errors.push({ line, key: 'erTwice', vars: { name: table[1] }, severity: 'warning' });
      open = tableOf(table[1], line, true);
      open.declared = true;
      return;
    }
    const relation = text.match(RELATION_REGEX);
    if (relation) {
      relations.push({
        from: relation[1], fromField: relation[2] ?? '', fromCard: relation[3], toCard: relation[4],
        to: relation[5], toField: relation[6] ?? '', label: (relation[7] ?? '').trim(), line,
      });
      return;
    }
    errors.push({ line, key: 'erLine' });
  });
  if (open)
    errors.push({ line: open.line, key: 'erOpen', vars: { name: open.name }, severity: 'warning' });

  // tables of the relations; unknown ones are drawn empty
  for (const relation of relations) {
    for (const end of ['from', 'to']) {
      const name = relation[end];
      if (!byName.has(name))
        errors.push({ line: relation.line, key: 'erUnknown', vars: { name }, severity: 'warning' });
      relation[end] = tableOf(name, relation.line, false);
      const field = relation[`${end}Field`];
      if (field && !relation[end].fields.some(f => f.name === field) && relation[end].declared)
        errors.push({ line: relation.line, key: 'erUnknownField', vars: { name: `${name}.${field}` }, severity: 'warning' });
    }
  }
  return { tables, relations, errors };
}

/** Field of `table` that points to `other`: userId / user_id / user (FK first), else null. */
function _foreignField(table, other) {
  const base = other.name.toLowerCase();
  const names = [`${base}id`, `${base}_id`, base];
  const candidates = table.fields.filter(field => names.includes(field.name.toLowerCase()));
  return candidates.find(field => field.keys.includes('FK')) ?? candidates[0] ?? null;
}

function renderEr(code, props, env) {
  const { tables, relations, errors } = parseEr(code);
  if (!tables.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'erEmpty', severity: 'warning' });
    return { svg: null, errors };
  }
  const fieldsMode = ['keys', 'none'].includes(props.fields) ? props.fields : 'all';
  const types = props.types !== 'off';
  const uml = props.notation === 'uml';
  const direction = props.direction === 'down' ? 'down' : 'right';

  const root = { name: null, parent: null, children: [], isGroup: true, depth: -1 };
  const nodes = new Map();
  for (const table of tables) {
    const shown = fieldsMode === 'none' ? [] : table.fields.filter(field => fieldsMode === 'all' || field.keys.length);
    table.rowOf = new Map(shown.map((field, i) => [field, i]));
    const rows = shown.map(field => ({
      cells: [
        { text: field.name, cls: field.keys.includes('PK') ? 'dg-table-key' : '' },
        ...(types ? [{ text: field.type, cls: 'dg-table-type' }] : []),
        { text: field.keys.join(', '), cls: 'dg-table-tag' },
        { text: field.note, cls: 'dg-table-note' },
      ],
    }));
    const node = {
      id: table.name, shape: 'table', lines: [table.name], parent: root, index: table.index,
      table: { title: table.name, sections: rows.length ? [rows] : [] },
    };
    nodes.set(`t${table.index}`, node);
    root.children.push(node);
    table.node = node;
  }

  const edges = relations.map((relation, index) => {
    const { from, to } = relation;
    let fromField = relation.fromField ? from.fields.find(f => f.name === relation.fromField) : null;
    let toField = relation.toField ? to.fields.find(f => f.name === relation.toField) : null;
    if (!relation.fromField && !relation.toField) {
      // at a foreign key of one table to the other (the other end shares its side, several lines meet at a primary key)
      toField = _foreignField(to, from);
      fromField = toField ? null : _foreignField(from, to);
    }
    return {
      from: from.node, to: to.node, style: 'solid', index, lines: relation.label ? [relation.label] : [],
      start: uml ? false : CROW[relation.fromCard], end: uml ? false : CROW[relation.toCard],
      startText: uml ? relation.fromCard : '', endText: uml ? relation.toCard : '',
      fromRow: fromField ? from.rowOf.get(fromField) : null, toRow: toField ? to.rowOf.get(toField) : null,
    };
  });
  const model = { root, nodes, groups: [], edges, endRoom: true };
  return { svg: renderGraph(model, { ...props, direction }, env), errors };
}

registerDiagramType({
  id: 'er',
  properties: [
    { name: 'direction', values: ['right', 'down'] },
    { name: 'fields', values: ['all', 'keys', 'none'] },
    { name: 'types', values: ['on', 'off'], when: props => props.fields !== 'none' },
    { name: 'notation', values: ['crow', 'uml'] },
  ],
  render: renderEr,
});
