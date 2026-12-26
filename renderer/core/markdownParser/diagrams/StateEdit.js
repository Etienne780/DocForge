import { parseState } from './StateDiagram.js';
import { registerDiagramEdit, attachComments, newEditKey, joinTextLines } from './DiagramCore.js';

// Model of ```diagram:state for the diagram editor:
//   states:      { key, id, kind ('state'|'composite'|'choice'|'fork'|'join'), text, parent (key of a composite or ''), comments }
//   transitions: { key, from (state key or '[*]' = start), to (state key or '[*]' = end), kind ('arrow'|'dashed'), text, comments }
//   notes:       { key, state (key), text, comments }
// Written as: the states (composites as blocks with their content and the transitions of their [*]),
// then the other transitions, then the notes. A plain state of the top level is only declared when it
// needs it (text, nothing else uses it).

export const STATE_START = '[*]';
const multiline = text => String(text ?? '').split('\\n').join('\n');

export function readStateEdit(code) {
  const { states, transitions, notes, errors } = parseState(code);
  const stateItems = states.map(state => ({
    key: newEditKey(),
    id: state.id,
    kind: state.kind,
    text: multiline(state.text),
    parent: state.parent,
    line: state.explicit ? state.line : null,
    comments: [],
  }));
  const keyOf = new Map(stateItems.map(item => [item.id, item.key]));
  stateItems.forEach(item => { item.parent = keyOf.get(item.parent) ?? ''; });
  const endpoint = id => (id === STATE_START ? STATE_START : keyOf.get(id));

  const transitionItems = transitions.map(transition => ({
    key: newEditKey(),
    from: endpoint(transition.from),
    to: endpoint(transition.to),
    kind: transition.dashed ? 'dashed' : 'arrow',
    text: multiline(transition.text),
    line: transition.line,
    comments: [],
  }));
  const noteItems = notes.map(note => ({ key: newEditKey(), state: keyOf.get(note.state), text: multiline(note.text), line: note.line, comments: [] }));

  const comments = attachComments(code, [transitionItems, noteItems, stateItems]);
  return { states: stateItems, transitions: transitionItems, notes: noteItems, comments, errors };
}

export function writeStateEdit({ states, transitions, notes, comments = [] }) {
  const lines = [];
  const byKey = new Map(states.map(state => [state.key, state]));
  // a composite whose parent is gone, or a plain state as parent: to the top
  states.forEach(state => { if (state.parent && byKey.get(state.parent)?.kind !== 'composite') state.parent = ''; });
  const valid = transitions.filter(t => (t.from === STATE_START || byKey.has(t.from)) && (t.to === STATE_START || byKey.has(t.to)));
  const used = new Set([...valid.flatMap(t => [t.from, t.to]), ...notes.map(note => note.state)]);
  // the block of a transition with [*]: the one of its other end
  const scopeOf = t => {
    if (t.from !== STATE_START && t.to !== STATE_START)
      return null;
    const other = byKey.get(t.from === STATE_START ? t.to : t.from);
    return other?.parent ?? '';
  };
  const idOf = key => (key === STATE_START ? STATE_START : byKey.get(key).id);
  const quoted = text => (text.trim() ? ` "${joinTextLines(text).replace(/"/g, "'")}"` : '');
  const transitionLine = t => `${idOf(t.from)} ${t.kind === 'dashed' ? '-->' : '->'} ${idOf(t.to)}${t.text.trim() ? `: ${joinTextLines(t.text)}` : ''}`;
  const writeTransitions = (list, indent) => list.forEach(t => {
    lines.push(...t.comments.map(comment => indent + comment));
    lines.push(indent + transitionLine(t));
  });

  const writeLevel = (parent, indent) => {
    for (const state of states.filter(s => s.parent === parent)) {
      const head = () => lines.push(...state.comments.map(comment => indent + comment));
      if (state.kind === 'composite') {
        head();
        lines.push(`${indent}state ${state.id}${quoted(state.text)} {`);
        writeLevel(state.key, `${indent}  `);
        lines.push(`${indent}}`);
      } else if (state.kind === 'choice' || state.kind === 'fork' || state.kind === 'join') {
        head();
        lines.push(`${indent}${state.kind} ${state.id}`);
      } else if (state.text.trim() || parent || !used.has(state.key)) {
        head();
        lines.push(`${indent}state ${state.id}${quoted(state.text)}`);
      } else {
        // declared by its transitions: its comments go to the top level
        lines.push(...state.comments);
      }
    }
    if (parent)
      writeTransitions(valid.filter(t => scopeOf(t) === parent), indent);
  };
  writeLevel('', '');
  writeTransitions(valid.filter(t => !scopeOf(t)), '');
  for (const note of notes) {
    if (!byKey.has(note.state))
      continue;
    lines.push(...note.comments);
    lines.push(`note ${byKey.get(note.state).id}: ${joinTextLines(note.text)}`);
  }
  lines.push(...comments);
  return lines.join('\n');
}

registerDiagramEdit('state', {
  read: readStateEdit,
  write: writeStateEdit,
  empty: () => {
    const idle = { key: newEditKey(), id: 'Idle', kind: 'state', text: '', parent: '', comments: [] };
    const running = { key: newEditKey(), id: 'Running', kind: 'state', text: '', parent: '', comments: [] };
    return {
      states: [idle, running],
      transitions: [
        { key: newEditKey(), from: STATE_START, to: idle.key, kind: 'arrow', text: '', comments: [] },
        { key: newEditKey(), from: idle.key, to: running.key, kind: 'arrow', text: 'start', comments: [] },
      ],
      notes: [],
      comments: [],
      errors: [],
    };
  },
});
