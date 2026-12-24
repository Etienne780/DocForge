import { parseSequence } from './SequenceDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey, joinTextLines } from './DiagramCore.js';

// Model of ```diagram:sequence for the diagram editor:
//   participants: { key, id, name ('' = the id), comments }
//   steps (in order): { key, kind, comments, ... }
//     message: from, to (participant keys), dashed, head ('filled'|'open'|'cross'), text
//     note:    position ('left'|'right'|'over'), first, second (key or ''), text
//     start:   type ('loop'|'alt'|'opt'), text      else: text      end

const HEADS = { filled: '>', open: '>>', cross: '>x' };
const NOTE_POSITIONS = { left: 'left of', right: 'right of', over: 'over' };

export function readSequenceEdit(code) {
  const { participants, events, errors } = parseSequence(code);
  const people = participants.map(p => ({
    key: newEditKey(),
    id: p.id,
    name: p.name === p.id ? '' : p.name,
    line: p.line,
    comments: [],
  }));
  const keyOf = new Map(participants.map((p, i) => [p, people[i].key]));
  const text = lines => (lines ?? []).join('\n');
  const steps = events.map(event => {
    const step = { key: newEditKey(), kind: event.kind, line: event.line || Infinity, comments: [] };
    if (event.kind === 'message')
      Object.assign(step, { from: keyOf.get(event.from), to: keyOf.get(event.to), dashed: event.dashed, head: event.head, text: text(event.lines) });
    else if (event.kind === 'note')
      Object.assign(step, { position: event.position, first: keyOf.get(event.targets[0]), second: event.targets[1] ? keyOf.get(event.targets[1]) : '', text: text(event.lines) });
    else if (event.kind === 'start')
      Object.assign(step, { type: event.block.type, text: text(event.lines) });
    else if (event.kind === 'else')
      step.text = text(event.lines);
    return step;
  });
  // only participants written in their own line take the comments above them
  const declared = people.filter((p, i) => participants[i].declared);
  const comments = attachComments(code, [declared, steps]);
  return { participants: people, steps, comments, errors };
}

export function writeSequenceEdit({ participants, steps, comments = [] }) {
  const idOf = new Map(participants.map(p => [p.key, p.id]));
  const label = text => (String(text ?? '').trim() ? `: ${joinTextLines(text)}` : '');
  const lines = [];
  for (const p of participants) {
    lines.push(...p.comments);
    const name = p.name.trim();
    lines.push(name && name !== p.id ? `participant ${p.id} "${name}"` : `participant ${p.id}`);
  }
  let depth = 0;
  for (const step of steps) {
    if (step.kind === 'end' || step.kind === 'else')
      depth = Math.max(0, depth - 1);
    const indent = '  '.repeat(depth);
    lines.push(...step.comments.map(comment => indent + comment));
    if (step.kind === 'message') {
      const arrow = `${step.dashed ? '--' : '-'}${HEADS[step.head] ?? '>'}`;
      lines.push(`${indent}${idOf.get(step.from)} ${arrow} ${idOf.get(step.to)}${label(step.text)}`);
    } else if (step.kind === 'note') {
      const targets = [step.first, step.position === 'over' ? step.second : ''].filter(Boolean).map(key => idOf.get(key));
      lines.push(`${indent}note ${NOTE_POSITIONS[step.position] ?? 'over'} ${targets.join(', ')}${label(step.text) || ':'}`);
    } else if (step.kind === 'start') {
      lines.push(`${indent}${step.type}${step.text.trim() ? ` ${joinTextLines(step.text)}` : ''}`);
    } else if (step.kind === 'else') {
      lines.push(`${indent}else${step.text.trim() ? ` ${joinTextLines(step.text)}` : ''}`);
    } else {
      lines.push(`${indent}end`);
    }
    if (step.kind === 'start' || step.kind === 'else')
      depth++;
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('sequence', {
  read: readSequenceEdit,
  write: writeSequenceEdit,
  empty: () => {
    const a = { key: newEditKey(), id: 'a', name: '', comments: [] };
    const b = { key: newEditKey(), id: 'b', name: '', comments: [] };
    return {
      participants: [a, b],
      steps: [{ key: newEditKey(), kind: 'message', from: a.key, to: b.key, dashed: false, head: 'filled', text: '', comments: [] }],
      comments: [],
      errors: [],
    };
  },
});
