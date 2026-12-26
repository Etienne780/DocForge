import { parseEr } from './ErDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:er for the diagram editor:
//   tables: { key, name, declared (false: only used in a relation, not written), comments }
//   fields: { key, table (key), name, type, keys ('PK FK'), note, comments }
//   relations: { key, from, to (table keys), fromField, toField, fromCard, toCard, label, comments }
// Written as: the tables with their fields (columns aligned), then the relations.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['erLine', 'erField']);

export function readErEdit(code) {
  const { tables, relations, errors } = parseEr(code);
  const tableItems = tables.map(table => ({ key: newEditKey(), name: table.name, declared: table.declared, line: table.declared ? table.line : NaN, comments: [] }));
  const fields = tables.flatMap((table, i) => table.fields.map(field => ({
    key: newEditKey(), table: tableItems[i].key, name: field.name, type: field.type, keys: field.keys.join(' '), note: field.note, line: field.line, comments: [],
  })));
  const relationItems = relations.map(relation => ({
    key: newEditKey(), from: tableItems[relation.from.index].key, to: tableItems[relation.to.index].key,
    fromField: relation.fromField, toField: relation.toField, fromCard: relation.fromCard, toCard: relation.toCard,
    label: relation.label, line: relation.line, comments: [],
  }));
  const comments = attachComments(code, [tableItems, fields, relationItems]);
  return { tables: tableItems, fields, relations: relationItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeErEdit({ tables, fields, relations, comments = [] }) {
  const lines = [];
  const nameOf = new Map(tables.map(table => [table.key, table.name.trim()]));
  for (const table of tables) {
    const own = fields.filter(field => field.table === table.key);
    if (!table.declared && !own.length)
      continue;
    lines.push(...table.comments, `${table.name.trim()} {`);
    const width = key => Math.max(0, ...own.map(field => field[key].trim().length));
    const [nameWidth, typeWidth, keysWidth] = [width('name'), width('type'), width('keys')];
    for (const field of own) {
      lines.push(...field.comments.map(comment => `  ${comment}`));
      const note = field.note.trim() ? `"${field.note.trim()}"` : '';
      const parts = [field.name.trim().padEnd(nameWidth), field.type.trim().padEnd(typeWidth), field.keys.trim().padEnd(keysWidth), note];
      lines.push(`  ${parts.join('  ').trimEnd()}`.replace(/\s+$/, ''));
    }
    lines.push('}');
  }
  for (const relation of relations) {
    lines.push(...relation.comments);
    const end = (table, field) => `${nameOf.get(table) ?? ''}${field.trim() ? `.${field.trim()}` : ''}`;
    const label = relation.label.trim() ? `: ${relation.label.trim()}` : '';
    lines.push(`${end(relation.from, relation.fromField)} ${relation.fromCard}--${relation.toCard} ${end(relation.to, relation.toField)}${label}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('er', {
  read: readErEdit,
  write: writeErEdit,
  empty: () => {
    const user = newEditKey();
    const post = newEditKey();
    const field = (table, name, type, keys) => ({ key: newEditKey(), table, name, type, keys, note: '', comments: [] });
    return {
      tables: [{ key: user, name: 'User', declared: true, comments: [] }, { key: post, name: 'Post', declared: true, comments: [] }],
      fields: [field(user, 'id', 'int', 'PK'), field(post, 'id', 'int', 'PK'), field(post, 'userId', 'int', 'FK')],
      relations: [{ key: newEditKey(), from: user, to: post, fromField: '', toField: '', fromCard: '1', toCard: '*', label: '', comments: [] }],
      comments: [],
      errors: [],
    };
  },
});
