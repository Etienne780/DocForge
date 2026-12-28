import { parseClass, CLASS_PROTECTED_REGEX } from './ClassDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey } from './DiagramCore.js';

// Model of ```diagram:class for the diagram editor:
//   classes: { key, kind (CLASS_KINDS), name, bases ('A, B'), declared (false: only used in a relation, not written), comments }
//   members: { key, class (key), visibility ('' or + - # ~), modifier ('' / static / abstract), text, comments }
//   relations: { key, from, to (class keys), operator, fromCard, toCard, label, comments }
// Written as: the classes with their members, then the relations.

/** Errors of lines the editor leaves out when it writes the text again. */
const DROPPED = new Set(['classLine']);

export function readClassEdit(code) {
  const { classes, relations, errors } = parseClass(code);
  const classItems = classes.map(item => ({
    key: newEditKey(), kind: item.kind, name: item.name, bases: item.bases.join(', '), declared: item.declared,
    line: item.declared ? item.line : NaN, comments: [],
  }));
  const members = classes.flatMap((item, i) => item.members.map(member => ({
    key: newEditKey(), class: classItems[i].key, visibility: member.visibility, modifier: member.modifier, text: member.text, line: member.line, comments: [],
  })));
  const relationItems = relations.map(relation => ({
    key: newEditKey(), from: classItems[relation.from.index].key, to: classItems[relation.to.index].key, operator: relation.operator,
    fromCard: relation.fromCard, toCard: relation.toCard, label: relation.label, line: relation.line, comments: [],
  }));
  // protected members (# name: type) are no comments
  const commentCode = code.split('\n').map(line => (CLASS_PROTECTED_REGEX.test(line) ? '' : line)).join('\n');
  const comments = attachComments(commentCode, [classItems, members, relationItems]);
  return { classes: classItems, members, relations: relationItems, comments, errors: errors.filter(error => DROPPED.has(error.key)) };
}

export function writeClassEdit({ classes, members, relations, comments = [] }) {
  const lines = [];
  const nameOf = new Map(classes.map(item => [item.key, item.name.trim()]));
  for (const item of classes) {
    const own = members.filter(member => member.class === item.key);
    const bases = item.bases.split(',').map(base => base.trim()).filter(Boolean);
    if (!item.declared && !own.length && !bases.length && item.kind === 'class')
      continue;
    const kind = item.kind === 'abstract' ? 'abstract class' : item.kind;
    const header = `${kind} ${item.name.trim()}${bases.length ? ` : ${bases.join(', ')}` : ''}`;
    lines.push(...item.comments);
    if (!own.length) {
      lines.push(header);
      continue;
    }
    lines.push(`${header} {`);
    for (const member of own) {
      lines.push(...member.comments.map(comment => `  ${comment}`));
      lines.push(`  ${[member.visibility, member.modifier, member.text.trim()].filter(Boolean).join(' ')}`);
    }
    lines.push('}');
  }
  for (const relation of relations) {
    lines.push(...relation.comments);
    const card = value => (value.trim() ? ` "${value.trim()}"` : '');
    const label = relation.label.trim() ? `: ${relation.label.trim()}` : '';
    lines.push(`${nameOf.get(relation.from) ?? ''}${card(relation.fromCard)} ${relation.operator}${card(relation.toCard)} ${nameOf.get(relation.to) ?? ''}${label}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('class', {
  read: readClassEdit,
  write: writeClassEdit,
  empty: () => {
    const shape = newEditKey();
    const circle = newEditKey();
    return {
      classes: [
        { key: shape, kind: 'interface', name: 'Shape', bases: '', declared: true, comments: [] },
        { key: circle, kind: 'class', name: 'Circle', bases: 'Shape', declared: true, comments: [] },
      ],
      members: [
        { key: newEditKey(), class: shape, visibility: '+', modifier: '', text: 'area(): number', comments: [] },
        { key: newEditKey(), class: circle, visibility: '-', modifier: '', text: 'radius: number', comments: [] },
      ],
      relations: [],
      comments: [],
      errors: [],
    };
  },
});
